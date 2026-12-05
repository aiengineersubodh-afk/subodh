import fs from "fs";
import path from "path";
import os from "os";

const BASE = process.env.STARSKY_BASE_URL || "http://localhost:3000";
const DB_PATH = path.join(process.cwd(), "data", "starsky-db.json");

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[idx] * 100) / 100;
}

async function reqWithCookie(urlPath, cookie, { method = "GET", body } = {}) {
  const t0 = performance.now();
  const headers = {};
  if (cookie) headers["Cookie"] = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  try {
    const res = await fetch(`${BASE}${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    await res.text();
    const ms = performance.now() - t0;
    return { ok: res.ok, status: res.status, ms };
  } catch (err) {
    return { ok: false, status: 0, ms: performance.now() - t0, err: String(err) };
  }
}

async function registerAndGetCookie(role, email, fullName) {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      role,
      email,
      password: "LoadTestPassword@2026",
      full_name: fullName,
      phone: "+919876543210",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      college_university: "Load Test University",
      degree: "B.Tech",
      department: "CSE",
      domain_id: "dom-engineering",
    }),
  });
  const sc = res.headers.getSetCookie?.() || [];
  const cookie = sc.map((s) => s.split(";")[0]).join("; ");
  const json = await res.json();
  return { cookie, userId: json.user?.id };
}

async function runWave(label, concurrency, fn) {
  const memBefore = process.memoryUsage().rss;
  const t0 = performance.now();
  const results = await Promise.all(Array.from({ length: concurrency }, (_, i) => fn(i)));
  const totalMs = Math.round(performance.now() - t0);
  const memAfter = process.memoryUsage().rss;
  const latencies = results.map((r) => r.ms).sort((a, b) => a - b);
  const okCount = results.filter((r) => r.ok).length;
  const errCount = concurrency - okCount;
  const avg = Math.round((latencies.reduce((s, x) => s + x, 0) / latencies.length) * 100) / 100;
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);
  const max = Math.round(latencies[latencies.length - 1] * 100) / 100;
  const rps = Math.round((concurrency / (totalMs / 1000)) * 10) / 10;

  console.log(
    `  [${label}] n=${concurrency} | ok=${okCount} err=${errCount} (${((errCount / concurrency) * 100).toFixed(1)}%) | avg=${avg}ms p95=${p95}ms p99=${p99}ms max=${max}ms | wall=${totalMs}ms (~${rps} req/s) | rssDelta=${Math.round((memAfter - memBefore) / 1024)}KB`
  );
  return { label, concurrency, okCount, errCount, avg, p95, p99, max, totalMs, rps };
}

async function main() {
  if (!BASE.includes("localhost") && !BASE.includes("127.0.0.1")) {
    throw new Error("SAFETY GUARD: Load tests must ONLY run against local/staging servers, never production!");
  }

  const snapshot = fs.readFileSync(DB_PATH, "utf-8");
  const runId = Date.now().toString(36);
  console.log(`\n=== STARSKY ASSESSMENT CENTER PROGRESSIVE LOAD TEST (target=${BASE}, cpus=${os.cpus().length}) ===\n`);

  const summary = [];
  try {
    // Setup 1 professor + 20 students + 1 published assessment
    const prof = await registerAndGetCookie("faculty", `load.prof.${runId}@test.edu`, "Load Prof");
    const students = [];
    for (let i = 0; i < 20; i++) {
      students.push(
        await registerAndGetCookie("student", `load.stu.${i}.${runId}@test.edu`, `Load Student ${i}`)
      );
    }

    const createRes = await fetch(`${BASE}/api/assessments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: prof.cookie },
      body: JSON.stringify({
        title: `Load Test Exam ${runId}`,
        duration_minutes: 30,
        passing_marks: 2,
        audience_mode: "specific_candidates",
        selected_student_profile_ids: students.map((s) => s.userId),
        result_release_mode: "immediate",
        start_at: new Date(Date.now() - 60000).toISOString(),
        end_at: new Date(Date.now() + 3600000).toISOString(),
        questions: [
          {
            question_type: "mcq_single",
            prompt: "Load Test Q1",
            marks: 2,
            options: [
              { label: "A", text: "Correct", is_correct: true },
              { label: "B", text: "Wrong", is_correct: false },
            ],
          },
          {
            question_type: "true_false",
            prompt: "Load Test Q2",
            marks: 2,
            correct_boolean: true,
          },
        ],
      }),
    });
    const created = await createRes.json();
    const asmtId = created.assessment.id;
    const q1Id = created.questions[0].id;
    const q1OptA = created.questions[0].options[0].id;

    await fetch(`${BASE}/api/assessments/${asmtId}/publish`, {
      method: "POST",
      headers: { Cookie: prof.cookie },
    });

    // Start attempts for all 20 students so we can also hammer concurrent answer saves
    const attemptIds = [];
    for (const s of students) {
      const r = await fetch(`${BASE}/api/assessments/${asmtId}/start`, {
        method: "POST",
        headers: { Cookie: s.cookie },
      });
      const j = await r.json();
      attemptIds.push({ cookie: s.cookie, attemptId: j.attempt.id });
    }

    // Progressive Read Load: 50 -> 100 -> 250 -> 500 concurrent student dashboard assessment list loads
    console.log("Phase 1: Progressive Read Concurrency (GET /api/assessments?mode=student)");
    for (const n of [50, 100, 250, 500]) {
      summary.push(
        await runWave(`READ_LIST_${n}`, n, (i) =>
          reqWithCookie("/api/assessments?mode=student", students[i % students.length].cookie)
        )
      );
    }

    // Progressive Write Concurrency: 50 -> 100 -> 250 concurrent answer autosaves (serialized safely via withDbLock)
    console.log("\nPhase 2: Progressive Write Concurrency (POST /api/assessments/[id]/answers)");
    for (const n of [50, 100, 250]) {
      summary.push(
        await runWave(`WRITE_SAVE_${n}`, n, (i) => {
          const target = attemptIds[i % attemptIds.length];
          return reqWithCookie(`/api/assessments/${asmtId}/answers`, target.cookie, {
            method: "POST",
            body: {
              attempt_id: target.attemptId,
              question_id: q1Id,
              selected_option_ids: [q1OptA],
              client_updated_at: new Date(Date.now() + i).toISOString(),
            },
          });
        })
      );
    }

    // Concurrent Submissions (20 unique students submitting simultaneously)
    console.log("\nPhase 3: Simultaneous Submissions (20 unique students submitting concurrently)");
    summary.push(
      await runWave("CONCURRENT_SUBMIT_20", 20, (i) => {
        const target = attemptIds[i];
        return reqWithCookie(`/api/assessments/${asmtId}/submit`, target.cookie, {
          method: "POST",
          body: { attempt_id: target.attemptId },
        });
      })
    );

    // Creator Analytics under load (50 concurrent analytics reads)
    console.log("\nPhase 4: Analytics Dashboard Concurrency (GET /api/assessments/[id]/analytics)");
    summary.push(
      await runWave("ANALYTICS_READ_50", 50, () =>
        reqWithCookie(`/api/assessments/${asmtId}/analytics`, prof.cookie)
      )
    );

    console.log("\n=== LOAD TEST COMPLETE ===");
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    fs.writeFileSync(DB_PATH, snapshot, "utf-8");
    console.log("Restored data/starsky-db.json cleanly after load test.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
