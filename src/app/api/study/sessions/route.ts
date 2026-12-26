
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const allowedStatuses = [
  "planned",
  "in_progress",
  "completed",
  "cancelled",
];

function validDateTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    !Number.isNaN(Date.parse(value))
  );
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

    const sessions = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT
          ss.id,
          ss.plan_id,
          ss.subject_id,
          ss.title,
          ss.scheduled_start,
          ss.scheduled_end,
          ss.actual_minutes,
          ss.status,
          ss.notes,
          ss.created_at,
          ss.updated_at,
          s.title AS subject_title
        FROM public.study_sessions ss
        LEFT JOIN public.study_subjects s
          ON s.id = ss.subject_id
          AND s.user_id = ss.user_id
        WHERE ss.user_id = $1
        ORDER BY ss.scheduled_start ASC NULLS LAST, ss.created_at DESC`,
        [user.id]
      );

      return result.rows;
    });

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("Study sessions GET error:", error);

    return NextResponse.json(
      { error: "دریافت جلسات مطالعه ناموفق بود." },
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

    const planId =
      typeof body.planId === "string" && body.planId.trim()
        ? body.planId.trim()
        : null;

    const subjectId =
      typeof body.subjectId === "string" && body.subjectId.trim()
        ? body.subjectId.trim()
        : null;

    const scheduledStart = body.scheduledStart ?? null;
    const scheduledEnd = body.scheduledEnd ?? null;

    const notes =
      typeof body.notes === "string"
        ? body.notes.trim() || null
        : null;

    if (!title || title.length > 200) {
      return NextResponse.json(
        { error: "عنوان جلسه معتبر نیست." },
        { status: 400 }
      );
    }

    if (
      (scheduledStart !== null && !validDateTime(scheduledStart)) ||
      (scheduledEnd !== null && !validDateTime(scheduledEnd))
    ) {
      return NextResponse.json(
        { error: "زمان جلسه معتبر نیست." },
        { status: 400 }
      );
    }

    if (
      scheduledStart &&
      scheduledEnd &&
      Date.parse(scheduledEnd) <= Date.parse(scheduledStart)
    ) {
      return NextResponse.json(
        { error: "زمان پایان باید بعد از زمان شروع باشد." },
        { status: 400 }
      );
    }

    const session = await withUserDb(user.id, async (client) => {
      if (planId) {
        const plan = await client.query(
          `SELECT id
           FROM public.study_plans
           WHERE id = $1 AND user_id = $2`,
          [planId, user.id]
        );

        if (plan.rowCount === 0) {
          throw new Error("PLAN_NOT_FOUND");
        }
      }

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

      const result = await client.query(
        `INSERT INTO public.study_sessions (
          user_id,
          plan_id,
          subject_id,
          title,
          scheduled_start,
          scheduled_end,
          status,
          notes
        )
        VALUES ($1, $2, $3, $4, $5, $6, 'planned', $7)
        RETURNING
          id, plan_id, subject_id, title,
          scheduled_start, scheduled_end,
          actual_minutes, status, notes,
          created_at, updated_at`,
        [
          user.id,
          planId,
          subjectId,
          title,
          scheduledStart,
          scheduledEnd,
          notes,
        ]
      );

      return result.rows[0];
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "PLAN_NOT_FOUND") {
        return NextResponse.json(
          { error: "برنامه مطالعاتی انتخاب‌شده پیدا نشد." },
          { status: 404 }
        );
      }

      if (error.message === "SUBJECT_NOT_FOUND") {
        return NextResponse.json(
          { error: "درس انتخاب‌شده پیدا نشد." },
          { status: 404 }
        );
      }
    }

    console.error("Study sessions POST error:", error);

    return NextResponse.json(
      { error: "ثبت جلسه مطالعه ناموفق بود." },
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

    if (!id) {
      return NextResponse.json(
        { error: "شناسه جلسه معتبر نیست." },
        { status: 400 }
      );
    }

    const title =
      typeof body.title === "string" ? body.title.trim() : null;

    const notes =
      typeof body.notes === "string" ? body.notes.trim() : null;

    const status =
      typeof body.status === "string" ? body.status.trim() : null;

    const actualMinutes =
      body.actualMinutes === undefined
        ? null
        : Number(body.actualMinutes);

    if (title !== null && (!title || title.length > 200)) {
      return NextResponse.json(
        { error: "عنوان جلسه معتبر نیست." },
        { status: 400 }
      );
    }

    if (
      status !== null &&
      !allowedStatuses.includes(status)
    ) {
      return NextResponse.json(
        { error: "وضعیت جلسه معتبر نیست." },
        { status: 400 }
      );
    }

    if (
      actualMinutes !== null &&
      (!Number.isInteger(actualMinutes) || actualMinutes < 0)
    ) {
      return NextResponse.json(
        { error: "مدت مطالعه معتبر نیست." },
        { status: 400 }
      );
    }

    const hasStart = Object.prototype.hasOwnProperty.call(
      body,
      "scheduledStart"
    );

    const hasEnd = Object.prototype.hasOwnProperty.call(
      body,
      "scheduledEnd"
    );

    const scheduledStart = hasStart ? body.scheduledStart : undefined;
    const scheduledEnd = hasEnd ? body.scheduledEnd : undefined;

    if (
      (hasStart && scheduledStart !== null && !validDateTime(scheduledStart)) ||
      (hasEnd && scheduledEnd !== null && !validDateTime(scheduledEnd))
    ) {
      return NextResponse.json(
        { error: "زمان جلسه معتبر نیست." },
        { status: 400 }
      );
    }

    const session = await withUserDb(user.id, async (client) => {
      const current = await client.query(
        `SELECT scheduled_start, scheduled_end
         FROM public.study_sessions
         WHERE id = $1 AND user_id = $2`,
        [id, user.id]
      );

      if (current.rowCount === 0) return null;

      const nextStart = hasStart
        ? scheduledStart
        : current.rows[0].scheduled_start;

      const nextEnd = hasEnd
        ? scheduledEnd
        : current.rows[0].scheduled_end;

      if (
        nextStart &&
        nextEnd &&
        Date.parse(nextEnd) <= Date.parse(nextStart)
      ) {
        throw new Error("INVALID_SESSION_RANGE");
      }

      const result = await client.query(
        `UPDATE public.study_sessions
         SET
           title = COALESCE($3, title),
           notes = CASE WHEN $4 THEN $5 ELSE notes END,
           status = COALESCE($6, status),
           actual_minutes = COALESCE($7, actual_minutes),
           scheduled_start = CASE WHEN $8 THEN $9 ELSE scheduled_start END,
           scheduled_end = CASE WHEN $10 THEN $11 ELSE scheduled_end END,
           updated_at = NOW()
         WHERE id = $1 AND user_id = $2
         RETURNING
           id, plan_id, subject_id, title,
           scheduled_start, scheduled_end,
           actual_minutes, status, notes,
           created_at, updated_at`,
        [
          id,
          user.id,
          title,
          Object.prototype.hasOwnProperty.call(body, "notes"),
          notes,
          status,
          actualMinutes,
          hasStart,
          scheduledStart,
          hasEnd,
          scheduledEnd,
        ]
      );

      return result.rows[0];
    });

    if (!session) {
      return NextResponse.json(
        { error: "جلسه مطالعه پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ session });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "INVALID_SESSION_RANGE"
    ) {
      return NextResponse.json(
        { error: "زمان پایان باید بعد از زمان شروع باشد." },
        { status: 400 }
      );
    }

    console.error("Study sessions PATCH error:", error);

    return NextResponse.json(
      { error: "به‌روزرسانی جلسه مطالعه ناموفق بود." },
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
        { error: "شناسه جلسه مشخص نشده است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `DELETE FROM public.study_sessions
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount ?? 0;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "جلسه مطالعه پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Study sessions DELETE error:", error);

    return NextResponse.json(
      { error: "حذف جلسه مطالعه ناموفق بود." },
      { status: 500 }
    );
  }
}
