import { createClient, SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseHealthStatus {
  configured: boolean;
  connected: boolean;
  tablesReady: boolean;
  message: string;
}

let _cachedClient: SupabaseClient | null = null;
let _cachedServiceClient: SupabaseClient | null = null;
let _cachedHealth: SupabaseHealthStatus | null = null;
let _lastHealthCheck = 0;
let _inflightHealthCheck: Promise<SupabaseHealthStatus> | null = null;

// Cache health status for 5 minutes to prevent repetitive WAN probes
const HEALTH_CACHE_TTL_MS = 5 * 60 * 1000;
// Hard network timeout so an unreachable/paused Supabase instance never stalls requests for 7-15s
const HEALTH_TIMEOUT_MS = 1500;

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      anonKey &&
      url.startsWith("https://") &&
      !url.includes("your-project-id") &&
      anonKey !== "your-supabase-anon-public-key"
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!_cachedClient) {
    _cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return _cachedClient;
}

export function getSupabaseServiceClient(): SupabaseClient | null {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  if (!_cachedServiceClient) {
    _cachedServiceClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return _cachedServiceClient;
}

/**
 * Checks if the Supabase database tables have been migrated and are reachable.
 * Enforces a strict 1.5s timeout, deduplicates concurrent probes, and caches for 5 minutes.
 */
export async function checkSupabaseHealth(): Promise<SupabaseHealthStatus> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      tablesReady: false,
      message: "Supabase credentials are not configured in environment.",
    };
  }

  const now = Date.now();
  if (_cachedHealth && now - _lastHealthCheck < HEALTH_CACHE_TTL_MS) {
    return _cachedHealth;
  }

  if (_inflightHealthCheck) {
    return _inflightHealthCheck;
  }

  const client = getSupabaseServiceClient() || getSupabaseClient();
  if (!client) {
    return {
      configured: false,
      connected: false,
      tablesReady: false,
      message: "Unable to initialize Supabase client.",
    };
  }

  _inflightHealthCheck = (async (): Promise<SupabaseHealthStatus> => {
    try {
      const probePromise = client
        .from("academic_domains")
        .select("id")
        .limit(1);

      const timeoutPromise = new Promise<{ error: { message: string } }>((resolve) => {
        setTimeout(() => {
          resolve({ error: { message: `Health check timed out after ${HEALTH_TIMEOUT_MS}ms` } });
        }, HEALTH_TIMEOUT_MS);
      });

      const result = (await Promise.race([probePromise, timeoutPromise])) as {
        error?: { message: string } | null;
      };

      _lastHealthCheck = Date.now();
      if (result?.error) {
        _cachedHealth = {
          configured: true,
          connected: false,
          tablesReady: false,
          message: `Supabase unavailable or tables not initialized: ${result.error.message}`,
        };
        return _cachedHealth;
      }

      _cachedHealth = {
        configured: true,
        connected: true,
        tablesReady: true,
        message: "Supabase PostgreSQL connected and operational.",
      };
      return _cachedHealth;
    } catch (err: unknown) {
      _lastHealthCheck = Date.now();
      _cachedHealth = {
        configured: true,
        connected: false,
        tablesReady: false,
        message: `Failed to reach Supabase: ${err instanceof Error ? err.message : String(err)}`,
      };
      return _cachedHealth;
    } finally {
      _inflightHealthCheck = null;
    }
  })();

  return _inflightHealthCheck;
}

/**
 * Non-blocking cached health accessor for latency-critical routes like /api/auth/me.
 * Returns the last known health state immediately (< 0.1ms) and triggers a background
 * refresh if the cache is empty or expired.
 */
export function getCachedSupabaseHealth(): SupabaseHealthStatus {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      tablesReady: false,
      message: "Supabase credentials are not configured in environment.",
    };
  }

  const now = Date.now();
  if (!_cachedHealth || now - _lastHealthCheck >= HEALTH_CACHE_TTL_MS) {
    // Refresh in background without blocking the HTTP response
    void checkSupabaseHealth();
  }

  return (
    _cachedHealth || {
      configured: true,
      connected: false,
      tablesReady: false,
      message: "Checking Supabase connectivity in background (local persistent store active).",
    }
  );
}
