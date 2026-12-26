
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب کاربری شو." },
        { status: 401 }
      );
    }

    const subjects = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT
           id,
           title,
           description,
           color,
           teacher,
           is_active,
           created_at
         FROM public.study_subjects
         WHERE user_id = $1 AND is_active = TRUE
         ORDER BY created_at ASC`,
        [user.id]
      );

      return result.rows.map((row) => ({
        id: String(row.id),
        name: row.title,
        description: row.description || "",
        color: row.color || "#B49A75",
        teacher: row.teacher || "",
        isActive: Boolean(row.is_active),
        createdAt: row.created_at,
      }));
    });

    return NextResponse.json({ subjects });
  } catch (error) {
    console.error("Study subjects GET error:", error);

    return NextResponse.json(
      { error: "دریافت درس‌ها با مشکل مواجه شد." },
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

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const color =
      typeof body.color === "string" && body.color.trim()
        ? body.color.trim()
        : "#B49A75";

    const teacher =
      typeof body.teacher === "string" ? body.teacher.trim() : "";

    if (!name || name.length > 150) {
      return NextResponse.json(
        { error: "نام درس الزامی است و نباید بیشتر از ۱۵۰ کاراکتر باشد." },
        { status: 400 }
      );
    }

    const subject = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `INSERT INTO public.study_subjects
           (user_id, title, description, color, teacher, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING
           id, title, description, color, teacher,
           is_active, created_at`,
        [user.id, name, description || null, color, teacher || null]
      );

      const row = result.rows[0];

      return {
        id: String(row.id),
        name: row.title,
        description: row.description || "",
        color: row.color || "#B49A75",
        teacher: row.teacher || "",
        isActive: Boolean(row.is_active),
        createdAt: row.created_at,
      };
    });

    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    console.error("Study subjects POST error:", error);

    return NextResponse.json(
      { error: "ثبت درس با مشکل مواجه شد." },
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
        { error: "شناسه درس مشخص نشده است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `UPDATE public.study_subjects
         SET is_active = FALSE, updated_at = NOW()
         WHERE id = $1 AND user_id = $2 AND is_active = TRUE
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount ?? 0;
    });

    if (deleted === 0) {
      return NextResponse.json(
        { error: "درس پیدا نشد یا قابل حذف نیست." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Study subjects DELETE error:", error);

    return NextResponse.json(
      { error: "حذف درس با مشکل مواجه شد." },
      { status: 500 }
    );
  }
}
