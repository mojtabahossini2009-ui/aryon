
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب شو." },
        { status: 401 }
      );
    }

    const accounts = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT
          a.id,
          a.name,
          a.kind,
          a.opening_balance::text AS opening_balance,
          (
            a.opening_balance + COALESCE(SUM(
              CASE
                WHEN t.type = 'income' AND t.account_id = a.id THEN t.amount
                WHEN t.type = 'expense' AND t.account_id = a.id THEN -t.amount
                WHEN t.type = 'transfer' AND t.account_id = a.id THEN -t.amount
                WHEN t.type = 'transfer' AND t.destination_account_id = a.id THEN t.amount
                ELSE 0
              END
            ), 0)
          )::text AS current_balance
         FROM public.aryon_finance_accounts a
         LEFT JOIN public.aryon_finance_transactions t
           ON t.owner_user_id = a.owner_user_id
          AND (t.account_id = a.id OR t.destination_account_id = a.id)
         WHERE a.owner_user_id = $1
         GROUP BY a.id
         ORDER BY a.created_at ASC`,
        [user.id]
      );

      return result.rows;
    });

    return NextResponse.json({ accounts });
  } catch (error) {
    console.error("Finance accounts GET", error);

    return NextResponse.json(
      { error: "دریافت حساب‌ها ناموفق بود." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب شو." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const kind =
      typeof body.kind === "string" ? body.kind.trim() : "شخصی";

    const openingBalance =
      typeof body.openingBalance === "string" ||
      typeof body.openingBalance === "number"
        ? Number(body.openingBalance)
        : 0;

    if (
      !name ||
      name.length > 80 ||
      !Number.isSafeInteger(openingBalance) ||
      openingBalance < 0 ||
      !kind ||
      kind.length > 30
    ) {
      return NextResponse.json(
        { error: "نام، نوع و موجودی اولیه حساب معتبر نیست." },
        { status: 400 }
      );
    }

    const account = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `INSERT INTO public.aryon_finance_accounts
          (owner_user_id, name, kind, opening_balance)
         VALUES ($1, $2, $3, $4)
         RETURNING
          id,
          name,
          kind,
          opening_balance::text AS opening_balance`,
        [user.id, name, kind, openingBalance]
      );

      return result.rows[0];
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        { error: "حسابی با این نام از قبل داری." },
        { status: 409 }
      );
    }

    console.error("Finance accounts POST", error);

    return NextResponse.json(
      { error: "ساخت حساب ناموفق بود." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب شو." },
        { status: 401 }
      );
    }

    const id = new URL(request.url).searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "شناسه حساب لازم است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `DELETE FROM public.aryon_finance_accounts a
         WHERE a.id = $1
           AND a.owner_user_id = $2
           AND NOT EXISTS (
             SELECT 1
             FROM public.aryon_finance_transactions t
             WHERE t.owner_user_id = $2
               AND (
                 t.account_id = a.id
                 OR t.destination_account_id = a.id
               )
           )
         RETURNING a.id`,
        [id, user.id]
      );

      return result.rowCount;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "حساب پیدا نشد یا هنوز تراکنش مرتبط دارد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Finance accounts DELETE", error);

    return NextResponse.json(
      { error: "حذف حساب ناموفق بود." },
      { status: 500 }
    );
  }
}
