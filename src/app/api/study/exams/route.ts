
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

function dateOnly(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب کاربری شو." },
        { status: 401 }
      );
    }

    const exams = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT
           e.id,
           e.subject_id,
           s.title AS subject_name,
           e.title,
           e.exam_at,
           to_char(e.exam_at, 'YYYY-MM-DD') AS exam_date,
           e.location,
           e.notes,
           e.status,
           e.chapters,
           e.difficulty,
           e.target_hours,
           e.created_at
         FROM public.exams e
         LEFT JOIN public.study_subjects s
           ON s.id = e.subject_id
          AND s.user_id = e.user_id
         WHERE e.user_id = $1
         ORDER BY e.exam_at ASC NULLS LAST, e.created_at DESC`,
        [user.id]
      );

      return result.rows.map((row) => ({
        id: String(row.id),
        subjectId: row.subject_id ? String(row.subject_id) : "",
        subject: row.subject_name || "",
        title: row.title,
        date: row.exam_date || dateOnly(row.exam_at),
        location: row.location || "",
        notes: row.notes || "",
        chapters: row.chapters || "",
        difficulty: row.difficulty || "متوسط",
        hours: Number(row.target_hours || 1),
        status: row.status,
        createdAt: row.created_at,
      }));
    });

    return NextResponse.json({ exams });
  } catch (error) {
    console.error("Study exams GET error:", error);

    return NextResponse.json(
      { error: "دریافت امتحان‌ها با مشکل مواجه شد." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب کاربری شو." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const subjectId =
      typeof body.subjectId === "string" && body.subjectId.trim()
        ? body.subjectId.trim()
        : null;

    const date =
      typeof body.date === "string" && body.date.trim()
        ? body.date.trim()
        : null;

    const location =
      typeof body.location === "string" ? body.location.trim() : "";

    const notes =
      typeof body.notes === "string" ? body.notes.trim() : "";

    const chapters =
      typeof body.chapters === "string" ? body.chapters.trim() : "";

    const difficulty =
      typeof body.difficulty === "string"
        ? body.difficulty.trim()
        : "متوسط";

    const hours = Number(body.hours ?? 1);

    if (!title || title.length > 200) {
      return NextResponse.json(
        { error: "عنوان امتحان الزامی است و حداکثر ۲۰۰ کاراکتر است." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(hours) || hours < 1 || hours > 100) {
      return NextResponse.json(
        { error: "ساعت مطالعه باید عددی بین ۱ تا ۱۰۰ باشد." },
        { status: 400 }
      );
    }

    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "فرمت تاریخ معتبر نیست." },
        { status: 400 }
      );
    }

    const exam = await withUserDb(user.id, async (client) => {
      if (subjectId) {
        const subject = await client.query(
          `SELECT id
           FROM public.study_subjects
           WHERE id = $1 AND user_id = $2`,
          [subjectId, user.id]
        );

        if (subject.rowCount === 0) {
          throw new Error("INVALID_SUBJECT");
        }
      }

      const result = await client.query(
        `INSERT INTO public.exams
           (
             user_id,
             subject_id,
             title,
             exam_at,
             location,
             notes,
             status,
             chapters,
             difficulty,
             target_hours
           )
         VALUES ($1, $2, $3, $4, $5, $6, 'upcoming', $7, $8, $9)
         RETURNING
           id, subject_id, title, exam_at,
           to_char(exam_at, 'YYYY-MM-DD') AS exam_date,
           location, notes, status, chapters, difficulty, target_hours, created_at`,
        [
          user.id,
          subjectId,
          title,
          date,
          location || null,
          notes || null,
          chapters || null,
          difficulty || null,
          hours,
        ]
      );

      const row = result.rows[0];

      return {
        id: String(row.id),
        subjectId: row.subject_id ? String(row.subject_id) : "",
        subject: "",
        title: row.title,
        date: row.exam_date || dateOnly(row.exam_at),
        location: row.location || "",
        notes: row.notes || "",
        chapters: row.chapters || "",
        difficulty: row.difficulty || "متوسط",
        hours: Number(row.target_hours || 1),
        status: row.status,
        createdAt: row.created_at,
      };
    });

    return NextResponse.json({ exam }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_SUBJECT") {
      return NextResponse.json(
        { error: "درس انتخاب‌شده معتبر نیست." },
        { status: 400 }
      );
    }

    console.error("Study exams POST error:", error);

    return NextResponse.json(
      { error: "ثبت امتحان با مشکل مواجه شد." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب کاربری شو." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "شناسه امتحان مشخص نشده است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `DELETE FROM public.exams
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount ?? 0;
    });

    if (deleted === 0) {
      return NextResponse.json(
        { error: "امتحان پیدا نشد یا قابل حذف نیست." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Study exams DELETE error:", error);

    return NextResponse.json(
      { error: "حذف امتحان با مشکل مواجه شد." },
      { status: 500 }
    );
  }
}
