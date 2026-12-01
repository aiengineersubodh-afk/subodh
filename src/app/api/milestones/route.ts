import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { readDb, writeDb, logActivity, createNotification } from "@/lib/db";
import { ProjectMilestone } from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const applicationId = searchParams.get("application_id");
    const internshipId = searchParams.get("internship_id");

    const db = readDb();
    let milestones = db.project_milestones || [];

    // Security & Data Isolation: Strictly enforce role-based access control
    if (session.user.role === "admin") {
      if (applicationId) {
        milestones = milestones.filter((m) => m.application_id === applicationId);
      } else if (internshipId) {
        milestones = milestones.filter((m) => m.internship_id === internshipId);
      }
    } else if (session.user.role === "student") {
      const studentId = session.studentProfile?.id;
      if (!studentId) {
        return NextResponse.json({ success: true, milestones: [] });
      }
      milestones = milestones.filter((m) => m.student_profile_id === studentId);
      if (applicationId) {
        milestones = milestones.filter((m) => m.application_id === applicationId);
      } else if (internshipId) {
        milestones = milestones.filter((m) => m.internship_id === internshipId);
      }
    } else if (session.user.role === "scholar" || session.user.role === "faculty") {
      const supervisorId = session.scholarProfile?.id || session.facultyProfile?.id;
      if (!supervisorId) {
        return NextResponse.json({ success: true, milestones: [] });
      }
      milestones = milestones.filter((m) => m.scholar_profile_id === supervisorId);
      if (applicationId) {
        milestones = milestones.filter((m) => m.application_id === applicationId);
      } else if (internshipId) {
        milestones = milestones.filter((m) => m.internship_id === internshipId);
      }
    } else {
      return NextResponse.json({ success: false, error: "Access denied" }, { status: 403 });
    }

    return NextResponse.json({
      success: true,
      milestones: milestones.sort(
        (a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
      ),
    });
  } catch (error) {
    console.error("Milestones GET error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "scholar" && session.user.role !== "faculty" && session.user.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Only research supervisors may create project milestones" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { application_id, title, description, due_date } = body as {
      application_id: string;
      title: string;
      description: string;
      due_date: string;
    };

    if (!application_id || !title || !description || !due_date) {
      return NextResponse.json(
        { success: false, error: "application_id, title, description, and due_date are required" },
        { status: 400 }
      );
    }

    const db = readDb();
    const application = db.internship_applications.find((a) => a.id === application_id);
    if (!application) {
      return NextResponse.json(
        { success: false, error: "Internship application not found" },
        { status: 404 }
      );
    }

    // Verify ownership
    const supervisorId = session.scholarProfile?.id || session.facultyProfile?.id;
    if (session.user.role !== "admin" && application.scholar_profile_id !== supervisorId) {
      return NextResponse.json(
        { success: false, error: "You are not authorized to create milestones for this application" },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();
    const milestoneId = `mile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const newMilestone: ProjectMilestone = {
      id: milestoneId,
      application_id: application.id,
      internship_id: application.internship_id,
      student_profile_id: application.student_profile_id,
      scholar_profile_id: application.scholar_profile_id,
      title,
      description,
      due_date,
      status: "pending",
      created_at: now,
      updated_at: now,
    };

    db.project_milestones = db.project_milestones || [];
    db.project_milestones.push(newMilestone);

    // Notify student
    const studentProfile = db.student_profiles.find((s) => s.id === application.student_profile_id);
    if (studentProfile) {
      createNotification(
        db,
        studentProfile.profile_id,
        "New Research Milestone Assigned",
        `Supervisor assigned a new milestone: "${title}". Due date: ${new Date(due_date).toLocaleDateString()}.`,
        "info",
        "/dashboard/student/applications"
      );
    }

    logActivity(
      db,
      session.user.id,
      session.user.full_name,
      session.user.role,
      "Created Project Milestone",
      "project_milestones",
      milestoneId,
      `Assigned milestone "${title}" for application ${application.id}.`
    );

    writeDb(db);

    return NextResponse.json({
      success: true,
      message: "Project milestone created successfully.",
      milestone: newMilestone,
    });
  } catch (error) {
    console.error("Milestones POST error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { milestone_id, deliverable_url, deliverable_notes, action, feedback } = body as {
      milestone_id: string;
      deliverable_url?: string;
      deliverable_notes?: string;
      action?: "submit" | "approve" | "request_changes";
      feedback?: string;
    };

    if (!milestone_id) {
      return NextResponse.json(
        { success: false, error: "milestone_id is required" },
        { status: 400 }
      );
    }

    const db = readDb();
    db.project_milestones = db.project_milestones || [];

    const milestoneIndex = db.project_milestones.findIndex((m) => m.id === milestone_id);
    if (milestoneIndex === -1) {
      return NextResponse.json(
        { success: false, error: "Milestone not found" },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const milestone = db.project_milestones[milestoneIndex];

    // Student submitting deliverable
    if (action === "submit" || deliverable_url) {
      const studentId = session.studentProfile?.id;
      if (session.user.role !== "admin" && (!studentId || milestone.student_profile_id !== studentId)) {
        return NextResponse.json(
          { success: false, error: "Only the assigned student collaborator may submit deliverables for this milestone." },
          { status: 403 }
        );
      }

      milestone.deliverable_url = deliverable_url || milestone.deliverable_url;
      milestone.deliverable_notes = deliverable_notes || milestone.deliverable_notes;
      milestone.status = "submitted";
      milestone.updated_at = now;

      // Notify supervisor
      const scholar = db.phd_scholar_profiles.find((s) => s.id === milestone.scholar_profile_id);
      if (scholar) {
        createNotification(
          db,
          scholar.profile_id,
          "Milestone Deliverable Submitted",
          `A student collaborator submitted deliverables for milestone: "${milestone.title}".`,
          "info",
          "/dashboard/scholar/applications"
        );
      }
    } else if (action === "approve") {
      const supervisorId = session.scholarProfile?.id || session.facultyProfile?.id;
      if (session.user.role !== "admin" && (!supervisorId || milestone.scholar_profile_id !== supervisorId)) {
        return NextResponse.json(
          { success: false, error: "Only the assigned supervising researcher may approve milestone deliverables." },
          { status: 403 }
        );
      }

      milestone.status = "approved";
      milestone.feedback = feedback || "Milestone deliverable approved.";
      milestone.approved_at = now;
      milestone.updated_at = now;

      // Notify student
      const student = db.student_profiles.find((s) => s.id === milestone.student_profile_id);
      if (student) {
        createNotification(
          db,
          student.profile_id,
          "Milestone Approved!",
          `Congratulations! Your milestone "${milestone.title}" was approved by your research supervisor.`,
          "success",
          "/dashboard/student/applications"
        );
      }
    } else if (action === "request_changes") {
      const supervisorId = session.scholarProfile?.id || session.facultyProfile?.id;
      if (session.user.role !== "admin" && (!supervisorId || milestone.scholar_profile_id !== supervisorId)) {
        return NextResponse.json(
          { success: false, error: "Only the assigned supervising researcher may request changes on milestone deliverables." },
          { status: 403 }
        );
      }

      milestone.status = "changes_requested";
      milestone.feedback = feedback || "Changes requested on deliverable.";
      milestone.updated_at = now;

      // Notify student
      const student = db.student_profiles.find((s) => s.id === milestone.student_profile_id);
      if (student) {
        createNotification(
          db,
          student.profile_id,
          "Changes Requested on Milestone Deliverable",
          `Supervisor requested revisions on "${milestone.title}". Feedback: ${feedback || "Please review notes"}`,
          "warning",
          "/dashboard/student/applications"
        );
      }
    } else {
      return NextResponse.json(
        { success: false, error: "Invalid action. Supported actions: submit, approve, request_changes." },
        { status: 400 }
      );
    }

    writeDb(db);

    return NextResponse.json({
      success: true,
      message: "Milestone updated successfully.",
      milestone,
    });
  } catch (error) {
    console.error("Milestones PATCH error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
