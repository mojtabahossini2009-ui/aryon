
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

const validDate = (value: unknown): value is string => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "ابتدا وارد حساب شو." },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const limit = Math.min(
      500,
      Math.max(1, Number(url.searchParams.get("limit")) || 200)
    );

    const transactions = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `SELECT
          t.id,
          t.type,
          t.amount::text AS amount,
          t.title,
          t.person,
          t.purpose,
          t.category,
          t.account_id,
          a.name AS account,
          t.destination_account_id,
          da.name AS destination_account,
          to_char(t.transaction_date, 'YYYY-MM-DD') AS date,
          t.note,
          t.created_at
         FROM public.aryon_finance_transactions t
         JOIN public.aryon_finance_accounts a
           ON a.id = t.account_id
          AND a.owner_user_id = t.owner_user_id
         LEFT JOIN public.aryon_finance_accounts da
           ON da.id = t.destination_account_id
          AND da.owner_user_id = t.owner_user_id
         WHERE t.owner_user_id = $1
         ORDER BY t.transaction_date DESC, t.created_at DESC
         LIMIT $2`,
        [user.id, limit]
      );

      return result.rows;
    });

    return NextResponse.json({ transactions });
  } catch (error) {
    console.error("Finance transactions GET", error);

    return NextResponse.json(
      { error: "دریافت تراکنش‌ها ناموفق بود." },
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

    let body: Record<string, unknown>;

    try {
      const parsed = await request.json();

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        return NextResponse.json(
          { error: "بدنه درخواست معتبر نیست." },
          { status: 400 }
        );
      }

      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "بدنه درخواست معتبر نیست." },
        { status: 400 }
      );
    }

    const type = body.type;

    const amount =
      typeof body.amount === "string" ||
      typeof body.amount === "number"
        ? Number(body.amount)
        : NaN;

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const accountId =
      typeof body.accountId === "string" ? body.accountId : "";

    const destinationAccountId =
      typeof body.destinationAccountId === "string" &&
      body.destinationAccountId
        ? body.destinationAccountId
        : null;

    const date = body.date;

    if (
      !["income", "expense", "transfer"].includes(
        typeof type === "string" ? type : ""
      ) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > 9_000_000_000_000_000 ||
      !title ||
      title.length > 160 ||
      !accountId ||
      !validDate(date)
    ) {
      return NextResponse.json(
        {
          error:
            "نوع، مبلغ، عنوان، حساب و تاریخ تراکنش را بررسی کن.",
        },
        { status: 400 }
      );
    }

    if (
      (type === "transfer" &&
        (!destinationAccountId ||
          destinationAccountId === accountId)) ||
      (type !== "transfer" && destinationAccountId)
    ) {
      return NextResponse.json(
        {
          error:
            "حساب مقصد برای انتقال باید متفاوت و برای سایر تراکنش‌ها خالی باشد.",
        },
        { status: 400 }
      );
    }

    const person =
      typeof body.person === "string"
        ? body.person.trim().slice(0, 120)
        : "";

    const purpose =
      typeof body.purpose === "string" ? body.purpose.trim() : "";

    const category =
      typeof body.category === "string" &&
      body.category.trim()
        ? body.category.trim().slice(0, 80)
        : "سایر";

    const note =
      typeof body.note === "string" ? body.note.trim() : "";

    const transaction = await withUserDb(
      user.id,
      async (client) => {
        const result = await client.query(
          `INSERT INTO public.aryon_finance_transactions
            (
              owner_user_id,
              type,
              amount,
              title,
              person,
              purpose,
              category,
              account_id,
              destination_account_id,
              transaction_date,
              note
            )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
           RETURNING
            id,
            type,
            amount::text AS amount,
            title,
            person,
            purpose,
            category,
            account_id,
            destination_account_id,
            to_char(transaction_date, 'YYYY-MM-DD') AS date,
            note`,
          [
            user.id,
            type,
            amount,
            title,
            person,
            purpose,
            category,
            accountId,
            destinationAccountId,
            date,
            note,
          ]
        );

        return result.rows[0];
      }
    );

    return NextResponse.json(
      { transaction },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23503"
    ) {
      return NextResponse.json(
        {
          error:
            "حساب انتخاب‌شده وجود ندارد یا متعلق به این کاربر نیست.",
        },
        { status: 400 }
      );
    }

    console.error("Finance transactions POST", error);

    return NextResponse.json(
      { error: "ثبت تراکنش ناموفق بود." },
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
        { error: "شناسه تراکنش لازم است." },
        { status: 400 }
      );
    }

    const deleted = await withUserDb(user.id, async (client) => {
      const result = await client.query(
        `DELETE FROM public.aryon_finance_transactions
         WHERE id = $1
           AND owner_user_id = $2
         RETURNING id`,
        [id, user.id]
      );

      return result.rowCount;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "تراکنش پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Finance transactions DELETE", error);

    return NextResponse.json(
      { error: "حذف تراکنش ناموفق بود." },
      { status: 500 }
    );
  }
}
