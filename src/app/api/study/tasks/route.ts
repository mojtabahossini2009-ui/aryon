import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

function mapTask(row: any) {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    subject: String(row.subject || ""),
    due: row.due_date ? String(row.due_date).slice(0, 10) : "",
    done: Boolean(row.done),
    kind: String(row.kind || "تکلیف"),
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const tasks = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT id, title, subject, due_date, done, kind
         FROM public.study_tasks
         WHERE user_id = $1
         ORDER BY due_date ASC, created_at DESC`,
        [user.id]
      );
      return result.rows.map(mapTask);
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    console.error("Study tasks GET error:", error);
    return NextResponse.json({ error: "دریافت تکالیف با مشکل مواجه شد." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const due = typeof body.due === "string" ? body.due.trim() : "";
    const kind = typeof body.kind === "string" ? body.kind.trim() : "تکلیف";

    if (!title || title.length > 250 || subject.length > 150 || !due || !/^\d{4}-\d{2}-\d{2}$/.test(due) || !kind || kind.length > 40) {
      return NextResponse.json({ error: "عنوان، درس، نوع کار و تاریخ معتبر وارد کن." }, { status: 400 });
    }

    const task = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `INSERT INTO public.study_tasks (user_id, title, subject, due_date, done, kind)
         VALUES ($1, $2, $3, $4::date, FALSE, $5)
         RETURNING id, title, subject, due_date, done, kind`,
        [user.id, title, subject, due, kind]
      );
      return mapTask(result.rows[0]);
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("Study tasks POST error:", error);
    return NextResponse.json({ error: "ثبت تکلیف با مشکل مواجه شد." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const done = body.done;

    if (!id || typeof done !== "boolean") {
      return NextResponse.json({ error: "اطلاعات وضعیت تکلیف معتبر نیست." }, { status: 400 });
    }

    const task = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `UPDATE public.study_tasks
         SET done = $3, updated_at = NOW()
         WHERE id = $1 AND user_id = $2
         RETURNING id, title, subject, due_date, done, kind`,
        [id, user.id, done]
      );
      return result.rows[0] ? mapTask(result.rows[0]) : null;
    });

    if (!task) return NextResponse.json({ error: "تکلیف پیدا نشد." }, { status: 404 });
    return NextResponse.json({ task });
  } catch (error) {
    console.error("Study tasks PATCH error:", error);
    return NextResponse.json({ error: "به‌روزرسانی تکلیف با مشکل مواجه شد." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "شناسه تکلیف مشخص نشده است." }, { status: 400 });

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `DELETE FROM public.study_tasks WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, user.id]
      );
      return result.rowCount ?? 0;
    });

    if (!deleted) return NextResponse.json({ error: "تکلیف پیدا نشد." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Study tasks DELETE error:", error);
    return NextResponse.json({ error: "حذف تکلیف با مشکل مواجه شد." }, { status: 500 });
  }
}
