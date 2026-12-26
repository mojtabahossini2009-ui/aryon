
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

function mapReminder(row: any) {
  return {
    id: String(row.id),
    taskId: row.task_id ? String(row.task_id) : null,
    title: String(row.title || ""),
    remindAt: new Date(row.remind_at).toISOString(),
    isCompleted: Boolean(row.is_completed),
    notificationCreatedAt: row.notification_created_at
      ? new Date(row.notification_created_at).toISOString()
      : null,
    createdAt: new Date(row.created_at).toISOString(),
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

    const reminders = await withUserDb(user.id, async client => {
      const result = await client.query(
        `SELECT
           id, task_id, title, remind_at,
           is_completed, notification_created_at, created_at
         FROM public.reminders
         WHERE user_id = $1
         ORDER BY remind_at ASC
         LIMIT 500`,
        [user.id]
      );

      return result.rows.map(mapReminder);
    });

    return NextResponse.json({ reminders });
  } catch (error) {
    console.error("Reminders GET error:", error);

    return NextResponse.json(
      { error: "دریافت یادآوری‌ها ناموفق بود." },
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

    const remindAt =
      typeof body.remindAt === "string" ? body.remindAt : "";

    const taskId =
      typeof body.taskId === "string" && body.taskId.trim()
        ? body.taskId.trim()
        : null;

    if (
      !title ||
      title.length > 200 ||
      !remindAt ||
      !Number.isFinite(Date.parse(remindAt))
    ) {
      return NextResponse.json(
        { error: "عنوان و زمان یادآوری معتبر وارد کن." },
        { status: 400 }
      );
    }

    const reminder = await withUserDb(user.id, async client => {
      if (taskId) {
        const taskAccess = await client.query(
          `SELECT t.id
           FROM public.tasks t
           INNER JOIN public.space_members sm
             ON sm.space_id = t.space_id
            AND sm.user_id = $2
            AND sm.status = 'active'
           WHERE t.id = $1
             AND (
               t.created_by = $2
               OR t.assigned_to = $2
             )
           LIMIT 1`,
          [taskId, user.id]
        );

        if (!taskAccess.rowCount) {
          return null;
        }
      }

      const result = await client.query(
        `INSERT INTO public.reminders
           (user_id, task_id, title, remind_at)
         VALUES ($1, $2, $3, $4)
         RETURNING
           id, task_id, title, remind_at,
           is_completed, notification_created_at, created_at`,
        [user.id, taskId, title, remindAt]
      );

      return mapReminder(result.rows[0]);
    });

    if (!reminder) {
      return NextResponse.json(
        { error: "تکلیف پیدا نشد یا اجازه دسترسی به آن را نداری." },
        { status: 403 }
      );
    }

    return NextResponse.json({ reminder }, { status: 201 });
  } catch (error) {
    console.error("Reminders POST error:", error);

    return NextResponse.json(
      { error: "ثبت یادآوری ناموفق بود." },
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

    const id =
      typeof body.id === "string" ? body.id.trim() : "";

    if (!id) {
      return NextResponse.json(
        { error: "شناسه یادآوری مشخص نشده است." },
        { status: 400 }
      );
    }

    const hasTitle =
      Object.prototype.hasOwnProperty.call(body, "title");

    const hasRemindAt =
      Object.prototype.hasOwnProperty.call(body, "remindAt");

    const hasCompleted =
      Object.prototype.hasOwnProperty.call(body, "isCompleted");

    if (!hasTitle && !hasRemindAt && !hasCompleted) {
      return NextResponse.json(
        { error: "موردی برای ویرایش ارسال نشده است." },
        { status: 400 }
      );
    }

    const title =
      hasTitle && typeof body.title === "string"
        ? body.title.trim()
        : undefined;

    const remindAt =
      hasRemindAt && typeof body.remindAt === "string"
        ? body.remindAt
        : undefined;

    const isCompleted =
      hasCompleted && typeof body.isCompleted === "boolean"
        ? body.isCompleted
        : undefined;

    if (
      (hasTitle && (!title || title.length > 200)) ||
      (hasRemindAt &&
        (!remindAt || !Number.isFinite(Date.parse(remindAt)))) ||
      (hasCompleted && typeof isCompleted !== "boolean")
    ) {
      return NextResponse.json(
        { error: "اطلاعات ویرایش معتبر نیست." },
        { status: 400 }
      );
    }

    const reminder = await withUserDb(user.id, async client => {
      const resetNotification =
        hasRemindAt || isCompleted === false;

      const result = await client.query(
        `UPDATE public.reminders
         SET
           title = CASE
             WHEN $3::boolean THEN $4
             ELSE title
           END,

           remind_at = CASE
             WHEN $5::boolean THEN $6::timestamptz
             ELSE remind_at
           END,

           is_completed = CASE
             WHEN $7::boolean THEN $8::boolean
             ELSE is_completed
           END,

           notification_created_at = CASE
             WHEN $9::boolean THEN NULL
             ELSE notification_created_at
           END

         WHERE id = $1
           AND user_id = $2

         RETURNING
           id, task_id, title, remind_at,
           is_completed, notification_created_at, created_at`,
        [
          id,
          user.id,
          hasTitle,
          title ?? null,
          hasRemindAt,
          remindAt ?? null,
          hasCompleted,
          isCompleted ?? null,
          resetNotification,
        ]
      );

      return result.rows[0]
        ? mapReminder(result.rows[0])
        : null;
    });

    if (!reminder) {
      return NextResponse.json(
        { error: "یادآوری پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ reminder });
  } catch (error) {
    console.error("Reminders PATCH error:", error);

    return NextResponse.json(
      { error: "ویرایش یادآوری ناموفق بود." },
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

    const id = new URL(request.url).searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "شناسه یادآوری مشخص نشده است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async client => {
      const result = await client.query(
        `DELETE FROM public.reminders
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount ?? 0;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "یادآوری پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Reminders DELETE error:", error);

    return NextResponse.json(
      { error: "حذف یادآوری ناموفق بود." },
      { status: 500 }
    );
  }
}
