import { NextResponse } from "next/server";
import { destroyCurrentSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    await destroyCurrentSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Aryon logout error", error);
    return NextResponse.json({ error: "خروج انجام نشد." }, { status: 500 });
  }
}
