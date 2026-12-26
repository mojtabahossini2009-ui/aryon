
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

function mapNotification(row: any) {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    body: String(row.body || ""),
    type: String(row.notification_type || "general"),
    scheduledAt: row.scheduled_at
      ? new Date(row.scheduled_at).toISOString()
      : null,
    readAt: row.read_at
      ? new Date(row.read_at).toISOString()
      : null,
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : null,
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

    const notifications = await withUserDb(user.id, async client => {
      const result = await client.query(
        `SELECT
           id,
           title,
           body,
           notification_type,
           scheduled_at,
           read_at,
           created_at
         FROM public.notifications
         WHERE user_id = $1
           AND (scheduled_at IS NULL OR scheduled_at <= NOW())
         ORDER BY created_at DESC
         LIMIT 100`,
        [user.id]
      );

      return result.rows.map(mapNotification);
    });

    return NextResponse.json({ notifications });
  } catch (error) {
    console.error("Notifications GET error:", error);

    return NextResponse.json(
      { error: "دریافت اعلان‌ها ناموفق بود." },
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

    const content =
      typeof body.body === "string" ? body.body.trim() : "";

    const type =
      typeof body.type === "string" ? body.type.trim() : "general";

    const scheduledAt =
      body.scheduledAt === null || body.scheduledAt === undefined
        ? null
        : typeof body.scheduledAt === "string"
          ? body.scheduledAt
          : "";

    if (
      !title ||
      title.length > 200 ||
      content.length > 5000 ||
      type.length > 60 ||
      scheduledAt === ""
    ) {
      return NextResponse.json(
        { error: "اطلاعات اعلان معتبر نیست." },
        { status: 400 }
      );
    }

    if (
      scheduledAt !== null &&
      !Number.isFinite(Date.parse(scheduledAt))
    ) {
      return NextResponse.json(
        { error: "زمان‌بندی اعلان معتبر نیست." },
        { status: 400 }
      );
    }

    const notification = await withUserDb(user.id, async client => {
      const result = await client.query(
        `INSERT INTO public.notifications
           (user_id, title, body, notification_type, scheduled_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING
           id, title, body, notification_type,
           scheduled_at, read_at, created_at`,
        [user.id, title, content || null, type || "general", scheduledAt]
      );

      return mapNotification(result.rows[0]);
    });

    return NextResponse.json(
      { notification },
      { status: 201 }
    );
  } catch (error) {
    console.error("Notifications POST error:", error);

    return NextResponse.json(
      { error: "ثبت اعلان ناموفق بود." },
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

    const action =
      typeof body.action === "string" ? body.action : "read";

    if (!id || !["read", "unread"].includes(action)) {
      return NextResponse.json(
        { error: "اطلاعات درخواست معتبر نیست." },
        { status: 400 }
      );
    }

    const notification = await withUserDb(user.id, async client => {
      const result = await client.query(
        `UPDATE public.notifications
         SET read_at = CASE
           WHEN $3 = 'read' THEN NOW()
           ELSE NULL
         END
         WHERE id = $1 AND user_id = $2
         RETURNING
           id, title, body, notification_type,
           scheduled_at, read_at, created_at`,
        [id, user.id, action]
      );

      return result.rows[0]
        ? mapNotification(result.rows[0])
        : null;
    });

    if (!notification) {
      return NextResponse.json(
        { error: "اعلان پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ notification });
  } catch (error) {
    console.error("Notifications PATCH error:", error);

    return NextResponse.json(
      { error: "به‌روزرسانی اعلان ناموفق بود." },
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
        { error: "شناسه اعلان مشخص نشده است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async client => {
      const result = await client.query(
        `DELETE FROM public.notifications
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount ?? 0;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "اعلان پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Notifications DELETE error:", error);

    return NextResponse.json(
      { error: "حذف اعلان ناموفق بود." },
      { status: 500 }
    );
  }
}
