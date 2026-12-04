import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

const LOCAL_URL = process.env.BASE_URL || "http://localhost:3000";
const PROD_URL = "https://subodh-606u.onrender.com";
const DB_PATH = path.resolve("data/starsky-db.json");

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const avg = sorted.reduce((s, v) => s + v, 0) / sorted.length;
  return {
    min: Number(min.toFixed(1)),
    median: Number(median.toFixed(1)),
    p95: Number(p95.toFixed(1)),
    max: Number(max.toFixed(1)),
    avg: Number(avg.toFixed(1)),
  };
}

async function timedFetch(url, options = {}) {
  const t0 = performance.now();
  const res = await fetch(url, options);
  const text = await res.text();
  const elapsed = performance.now() - t0;
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return {
    status: res.status,
    elapsed,
    bytes: Buffer.byteLength(text, "utf8"),
    json,
    text,
    headers: res.headers,
  };
}

function extractCookie(headers) {
  const raw = headers.get("set-cookie");
  return raw ? raw.split(";")[0] : "";
}

async function runBenchmark() {
  const label = process.argv[2] || "BASELINE";
  console.log("====================================================================");
  console.log(`   STARSKY PERFORMANCE BENCHMARK (${label})                         `);
  console.log("====================================================================");

  // Snapshot DB so registration tests leave DB completely clean
  const preDbRaw = fs.readFileSync(DB_PATH, "utf-8");
  const dbSizeKB = (Buffer.byteLength(preDbRaw, "utf8") / 1024).toFixed(1);
  console.log(`\n[DB] data/starsky-db.json size: ${dbSizeKB} KB`);

  // 1. Local Endpoint Warm Latencies (7 runs each, drop 1st warmup or report 1st + warm)
  console.log("\n--- 1. Local Server Endpoints (http://localhost:3000) ---");
  const endpoints = [
    { name: "GET / (Homepage)", path: "/" },
    { name: "GET /register (Registration Page)", path: "/register" },
    { name: "GET /api/auth/me (Session Hydration)", path: "/api/auth/me" },
    { name: "GET /api/public (Full Public API)", path: "/api/public" },
    { name: "GET /api/public?scope=taxonomy", path: "/api/public?scope=taxonomy" },
    { name: "GET /api/institutions", path: "/api/institutions" },
  ];

  for (const ep of endpoints) {
    const times = [];
    let lastBytes = 0;
    let lastStatus = 0;
    let extraNote = "";
    for (let i = 0; i < 7; i++) {
      const r = await timedFetch(`${LOCAL_URL}${ep.path}`);
      times.push(r.elapsed);
      lastBytes = r.bytes;
      lastStatus = r.status;
      if (ep.path === "/api/auth/me" && i === 0 && r.json) {
        extraNote = ` | supabaseConfigured=${r.json.supabaseConfigured}, tablesReady=${r.json.supabaseConnected}, msg="${r.json.supabaseHealth?.message || ""}"`;
      }
    }
    const s = stats(times);
    console.log(
      `  ${ep.name.padEnd(38)} | HTTP ${lastStatus} | ${(lastBytes / 1024)
        .toFixed(1)
        .padStart(6)} KB | median=${s.median}ms | p95=${s.p95}ms | min=${s.min}ms | max=${s.max}ms${extraNote}`
    );
  }

  // 2. Local Registration & Login Pipeline Timings across all 4 roles
  console.log("\n--- 2. Registration & Login API Timings (All 4 Roles) ---");
  const stamp = Date.now().toString(36);
  const password = "BenchUser@2026";
  const roles = ["student", "scholar", "faculty", "institution"];
  const regTimes = [];
  const loginTimes = [];

  try {
    for (const role of roles) {
      const email = `bench.${role}.${stamp}@bench.edu`;
      const regRes = await timedFetch(`${LOCAL_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: `Bench ${role}`,
          email,
          password,
          role,
          phone: "+91 9876543210",
          country: "India",
          state: "Karnataka",
          city: "Bengaluru",
        }),
      });
      regTimes.push(regRes.elapsed);
      const serverTiming = regRes.headers.get("x-starsky-timing") || "";
      console.log(
        `  POST /api/auth/register (${role.padEnd(11)}) | HTTP ${regRes.status} | ${regRes.elapsed.toFixed(1)}ms${
          serverTiming ? ` | ${serverTiming}` : ""
        }`
      );

      // Measure 3 logins for this newly created user
      for (let j = 0; j < 2; j++) {
        const loginRes = await timedFetch(`${LOCAL_URL}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        loginTimes.push(loginRes.elapsed);
        if (j === 0) {
          const lt = loginRes.headers.get("x-starsky-timing") || "";
          console.log(
            `  POST /api/auth/login    (${role.padEnd(11)}) | HTTP ${loginRes.status} | ${loginRes.elapsed.toFixed(1)}ms${
              lt ? ` | ${lt}` : ""
            }`
          );
        }
      }
    }

    // 3. Admin Login & Dashboard API Benchmark
    console.log("\n--- 3. Admin Dashboard API Benchmark ---");
    let envAdminEmail = "admin@starsky.edu";
    let envAdminPassword = "";
    try {
      const envContent = fs.readFileSync(path.resolve(".env.local"), "utf-8");
      envAdminEmail = envContent.match(/STARSKY_ADMIN_EMAIL=(.*)/)?.[1]?.trim() || envAdminEmail;
      envAdminPassword = envContent.match(/STARSKY_ADMIN_PASSWORD=(.*)/)?.[1]?.trim() || envAdminPassword;
    } catch {}

    const adminLogin = await timedFetch(`${LOCAL_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: envAdminEmail, password: envAdminPassword, adminPortal: true }),
    });
    const adminCookie = extractCookie(adminLogin.headers);
    console.log(`  Admin Login                            | HTTP ${adminLogin.status} | ${adminLogin.elapsed.toFixed(1)}ms`);

    if (adminCookie) {
      const adminApiTimes = [];
      let adminBytes = 0;
      for (let i = 0; i < 5; i++) {
        const r = await timedFetch(`${LOCAL_URL}/api/admin`, {
          headers: { Cookie: adminCookie },
        });
        adminApiTimes.push(r.elapsed);
        adminBytes = r.bytes;
      }
      const s = stats(adminApiTimes);
      console.log(
        `  GET /api/admin (5 runs)                | ${(adminBytes / 1024).toFixed(1)} KB | median=${s.median}ms | p95=${s.p95}ms`
      );
    }

    const rs = stats(regTimes);
    const ls = stats(loginTimes);
    console.log(`\n  Registration Summary (4 roles): median=${rs.median}ms | p95=${rs.p95}ms | avg=${rs.avg}ms`);
    console.log(`  Login Summary        (8 runs) : median=${ls.median}ms | p95=${ls.p95}ms | avg=${ls.avg}ms`);
  } finally {
    fs.writeFileSync(DB_PATH, preDbRaw, "utf-8");
    console.log("  [Cleanup] Restored data/starsky-db.json cleanly.");
  }

  // 4. Production Render Benchmark (Read-only GET checks)
  if (process.env.SKIP_PROD !== "1") {
    console.log(`\n--- 4. Live Render Production Check (${PROD_URL}) ---`);
    try {
      const cold = await timedFetch(`${PROD_URL}/api/auth/me`);
      console.log(
        `  1st Request (Cold/Initial) GET /api/auth/me | HTTP ${cold.status} | ${cold.elapsed.toFixed(1)}ms | supabaseConfigured=${
          cold.json?.supabaseConfigured
        }, tablesReady=${cold.json?.supabaseConnected}, msg="${cold.json?.supabaseHealth?.message || "N/A"}"`
      );

      const warmMe = [];
      for (let i = 0; i < 4; i++) {
        const r = await timedFetch(`${PROD_URL}/api/auth/me`);
        warmMe.push(r.elapsed);
      }
      const wm = stats(warmMe);
      console.log(`  Warm GET /api/auth/me (4 runs)              | median=${wm.median}ms | p95=${wm.p95}ms`);

      const warmHome = [];
      let homeBytes = 0;
      for (let i = 0; i < 3; i++) {
        const r = await timedFetch(`${PROD_URL}/`);
        warmHome.push(r.elapsed);
        homeBytes = r.bytes;
      }
      const wh = stats(warmHome);
      console.log(
        `  Warm GET / (3 runs)                         | ${(homeBytes / 1024).toFixed(1)} KB | median=${wh.median}ms | p95=${wh.p95}ms`
      );

      const warmPub = [];
      let pubBytes = 0;
      for (let i = 0; i < 3; i++) {
        const r = await timedFetch(`${PROD_URL}/api/public`);
        warmPub.push(r.elapsed);
        pubBytes = r.bytes;
      }
      const wp = stats(warmPub);
      console.log(
        `  Warm GET /api/public (3 runs)               | ${(pubBytes / 1024).toFixed(1)} KB | median=${wp.median}ms | p95=${wp.p95}ms`
      );
    } catch (err) {
      console.log(`  [Note] Live Render check failed/unreachable: ${err.message}`);
    }
  }

  console.log("\n====================================================================\n");
}

runBenchmark().catch((err) => {
  console.error("Benchmark failed:", err);
  process.exit(1);
});
