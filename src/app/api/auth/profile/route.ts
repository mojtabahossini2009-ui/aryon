import { NextResponse } from "next/server";
import { getCurrentUser, hashPassword, validatePassword, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
export const runtime = "nodejs";
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "ابتدا وارد حساب شو." }, { status: 401 });
    const body = await request.json();
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    if (!displayName || displayName.length > 60) return NextResponse.json({ error: "نام نمایشی باید بین ۱ تا ۶۰ کاراکتر باشد." }, { status: 400 });
    if (body.newPassword !== undefined) {
      const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
      if (!validatePassword(body.newPassword)) return NextResponse.json({ error: "رمز جدید باید حداقل ۱۰ کاراکتر باشد." }, { status: 400 });
      const found = await db.query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1 AND is_active = TRUE", [user.id]);
      if (!found.rows[0] || !(await verifyPassword(currentPassword, found.rows[0].password_hash))) return NextResponse.json({ error: "رمز عبور فعلی صحیح نیست." }, { status: 403 });
      await db.query("UPDATE users SET display_name = $2, password_hash = $3, updated_at = NOW() WHERE id = $1", [user.id, displayName, await hashPassword(body.newPassword)]);
    } else await db.query("UPDATE users SET display_name = $2, updated_at = NOW() WHERE id = $1", [user.id, displayName]);
    return NextResponse.json({ ok: true, user: { ...user, displayName } });
  } catch (error) { console.error("Aryon profile update error", error); return NextResponse.json({ error: "ذخیره تغییرات انجام نشد." }, { status: 500 }); }
}
