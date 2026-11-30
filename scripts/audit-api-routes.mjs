import fs from "fs";
import path from "path";

const ROOT = process.cwd();

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);
    if (stat && stat.isDirectory()) {
      if (file !== "node_modules" && file !== ".next") results = results.concat(walk(full));
    } else if (file.endsWith(".ts") || file.endsWith(".tsx")) {
      results.push(full);
    }
  });
  return results;
}

const apiRoutes = walk(path.join(ROOT, "src", "app", "api"));

console.log("================================================================================");
console.log("  STARSKY — COMPLETE API ROUTE DATABASE INTERACTION AUDIT");
console.log("================================================================================\n");

const summary = [];

apiRoutes.forEach((fullPath) => {
  const relPath = path.relative(ROOT, fullPath).replace(/\\/g, "/");
  const content = fs.readFileSync(fullPath, "utf8");

  const readsJson = content.includes("readDb");
  const writesJson = content.includes("writeDb");
  const importsDb = content.includes("@/lib/db");
  const queriesPostgres = content.includes("supabase.from(") || content.includes("getSupabaseServiceClient") || content.includes("executeAuthoritativeWrite");

  summary.push({
    route: relPath,
    readsJson,
    writesJson,
    importsDb,
    queriesPostgres,
  });
});

console.log("ROUTE AUDIT MATRIX:");
console.log("--------------------------------------------------------------------------------");
console.log("API Route Path".padEnd(42) + " | Reads JSON | Writes JSON | Queries Postgres");
console.log("--------------------------------------------------------------------------------");

let totalJsonReaders = 0;
let totalJsonWriters = 0;
let totalPostgresWriters = 0;

summary.forEach((item) => {
  if (item.readsJson) totalJsonReaders++;
  if (item.writesJson) totalJsonWriters++;
  if (item.queriesPostgres) totalPostgresWriters++;

  const readStr = item.readsJson ? "YES (JSON)" : "No";
  const writeStr = item.writesJson ? "YES (JSON)" : "No";
  const pgStr = item.queriesPostgres ? "YES (Postgres)" : "NO";

  console.log(
    item.route.padEnd(42) +
      " | " +
      readStr.padEnd(10) +
      " | " +
      writeStr.padEnd(11) +
      " | " +
      pgStr
  );
});

console.log("--------------------------------------------------------------------------------");
console.log(`Total API Routes Audited       : ${summary.length}`);
console.log(`Routes Reading Local JSON      : ${totalJsonReaders}`);
console.log(`Routes Writing Local JSON      : ${totalJsonWriters}`);
console.log(`Routes Querying PostgreSQL     : ${totalPostgresWriters}`);
console.log("================================================================================\n");
