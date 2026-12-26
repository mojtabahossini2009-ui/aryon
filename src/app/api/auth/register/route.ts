
import { NextResponse } from "next/server";
import {
  createSession,
  hashPassword,
  validatePassword,
  validateUsername,
} from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const client = await db.connect();
  let transactionStarted = false;

  try {
    const body = await request.json();

    const username =
      typeof body.username === "string" ? body.username.trim() : "";

    const displayName =
      typeof body.displayName === "string"
        ? body.displayName.trim().slice(0, 60)
        : "";

    const password = body.password;

    const registrationKey =
      typeof body.registrationKey === "string"
        ? body.registrationKey
        : "";

    if (!process.env.ARYON_REGISTRATION_KEY) {
      return NextResponse.json(
        { error: "ثبت‌نام هنوز توسط مدیر فعال نشده است." },
        { status: 503 }
      );
    }

    if (
      !registrationKey ||
      registrationKey !== process.env.ARYON_REGISTRATION_KEY
    ) {
      return NextResponse.json(
        { error: "کد دعوت معتبر نیست." },
        { status: 403 }
      );
    }

    if (!validateUsername(username)) {
      return NextResponse.json(
        {
          error:
            "نام کاربری باید ۳ تا ۳۲ کاراکتر و شامل حروف انگلیسی، عدد یا _ باشد.",
        },
        { status: 400 }
      );
    }

    if (!validatePassword(password)) {
      return NextResponse.json(
        {
          error: "رمز عبور باید حداقل ۱۰ و حداکثر ۱۲۸ کاراکتر باشد.",
        },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const finalDisplayName = displayName || username;

    await client.query("BEGIN");
    transactionStarted = true;

    // 1. Create user
    const insertedUser = await client.query<{ id: string }>(
      `INSERT INTO public.users (
        id,
        username,
        password_hash,
        display_name,
        email,
        is_active,
        failed_login_attempts,
        created_at,
        updated_at
      )
      VALUES (
        gen_random_uuid(),
        $1,
        $2,
        $3,
        NULL,
        TRUE,
        0,
        NOW(),
        NOW()
      )
      RETURNING id`,
      [username, passwordHash, finalDisplayName]
    );

    const userId = insertedUser.rows[0].id;

    // 2. Create personal space
    const insertedSpace = await client.query<{ id: string }>(
      `INSERT INTO public.spaces (
        id,
        name,
        space_type,
        created_by,
        created_at,
        updated_at
      )
      VALUES (
        gen_random_uuid(),
        $1,
        'personal',
        $2,
        NOW(),
        NOW()
      )
      RETURNING id`,
      [`فضای شخصی ${finalDisplayName}`, userId]
    );

    const spaceId = insertedSpace.rows[0].id;

    // 3. Add user as the owner of their personal space
    await client.query(
      `INSERT INTO public.space_members (
        id,
        space_id,
        user_id,
        member_role,
        status,
        joined_at,
        created_at
      )
      VALUES (
        gen_random_uuid(),
        $1,
        $2,
        'owner',
        'active',
        NOW(),
        NOW()
      )`,
      [spaceId, userId]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    // Create login session after the database transaction commits
    await createSession(userId);

    return NextResponse.json(
      {
        ok: true,
        userId,
        spaceId,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Preserve the original error.
      }
    }

    const pgError = error as { code?: string };

    if (pgError.code === "23505") {
      return NextResponse.json(
        { error: "این نام کاربری قبلاً انتخاب شده است." },
        { status: 409 }
      );
    }

    console.error("Aryon registration error:", error);

    return NextResponse.json(
      {
        error:
          "ثبت‌نام انجام نشد. تنظیمات سرور و دیتابیس را بررسی کنید.",
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
