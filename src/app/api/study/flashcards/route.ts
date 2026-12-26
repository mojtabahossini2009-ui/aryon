
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

function mapFlashcard(row: any) {
  return {
    id: String(row.id),
    subject: row.subject,
    front: row.front,
    back: row.back,
    box: Math.max(0, Number(row.box) - 1),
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

    const flashcards = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT id, subject, front, back, box
         FROM public.study_flashcards
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [user.id]
      );

      return result.rows.map(mapFlashcard);
    });

    return NextResponse.json({ flashcards });
  } catch (error) {
    console.error("Study flashcards GET error:", error);

    return NextResponse.json(
      { error: "دریافت فلش‌کارت‌ها با مشکل مواجه شد." },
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

    const front =
      typeof body.front === "string" ? body.front.trim() : "";

    const back =
      typeof body.back === "string" ? body.back.trim() : "";

    const uiBox = Number(body.box ?? 0);
    const box = uiBox + 1;

    if (!subject || !front || !back) {
      return NextResponse.json(
        { error: "درس، سؤال و پاسخ فلش‌کارت الزامی هستند." },
        { status: 400 }
      );
    }

    if (
      subject.length > 150 ||
      front.length > 10000 ||
      back.length > 10000
    ) {
      return NextResponse.json(
        { error: "طول یکی از فیلدها بیش از حد مجاز است." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(uiBox) || uiBox < 0 || uiBox > 5) {
      return NextResponse.json(
        { error: "سطح فلش‌کارت معتبر نیست." },
        { status: 400 }
      );
    }

    const flashcard = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `INSERT INTO public.study_flashcards
           (user_id, subject, front, back, box)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, subject, front, back, box`,
        [user.id, subject, front, back, box]
      );

      return mapFlashcard(result.rows[0]);
    });

    return NextResponse.json({ flashcard }, { status: 201 });
  } catch (error) {
    console.error("Study flashcards POST error:", error);

    return NextResponse.json(
      { error: "ثبت فلش‌کارت با مشکل مواجه شد." },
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
      typeof body.subject === "string" ? body.subject.trim() : null;
    const front =
      typeof body.front === "string" ? body.front.trim() : null;
    const back =
      typeof body.back === "string" ? body.back.trim() : null;
    const uiBox = body.box === undefined ? null : Number(body.box);
    const box = uiBox === null ? null : uiBox + 1;

    if (!id || (subject !== null && !subject) || (front !== null && !front) || (back !== null && !back)) {
      return NextResponse.json(
        { error: "اطلاعات فلش‌کارت معتبر نیست." },
        { status: 400 }
      );
    }

    if (
      (subject !== null && subject.length > 150) ||
      (front !== null && front.length > 10000) ||
      (back !== null && back.length > 10000)
    ) {
      return NextResponse.json(
        { error: "طول یکی از فیلدها بیش از حد مجاز است." },
        { status: 400 }
      );
    }

    if (uiBox !== null && (!Number.isInteger(uiBox) || uiBox < 0 || uiBox > 5)) {
      return NextResponse.json(
        { error: "سطح فلش‌کارت معتبر نیست." },
        { status: 400 }
      );
    }

    const flashcard = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `UPDATE public.study_flashcards
         SET subject = COALESCE($3, subject),
             front = COALESCE($4, front),
             back = COALESCE($5, back),
             box = COALESCE($6, box),
             updated_at = NOW()
         WHERE id = $1 AND user_id = $2
         RETURNING id, subject, front, back, box`,
        [id, user.id, subject, front, back, box]
      );

      return result.rows[0] ? mapFlashcard(result.rows[0]) : null;
    });

    if (!flashcard) {
      return NextResponse.json(
        { error: "فلش‌کارت پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ flashcard });
  } catch (error) {
    console.error("Study flashcards PATCH error:", error);

    return NextResponse.json(
      { error: "ویرایش فلش‌کارت با مشکل مواجه شد." },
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
        { error: "شناسه فلش‌کارت مشخص نشده است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `DELETE FROM public.study_flashcards
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount ?? 0;
    });

    if (deleted === 0) {
      return NextResponse.json(
        { error: "فلش‌کارت پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Study flashcards DELETE error:", error);

    return NextResponse.json(
      { error: "حذف فلش‌کارت با مشکل مواجه شد." },
      { status: 500 }
    );
  }
}
