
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

function mapGrade(row: any) {
  return {
    id: String(row.id),
    subject: row.subject,
    title: row.title,
    score: Number(row.score),
    total: Number(row.total),
    date: dateOnly(row.grade_date),
    note: row.note || "",
  };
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

    const grades = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT id, subject, title, score, total, grade_date, note
         FROM public.study_grades
         WHERE user_id = $1
         ORDER BY grade_date DESC NULLS LAST, created_at DESC`,
        [user.id]
      );

      return result.rows.map(mapGrade);
    });

    return NextResponse.json({ grades });
  } catch (error) {
    console.error("Study grades GET error:", error);

    return NextResponse.json(
      { error: "دریافت نمره‌ها با مشکل مواجه شد." },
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

    const subject =
      typeof body.subject === "string" ? body.subject.trim() : "";

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const score = Number(body.score);
    const total = Number(body.total);

    const date =
      typeof body.date === "string" && body.date.trim()
        ? body.date.trim()
        : null;

    const note =
      typeof body.note === "string" ? body.note.trim() : "";

    if (!subject || !title) {
      return NextResponse.json(
        { error: "نام درس و عنوان ارزیابی الزامی است." },
        { status: 400 }
      );
    }

    if (
      subject.length > 150 ||
      title.length > 200 ||
      note.length > 5000
    ) {
      return NextResponse.json(
        { error: "طول یکی از فیلدها بیش از حد مجاز است." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(score) ||
      !Number.isFinite(total) ||
      score < 0 ||
      total <= 0 ||
      score > total
    ) {
      return NextResponse.json(
        { error: "نمره باید بین صفر و نمره کل باشد." },
        { status: 400 }
      );
    }

    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "فرمت تاریخ معتبر نیست." },
        { status: 400 }
      );
    }

    const grade = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `INSERT INTO public.study_grades
           (user_id, subject, title, score, total, grade_date, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, subject, title, score, total, grade_date, note`,
        [
          user.id,
          subject,
          title,
          score,
          total,
          date,
          note || null,
        ]
      );

      return mapGrade(result.rows[0]);
    });

    return NextResponse.json({ grade }, { status: 201 });
  } catch (error) {
    console.error("Study grades POST error:", error);

    return NextResponse.json(
      { error: "ثبت نمره با مشکل مواجه شد." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب کاربری شو." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const id = typeof body.id === "string" ? body.id.trim() : "";
    const subject =
      typeof body.subject === "string" ? body.subject.trim() : "";
    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const score = Number(body.score);
    const total = Number(body.total);

    const date =
      typeof body.date === "string" && body.date.trim()
        ? body.date.trim()
        : null;

    const note =
      typeof body.note === "string" ? body.note.trim() : "";

    if (!id || !subject || !title) {
      return NextResponse.json(
        { error: "اطلاعات نمره کامل نیست." },
        { status: 400 }
      );
    }

    if (
      subject.length > 150 ||
      title.length > 200 ||
      note.length > 5000
    ) {
      return NextResponse.json(
        { error: "طول یکی از فیلدها بیش از حد مجاز است." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(score) ||
      !Number.isFinite(total) ||
      score < 0 ||
      total <= 0 ||
      score > total
    ) {
      return NextResponse.json(
        { error: "نمره باید بین صفر و نمره کل باشد." },
        { status: 400 }
      );
    }

    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "فرمت تاریخ معتبر نیست." },
        { status: 400 }
      );
    }

    const grade = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `UPDATE public.study_grades
         SET subject = $3,
             title = $4,
             score = $5,
             total = $6,
             grade_date = $7,
             note = $8,
             updated_at = NOW()
         WHERE id = $1 AND user_id = $2
         RETURNING id, subject, title, score, total, grade_date, note`,
        [
          id,
          user.id,
          subject,
          title,
          score,
          total,
          date,
          note || null,
        ]
      );

      return result.rows[0] ? mapGrade(result.rows[0]) : null;
    });

    if (!grade) {
      return NextResponse.json(
        { error: "نمره پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ grade });
  } catch (error) {
    console.error("Study grades PATCH error:", error);

    return NextResponse.json(
      { error: "ویرایش نمره با مشکل مواجه شد." },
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
        { error: "شناسه نمره مشخص نشده است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `DELETE FROM public.study_grades
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount ?? 0;
    });

    if (deleted === 0) {
      return NextResponse.json(
        { error: "نمره پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Study grades DELETE error:", error);

    return NextResponse.json(
      { error: "حذف نمره با مشکل مواجه شد." },
      { status: 500 }
    );
  }
}
