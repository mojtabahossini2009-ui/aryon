import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

function mapNote(row: any) {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    body: String(row.body || ""),
    tag: String(row.tag || "عمومی"),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at || ""),
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });

    const notes = await withUserDb(user.id, async client => {
      const result = await client.query(
        `SELECT id, title, body, tag, updated_at
         FROM public.study_notes
         WHERE user_id = $1
         ORDER BY updated_at DESC`,
        [user.id]
      );
      return result.rows.map(mapNote);
    });

    return NextResponse.json({ notes });
  } catch (error) {
    console.error("Study notes GET error:", error);
    return NextResponse.json({ error: "دریافت یادداشت‌ها با مشکل مواجه شد." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });

    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.body === "string" ? body.body.trim() : "";
    const tag = typeof body.tag === "string" ? body.tag.trim() : "عمومی";

    if (!title || !content || title.length > 200 || content.length > 20000 || tag.length > 60) {
      return NextResponse.json({ error: "عنوان، متن و برچسب یادداشت را معتبر وارد کن." }, { status: 400 });
    }

    const note = await withUserDb(user.id, async client => {
      const result = await client.query(
        `INSERT INTO public.study_notes (user_id, title, body, tag)
         VALUES ($1, $2, $3, $4)
         RETURNING id, title, body, tag, updated_at`,
        [user.id, title, content, tag || "عمومی"]
      );
      return mapNote(result.rows[0]);
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    console.error("Study notes POST error:", error);
    return NextResponse.json({ error: "ذخیره یادداشت ناموفق بود." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });

    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.body === "string" ? body.body.trim() : "";
    const tag = typeof body.tag === "string" ? body.tag.trim() : "عمومی";

    if (!id || !title || !content || title.length > 200 || content.length > 20000 || tag.length > 60) {
      return NextResponse.json({ error: "اطلاعات یادداشت معتبر نیست." }, { status: 400 });
    }

    const note = await withUserDb(user.id, async client => {
      const result = await client.query(
        `UPDATE public.study_notes
         SET title = $3, body = $4, tag = $5, updated_at = NOW()
         WHERE id = $1 AND user_id = $2
         RETURNING id, title, body, tag, updated_at`,
        [id, user.id, title, content, tag || "عمومی"]
      );
      return result.rows[0] ? mapNote(result.rows[0]) : null;
    });

    if (!note) return NextResponse.json({ error: "یادداشت پیدا نشد." }, { status: 404 });
    return NextResponse.json({ note });
  } catch (error) {
    console.error("Study notes PATCH error:", error);
    return NextResponse.json({ error: "ویرایش یادداشت ناموفق بود." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });

    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "شناسه یادداشت مشخص نشده است." }, { status: 400 });

    const deleted = await withUserDb(user.id, async client => {
      const result = await client.query(
        `DELETE FROM public.study_notes WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, user.id]
      );
      return result.rowCount ?? 0;
    });

    if (!deleted) return NextResponse.json({ error: "یادداشت پیدا نشد." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Study notes DELETE error:", error);
    return NextResponse.json({ error: "حذف یادداشت ناموفق بود." }, { status: 500 });
  }
}
