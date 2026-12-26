
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب کاربری شو." },
        { status: 401 }
      );
    }

    const plans = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT
          id,
          exam_id,
          title,
          plan_start,
          plan_end,
          generated_by_ai,
          status,
          created_at,
          updated_at
        FROM public.study_plans
        WHERE user_id = $1
        ORDER BY created_at DESC`,
        [user.id]
      );

      return result.rows;
    });

    return NextResponse.json({ plans });
  } catch (error) {
    console.error("GET study plans error:", error);

    return NextResponse.json(
      { error: "دریافت برنامه‌های درسی ناموفق بود." },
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

    const planStart = body.planStart;
    const planEnd = body.planEnd;
    const examId = body.examId || null;
    const items = Array.isArray(body.items) ? body.items : [];

    if (!title || !planStart || !planEnd) {
      return NextResponse.json(
        { error: "عنوان و تاریخ شروع و پایان برنامه الزامی هستند." },
        { status: 400 }
      );
    }

    const startDate = new Date(`${planStart}T00:00:00`);
    const endDate = new Date(`${planEnd}T00:00:00`);

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate < startDate
    ) {
      return NextResponse.json(
        { error: "بازه زمانی برنامه معتبر نیست." },
        { status: 400 }
      );
    }

    if (items.length > 200) {
      return NextResponse.json(
        { error: "تعداد جلسات برنامه بیش از حد مجاز است." },
        { status: 400 }
      );
    }

    for (const item of items) {
      if (
        !item ||
        typeof item.title !== "string" ||
        !item.title.trim() ||
        !item.scheduledStart ||
        !item.scheduledEnd
      ) {
        return NextResponse.json(
          { error: "اطلاعات یکی از جلسات مطالعه ناقص است." },
          { status: 400 }
        );
      }

      const sessionStart = new Date(item.scheduledStart);
      const sessionEnd = new Date(item.scheduledEnd);

      if (
        Number.isNaN(sessionStart.getTime()) ||
        Number.isNaN(sessionEnd.getTime()) ||
        sessionEnd <= sessionStart
      ) {
        return NextResponse.json(
          { error: "زمان یکی از جلسات مطالعه معتبر نیست." },
          { status: 400 }
        );
      }
    }

    const result = await withUserDb(user.id, async (client) => {
      if (examId) {
        const exam = await client.query(
          `SELECT id
           FROM public.exams
           WHERE id = $1 AND user_id = $2`,
          [examId, user.id]
        );

        if (exam.rowCount === 0) {
          throw new Error("EXAM_NOT_FOUND");
        }
      }

      const planResult = await client.query(
        `INSERT INTO public.study_plans (
          user_id,
          exam_id,
          title,
          plan_start,
          plan_end,
          generated_by_ai,
          status
        )
        VALUES ($1, $2, $3, $4, $5, FALSE, 'active')
        RETURNING
          id,
          exam_id,
          title,
          plan_start,
          plan_end,
          generated_by_ai,
          status,
          created_at,
          updated_at`,
        [user.id, examId, title, planStart, planEnd]
      );

      const plan = planResult.rows[0];
      const sessions = [];

      for (const item of items) {
        const subjectId = item.subjectId || null;

        if (subjectId) {
          const subject = await client.query(
            `SELECT id
             FROM public.study_subjects
             WHERE id = $1 AND user_id = $2`,
            [subjectId, user.id]
          );

          if (subject.rowCount === 0) {
            throw new Error("SUBJECT_NOT_FOUND");
          }
        }

        const sessionResult = await client.query(
          `INSERT INTO public.study_sessions (
            user_id,
            plan_id,
            subject_id,
            title,
            scheduled_start,
            scheduled_end,
            notes,
            status
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'planned')
          RETURNING
            id,
            plan_id,
            subject_id,
            title,
            scheduled_start,
            scheduled_end,
            actual_minutes,
            notes,
            status,
            created_at,
            updated_at`,
          [
            user.id,
            plan.id,
            subjectId,
            item.title.trim(),
            item.scheduledStart,
            item.scheduledEnd,
            typeof item.notes === "string" ? item.notes.trim() : null,
          ]
        );

        sessions.push(sessionResult.rows[0]);
      }

      return { plan, sessions };
    });

    return NextResponse.json(
      { success: true, ...result },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "EXAM_NOT_FOUND") {
        return NextResponse.json(
          { error: "امتحان انتخاب‌شده پیدا نشد." },
          { status: 404 }
        );
      }

      if (error.message === "SUBJECT_NOT_FOUND") {
        return NextResponse.json(
          { error: "یکی از درس‌های انتخاب‌شده پیدا نشد." },
          { status: 404 }
        );
      }
    }

    console.error("POST study plans error:", error);

    return NextResponse.json(
      { error: "ذخیره برنامه درسی ناموفق بود." },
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

    const { id } = await request.json();

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { error: "شناسه برنامه معتبر نیست." },
        { status: 400 }
      );
    }

    const result = await withUserDb(user.id, async (client) => {
      return client.query(
        `DELETE FROM public.study_plans
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, user.id]
      );
    });

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "برنامه پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE study plans error:", error);

    return NextResponse.json(
      { error: "حذف برنامه درسی ناموفق بود." },
      { status: 500 }
    );
  }
}
