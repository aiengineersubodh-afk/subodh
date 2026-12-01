import { NextRequest, NextResponse } from "next/server";
import {
  getKnowledgeCategories,
  getKnowledgeArticles,
  getKnowledgeArticleBySlug,
  readDb,
  writeDb,
  logActivity,
} from "@/lib/db";
import { getSessionContext } from "@/lib/auth";
import { KnowledgeArticle } from "@/types/database";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");
    const category = searchParams.get("category");
    const featured = searchParams.get("featured") === "true";
    const q = searchParams.get("q");

    // Single article lookup
    if (slug) {
      const article = getKnowledgeArticleBySlug(slug);
      if (!article) {
        return NextResponse.json({ success: false, error: "Article not found" }, { status: 404 });
      }

      // Increment view count asynchronously
      try {
        const db = readDb();
        const art = db.knowledge_articles.find((a) => a.id === article.id);
        if (art) {
          art.views_count = (art.views_count || 0) + 1;
          writeDb(db);
        }
      } catch {}

      const related = getKnowledgeArticles(article.category_slug)
        .filter((a) => a.id !== article.id)
        .slice(0, 3);

      return NextResponse.json({
        success: true,
        article,
        related,
      });
    }

    const categories = getKnowledgeCategories();
    let articles = getKnowledgeArticles(category || undefined, featured || undefined);

    if (q) {
      const query = q.toLowerCase();
      articles = articles.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.excerpt.toLowerCase().includes(query) ||
          a.author_name.toLowerCase().includes(query) ||
          a.tags.some((t) => t.toLowerCase().includes(query))
      );
    }

    return NextResponse.json({
      success: true,
      categories,
      articles,
    });
  } catch (error) {
    console.error("Knowledge GET error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (
      session.user.role !== "scholar" &&
      session.user.role !== "faculty" &&
      session.user.role !== "admin"
    ) {
      return NextResponse.json(
        { success: false, error: "Only verified researchers and editors may publish articles." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      title,
      category_slug,
      excerpt,
      content,
      cover_image_url,
      reading_time_minutes,
      tags,
      is_featured,
      status,
    } = body;

    if (!title || !category_slug || !excerpt || !content) {
      return NextResponse.json(
        { success: false, error: "Title, category, excerpt, and content are required." },
        { status: 400 }
      );
    }

    const db = readDb();
    db.knowledge_articles = db.knowledge_articles || [];
    db.knowledge_categories = db.knowledge_categories || [];

    const categoryObj = db.knowledge_categories.find((c) => c.slug === category_slug);
    if (!categoryObj) {
      return NextResponse.json({ success: false, error: "Invalid category slug." }, { status: 400 });
    }

    const now = new Date().toISOString();
    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
      "-" +
      Math.random().toString(36).substring(2, 6);

    const scholar = session.scholarProfile || session.facultyProfile;

    const newArticle: KnowledgeArticle = {
      id: `art-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      slug,
      category_id: categoryObj.id,
      category_slug: categoryObj.slug,
      excerpt: excerpt.trim(),
      content: content.trim(),
      cover_image_url: cover_image_url || undefined,
      author_profile_id: session.user.id,
      author_name: session.user.full_name,
      author_title: scholar
        ? `${scholar.highest_qualification || "Doctoral Researcher"} • ${scholar.university_institution}`
        : "STARSKY Academic Editorial Team",
      author_avatar_url: session.user.avatar_url,
      reading_time_minutes: Number(reading_time_minutes) || Math.max(3, Math.ceil(content.split(/\s+/).length / 200)),
      tags: Array.isArray(tags) ? tags : [],
      status: session.user.role === "admin" ? status || "published" : "published",
      is_featured: session.user.role === "admin" ? Boolean(is_featured) : false,
      views_count: 0,
      published_at: now,
      created_at: now,
      updated_at: now,
    };

    db.knowledge_articles.unshift(newArticle);
    categoryObj.articles_count = (categoryObj.articles_count || 0) + 1;

    logActivity(
      db,
      session.user.id,
      session.user.full_name,
      session.user.role,
      "Published Knowledge Article",
      "knowledge_articles",
      newArticle.id,
      `Published "${newArticle.title}" in category ${categoryObj.name}.`
    );

    writeDb(db);

    return NextResponse.json({
      success: true,
      message: "Article published successfully to Knowledge Hub.",
      article: newArticle,
    });
  } catch (error) {
    console.error("Knowledge POST error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "Article ID is required." }, { status: 400 });
    }

    const db = readDb();
    const article = db.knowledge_articles.find((a) => a.id === id);
    if (!article) {
      return NextResponse.json({ success: false, error: "Article not found." }, { status: 404 });
    }

    // Authorization: owner or admin
    if (session.user.role !== "admin" && article.author_profile_id !== session.user.id) {
      return NextResponse.json(
        { success: false, error: "Forbidden: You can only edit your own articles." },
        { status: 403 }
      );
    }

    if (updates.title) article.title = String(updates.title);
    if (updates.excerpt) article.excerpt = String(updates.excerpt);
    if (updates.content) article.content = String(updates.content);
    if (updates.status) article.status = updates.status;
    if (session.user.role === "admin" && updates.is_featured !== undefined) {
      article.is_featured = Boolean(updates.is_featured);
    }
    if (Array.isArray(updates.tags)) article.tags = updates.tags;

    article.updated_at = new Date().toISOString();
    writeDb(db);

    return NextResponse.json({
      success: true,
      message: "Article updated successfully.",
      article,
    });
  } catch (error) {
    console.error("Knowledge PATCH error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
