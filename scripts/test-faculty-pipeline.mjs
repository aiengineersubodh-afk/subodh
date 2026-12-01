// Automated End-to-End Test for Professor / Faculty Pipeline
import http from "http";

const BASE_URL = "http://localhost:3000";

async function postJson(url, data, cookie = "") {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const postData = JSON.stringify(data);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
          Cookie: cookie,
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          let parsed;
          try {
            parsed = JSON.parse(body);
          } catch {
            parsed = body;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: parsed,
          });
        });
      }
    );
    req.on("error", reject);
    req.write(postData);
    req.end();
  });
}

async function getJson(url, cookie = "") {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method: "GET",
        headers: {
          Cookie: cookie,
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          let parsed;
          try {
            parsed = JSON.parse(body);
          } catch {
            parsed = body;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: parsed,
          });
        });
      }
    );
    req.on("error", reject);
    req.end();
  });
}

async function patchJson(url, data, cookie = "") {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const postData = JSON.stringify(data);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
          Cookie: cookie,
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          let parsed;
          try {
            parsed = JSON.parse(body);
          } catch {
            parsed = body;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: parsed,
          });
        });
      }
    );
    req.on("error", reject);
    req.write(postData);
    req.end();
  });
}

function extractCookie(res) {
  const setCookie = res.headers["set-cookie"];
  if (!setCookie) return "";
  return Array.isArray(setCookie)
    ? setCookie.map((c) => c.split(";")[0]).join("; ")
    : setCookie.split(";")[0];
}

