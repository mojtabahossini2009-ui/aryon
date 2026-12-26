import { NextResponse } from "next/server";
import { createSession, validateUsername, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!validateUsername(username) || password.length < 1 || password.length > 128) {
      return NextResponse.json({ error: "نام کاربری یا رمز عبور نادرست است." }, { status: 401 });
    }

    const result = await db.query<{
      id: string; password_hash: string | null; failed_login_attempts: number;
      locked_until: Date | null; is_active: boolean;
    }>(
      `SELECT id, password_hash, failed_login_attempts, locked_until, is_active
         FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username],
    );
    const user = result.rows[0];
    if (!user || !user.is_active || !user.password_hash) {
      return NextResponse.json({ error: "نام کاربری یا رمز عبور نادرست است." }, { status: 401 });
    }
    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      return NextResponse.json({ error: "ورود موقتاً محدود شده است. کمی بعد دوباره تلاش کنید." }, { status: 429 });
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      const attempts = Number(user.failed_login_attempts || 0) + 1;
      const lockMinutes = attempts >= 8 ? 15 : null;
      await db.query(
        `UPDATE users
            SET failed_login_attempts = CASE WHEN $2::boolean THEN 0 ELSE $3 END,
                locked_until = CASE WHEN $2::boolean THEN NOW() + INTERVAL '15 minutes' ELSE NULL END,
                updated_at = NOW()
          WHERE id = $1`,
        [user.id, Boolean(lockMinutes), attempts],
      );
      return NextResponse.json({ error: "نام کاربری یا رمز عبور نادرست است." }, { status: 401 });
    }

    await db.query("UPDATE users SET failed_login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = $1", [user.id]);
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Aryon login error", error);
    return NextResponse.json({ error: "ورود انجام نشد. اتصال سرور را بررسی کنید." }, { status: 500 });
  }
}
