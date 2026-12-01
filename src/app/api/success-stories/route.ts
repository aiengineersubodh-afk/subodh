import { NextRequest, NextResponse } from "next/server";
import { getSuccessStories, getSuccessStoryBySlug, readDb } from "@/lib/db";
import { getSessionContext } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");
    const domain = searchParams.get("domain");
    const featured = searchParams.get("featured") === "true";
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : undefined;

    // Single story by slug
    if (slug) {
      const story = getSuccessStoryBySlug(slug);
      if (!story) {
        // If not found in published, check if admin can preview
        const session = await getSessionContext();
        if (session?.user.role === "admin") {
          const db = readDb();
          const adminStory = (db.success_stories || []).find((s) => s.slug === slug || s.id === slug);
          if (adminStory) {
            return NextResponse.json({ success: true, story: adminStory, isPreview: true });
          }
        }
        return NextResponse.json({ success: false, error: "Success story not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, story });
    }

    // List stories (strictly published only for public visitors)
    let stories = getSuccessStories(true, featured);

    if (domain && domain !== "all") {
      stories = stories.filter((s) => s.academic_domain.toLowerCase().includes(domain.toLowerCase()));
    }

    if (limit && limit > 0) {
      stories = stories.slice(0, limit);
    }

    return NextResponse.json({
      success: true,
      count: stories.length,
      stories,
    });
  } catch (error) {
    console.error("Success Stories API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