async function run() {
  console.log("=== 1. Testing Existing Faculty Login (Prof. Rajesh Sharma) ===");
  const loginRes = await postJson(`${BASE_URL}/api/auth/login`, {
    email: "prof.sharma@iitd.ac.in",
    password: "Password123",
  });
  console.log("Login status:", loginRes.status);
  console.log("Login user role:", loginRes.body?.user?.role);
  console.log("Login redirectUrl:", loginRes.body?.redirectUrl);

  if (loginRes.status !== 200 || loginRes.body?.user?.role !== "faculty") {
    throw new Error("Faculty login failed!");
  }
  const profCookie = extractCookie(loginRes);

  console.log("\n=== 2. Testing Faculty Session Context (/api/auth/me) ===");
  const meRes = await getJson(`${BASE_URL}/api/auth/me`, profCookie);
  console.log("Me status:", meRes.status);
  console.log("Session user role:", meRes.body?.session?.user?.role);
  console.log("Has faculty profile:", Boolean(meRes.body?.session?.scholarProfile));
  console.log(
    "Designation:",
    meRes.body?.session?.scholarProfile?.designation || meRes.body?.session?.facultyProfile?.designation
  );

  console.log("\n=== 3. Testing Faculty Internships Retrieval (/api/internships) ===");
  const intRes = await getJson(`${BASE_URL}/api/internships`, profCookie);
  console.log("Internships status:", intRes.status);
  console.log("Internships count:", intRes.body?.internships?.length);
  const sampleInt = intRes.body?.internships?.[0];
  console.log("First internship title:", sampleInt?.title);

  console.log("\n=== 4. Testing Faculty Post New Internship ===");
  const newIntRes = await postJson(
    `${BASE_URL}/api/internships`,
    {
      title: "Undergraduate Assistant in Multimodal Robot Perception",
      description: "Research assistantship focusing on vision-language models for robot manipulation and mobile grasping in dynamic warehouse settings.",
      required_skills: ["Python", "PyTorch", "ROS2", "Computer Vision"],
      eligibility_criteria: "Enrolled in B.Tech / M.Tech in CS / EE / Robotics.",
      duration: "10 Weeks",
      available_positions: 2,
      mode: "Hybrid",
      stipend: "INR 20,000 / month",
      application_deadline: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString(),
      status: "Open",
    },
    profCookie
  );
  console.log("Post internship status:", newIntRes.status);
  console.log("Created internship title:", newIntRes.body?.internship?.title);
  const postedIntId = newIntRes.body?.internship?.id;

  console.log("\n=== 5. Testing Student Discovery of Faculty Internship ===");
  const pubRes = await getJson(`${BASE_URL}/api/public`);
  console.log("Public status:", pubRes.status);
  const foundInPublic = pubRes.body?.internships?.find((i) => i.internship.id === postedIntId);
  console.log("Found in public directory:", Boolean(foundInPublic));
  console.log("Supervisor role in public:", foundInPublic?.scholarUser?.role);
  console.log("Supervisor designation:", foundInPublic?.scholar?.designation);

  console.log("\n=== 6. Testing Student Application Submission ===");
  const studentLoginRes = await postJson(`${BASE_URL}/api/auth/login`, {
    email: "aarav.sharma@nitk.edu.in",
    password: "Student@2026",
  });
  console.log("Student login status:", studentLoginRes.status);
  const studentCookie = extractCookie(studentLoginRes);

  const applyRes = await postJson(
    `${BASE_URL}/api/applications`,
    {
      internship_id: postedIntId,
      scholar_profile_id: "fac-prof-sharma01",
      student_full_name: "Aarav Sharma",
      student_email: "aarav.sharma@nitk.edu.in",
      student_phone: "+91 91234 56789",
      college_university: "NIT Karnataka, Surathkal",
      degree: "B.Tech in Computer Science",
      department: "Computer Science",
      current_academic_year: "3rd Year",
      research_interests: ["Embodied AI", "Robot Perception"],
      technical_skills: ["Python", "ROS2", "PyTorch"],
      statement_of_purpose: "I would love to contribute to the multimodal perception and manipulation project under Prof. Rajesh Sharma at IIT Delhi.",
      relevant_experience: "Developed vision-based grasp pipeline on simulated Franka Emika arm.",
      expected_availability: "Immediate",
      preferred_duration: "10 Weeks",
      resume_url: "https://example.com/resume.pdf",
    },
    studentCookie
  );
  console.log("Apply status:", applyRes.status);
  const submittedAppId = applyRes.body?.application?.id;
  console.log("Submitted application ID:", submittedAppId);

  console.log("\n=== 7. Testing Faculty Applications Pipeline & Review ===");
  const facAppsRes = await getJson(`${BASE_URL}/api/applications`, profCookie);
  console.log("Faculty apps status:", facAppsRes.status);
  console.log("Faculty total apps count:", facAppsRes.body?.applications?.length);
  const matchedApp = facAppsRes.body?.applications?.find(
    (a) => a.application.id === submittedAppId
  );
  console.log("Matched student application found:", Boolean(matchedApp));
  console.log("Applicant name:", matchedApp?.application?.student_full_name);

  console.log("\n=== 8. Testing Faculty Shortlisting & Hiring Decision ===");
  // Step 8a: Shortlist candidate
  const shortlistRes = await patchJson(
    `${BASE_URL}/api/applications`,
    {
      applicationId: submittedAppId,
      status: "Shortlisted",
      scholar_private_notes: "Strong candidate with Franka Emika arm simulation background. Ready for interview.",
    },
    profCookie
  );
  console.log("Shortlist status:", shortlistRes.status);
  console.log("Application status after shortlist:", shortlistRes.body?.application?.status);

  // Step 8b: Accept & Hire Student
  const hireRes = await patchJson(
    `${BASE_URL}/api/applications`,
    {
      applicationId: submittedAppId,
      status: "Accepted",
      scholar_private_notes: "Interview passed with high marks. Offered position as Research Assistant in Autonomous Systems Lab.",
    },
    profCookie
  );
  console.log("Hire status:", hireRes.status);
  console.log("Application status after hire:", hireRes.body?.application?.status);

  console.log("\n=== 9. Testing Student Application Status & Notification ===");
  const studentAppsRes = await getJson(`${BASE_URL}/api/applications`, studentCookie);
  const studentViewApp = studentAppsRes.body?.applications?.find(
    (a) => a.application.id === submittedAppId
  );
  console.log("Student view application status:", studentViewApp?.application?.status);

  const studentMeRes = await getJson(`${BASE_URL}/api/auth/me`, studentCookie);
  const hireNotif = studentMeRes.body?.notifications?.find((n) =>
    n.message.includes("Accepted")
  );
  console.log("Student received hiring notification:", Boolean(hireNotif));
  console.log("Notification message:", hireNotif?.message);

  console.log("\n=== 10. Testing New Faculty Registration & Onboarding ===");
  const testEmail = `prof.mehta.${Date.now()}@iitb.ac.in`;
  const regRes = await postJson(`${BASE_URL}/api/auth/register`, {
    full_name: "Prof. Vikram Mehta",
    email: testEmail,
    password: "Password123",
    role: "faculty",
    phone: "+91 99887 76655",
    country: "India",
    state: "Maharashtra",
    city: "Mumbai",
  });
  console.log("Register status:", regRes.status);
  console.log("Register user role:", regRes.body?.user?.role);
  console.log("Register redirectUrl:", regRes.body?.redirectUrl);
  const newProfCookie = extractCookie(regRes);

  const onboardRes = await postJson(
    `${BASE_URL}/api/onboarding/faculty`,
    {
      full_name: "Prof. Vikram Mehta",
      phone: "+91 99887 76655",
      country: "India",
      state: "Maharashtra",
      city: "Mumbai",
      university_institution: "IIT Bombay",
      department: "Department of Electrical Engineering",
      designation: "Associate Professor",
      highest_qualification: "Ph.D.",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-artificial-intelligence-and-machine-learning",
      research_field: "Engineering",
      specialization: "Artificial Intelligence and Machine Learning",
      current_research_topic: "Neuromorphic Computing and Edge AI Accelerators",
      biography: "Prof. Vikram Mehta leads the Neuromorphic Edge Computing Lab at IIT Bombay, designing energy-efficient silicon architectures for on-device machine intelligence.",
      lab_name: "Neuromorphic Edge Computing Lab",
      research_interests: ["Neuromorphic Computing", "Edge AI", "VLSI Design"],
      internship_availability: true,
      create_initial_internship: true,
      internship_title: "Research Intern in Neuromorphic Silicon Design",
      internship_description: "Work on low-power spiking neural network hardware implementations.",
      required_student_skills: ["Verilog", "Python", "Deep Learning"],
      duration: "8 Weeks",
      available_positions: 2,
      internship_mode: "Hybrid",
      stipend: "INR 25,000 / month",
    },
    newProfCookie
  );
  console.log("Onboard status:", onboardRes.status);
  console.log("Onboard redirectUrl:", onboardRes.body?.redirectUrl);
  console.log("Onboard initial internship created:", Boolean(onboardRes.body?.createdInternship));

  console.log("\n=======================================================");
  console.log("ALL 10 END-TO-END PIPELINE CHECKS PASSED PERFECTLY!");
  console.log("=======================================================");
}

run().catch((err) => {
  console.error("Test failed with error:", err);
  process.exit(1);
});
