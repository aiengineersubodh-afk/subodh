import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { getCachedSupabaseHealth, isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  const t0 = performance.now();
  const db = readDb();
  const session = await getSessionContext(db);
  const notifications = session
    ? db.notifications
        .filter((n) => n.recipient_profile_id === session.user.id)
        .slice(0, 30)
    : [];

  // Non-blocking cached health status (<0.1ms) — never stalls initial app hydration for 7.8s
  const health = getCachedSupabaseHealth();
  const elapsedMs = (performance.now() - t0).toFixed(1);

  return NextResponse.json(
    {
      session,
      notifications,
      supabaseConnected: health.tablesReady,
      supabaseConfigured: isSupabaseConfigured(),
      supabaseHealth: health,
      settings: db.website_settings,
    },
    {
      headers: {
        "X-Starsky-Timing": `me=${elapsedMs}ms`,
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
