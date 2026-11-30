import { DatabaseStore } from "@/types/database";
import { getSupabaseServiceClient, isSupabaseConfigured } from "@/lib/supabase";

/**
 * Checks whether PostgreSQL is configured as the authoritative primary database.
 * Strict fail-safe: Only active when explicit authority is granted and credentials exist.
 */
export function isPostgresAuthoritative(): boolean {
  if (process.env.DATABASE_AUTHORITY === "postgres") {
    return isSupabaseConfigured();
  }
  return false;
}

/**
 * Executes a synchronous, authoritative write directly to Supabase PostgreSQL.
 * Strict fail-safe:
 * - Awaits confirmation from PostgreSQL before returning.
 * - Throws visible error on failure (never swallows, never silently writes to JSON).
 */
export async function executeAuthoritativeWrite(
  tableName: string,
  records: any[],
  onConflict = "id"
): Promise<{ success: boolean; count: number }> {
  if (!records || records.length === 0) {
    return { success: true, count: 0 };
  }

  const client = getSupabaseServiceClient();
  if (!client) {
    throw new Error(
      `[PostgreSQL Authoritative Error] Database client unavailable for table '${tableName}'. Transaction rejected.`
    );
  }

  const chunkSize = 50;
  let totalUpserted = 0;

  for (let i = 0; i < records.length; i += chunkSize) {
    const chunk = records.slice(i, i + chunkSize);
    const { error } = await client
      .from(tableName)
      .upsert(chunk, { onConflict });

    if (error) {
      // Fail visibly: never swallow errors or fall back to local disk
      throw new Error(
        `[PostgreSQL Authoritative Error] Failed to persist into '${tableName}': ${error.message} (Code: ${error.code})`
      );
    }
    totalUpserted += chunk.length;
  }

  return { success: true, count: totalUpserted };
}

/**
 * Exports current PostgreSQL state to an audit snapshot object.
 * Used for safe, non-destructive rollbacks or reconciliation without dropping schemas.
 */
export async function snapshotPostgresDatabase(): Promise<Partial<DatabaseStore> | null> {
  const client = getSupabaseServiceClient();
  if (!client) return null;

  try {
    const { data: domains } = await client.from("academic_domains").select("*");
    const { data: specializations } = await client.from("specializations").select("*");
    const { data: profiles } = await client.from("profiles").select("*");
    const { data: studentProfiles } = await client.from("student_profiles").select("*");
    const { data: scholarProfiles } = await client.from("phd_scholar_profiles").select("*");
    const { data: internships } = await client.from("internships").select("*");
    const { data: applications } = await client.from("internship_applications").select("*");
    const { data: publications } = await client.from("publications").select("*");
    const { data: researchProjects } = await client.from("research_projects").select("*");
    const { data: activityLogs } = await client.from("activity_logs").select("*").order("created_at", { ascending: false });

    return {
      academic_domains: domains || [],
      specializations: specializations || [],
      profiles: profiles || [],
      student_profiles: studentProfiles || [],
      phd_scholar_profiles: scholarProfiles || [],
      internships: internships || [],
      internship_applications: applications || [],
      publications: publications || [],
      research_projects: researchProjects || [],
      activity_logs: activityLogs || [],
    };
  } catch (err: unknown) {
    throw new Error(
      `Failed to create PostgreSQL snapshot: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}
