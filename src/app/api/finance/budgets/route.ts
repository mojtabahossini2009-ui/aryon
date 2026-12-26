
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

async function getOrCreatePersonalSpace(
  client: any,
  userId: string,
): Promise<string> {
  const existing = await client.query(
    `SELECT s.id
     FROM public.spaces s
     JOIN public.space_members sm ON sm.space_id = s.id
     WHERE sm.user_id = $1
       AND sm.status = 'active'
       AND s.space_type = 'personal'
     ORDER BY (s.created_by = $1) DESC
     LIMIT 1`,
    [userId],
  );

  if (existing.rows[0]?.id) {
    return existing.rows[0].id;
  }

  const created = await client.query(
    `INSERT INTO public.spaces
       (id, name, space_type, created_by, created_at, updated_at)
     VALUES
       (gen_random_uuid(), 'فضای شخصی', 'personal', $1, NOW(), NOW())
     RETURNING id`,
    [userId],
  );

  const spaceId = created.rows[0].id;

  await client.query(
    `INSERT INTO public.space_members
       (id, space_id, user_id, member_role, status, joined_at, created_at)
     VALUES
       (gen_random_uuid(), $1, $2, 'owner', 'active', NOW(), NOW())`,
    [spaceId, userId],
  );

  return spaceId;
}

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const budgets = await withUserDb(user.id, async (client) => {
      const spaceId = await getOrCreatePersonalSpace(client, user.id);

      const result = await client.query(
        `SELECT
           b.id,
           b.title AS category,
           b.budget_amount AS "budgetAmount",
           TO_CHAR(b.period_start, 'YYYY-MM') AS month,
           COALESCE((
             SELECT SUM(t.amount)
             FROM public.aryon_finance_transactions t
             WHERE t.owner_user_id = b.owner_user_id
               AND t.type = 'expense'
               AND t.category = b.title
               AND t.transaction_date >= b.period_start
               AND t.transaction_date <= b.period_end
           ), 0) AS spent
         FROM public.budgets b
         WHERE b.owner_user_id = $1
           AND b.space_id = $2
         ORDER BY b.period_start DESC, b.created_at DESC`,
        [user.id, spaceId],
      );

      return result.rows.map((row: any) => ({
        id: String(row.id),
        category: String(row.category),
        limit: Number(row.budgetAmount),
        month: String(row.month),
        spent: Number(row.spent),
      }));
    });

    return NextResponse.json({ budgets });
  } catch (error) {
    console.error("Aryon budgets GET error:", error);
    return NextResponse.json({ error: "دریافت بودجه‌ها ناموفق بود." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const body = await request.json();
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const amount = Number(body.limit);
    const month = typeof body.month === "string" ? body.month : "";

    if (!category || category.length > 100) {
      return NextResponse.json({ error: "دسته‌بندی معتبر وارد کن." }, { status: 400 });
    }

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return NextResponse.json({ error: "مبلغ بودجه باید عدد صحیح و مثبت باشد." }, { status: 400 });
    }

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return NextResponse.json({ error: "ماه انتخاب‌شده معتبر نیست." }, { status: 400 });
    }

    const [year, monthNumber] = month.split("-").map(Number);
    const start = `${month}-01`;
    const end = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);

    const budget = await withUserDb(user.id, async (client) => {
      const spaceId = await getOrCreatePersonalSpace(client, user.id);

      const result = await client.query(
        `INSERT INTO public.budgets
           (id, space_id, owner_user_id, title, budget_amount,
            currency, period_start, period_end, created_at, updated_at)
         VALUES
           (gen_random_uuid(), $1, $2, $3, $4,
            'TOMAN', $5::date, $6::date, NOW(), NOW())
         RETURNING
           id, title AS category, budget_amount AS "budgetAmount",
           TO_CHAR(period_start, 'YYYY-MM') AS month`,
        [spaceId, user.id, category, amount, start, end],
      );

      const row = result.rows[0];

      return {
        id: String(row.id),
        category: String(row.category),
        limit: Number(row.budgetAmount),
        month: String(row.month),
        spent: 0,
      };
    });

    return NextResponse.json({ budget }, { status: 201 });
  } catch (error) {
    console.error("Aryon budgets POST error:", error);
    return NextResponse.json({ error: "ثبت بودجه ناموفق بود." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const id = new URL(request.url).searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "شناسه بودجه معتبر نیست." }, { status: 400 });
    }

    const result = await withUserDb(user.id, async (client) => {
      return client.query(
        `DELETE FROM public.budgets
         WHERE id = $1 AND owner_user_id = $2
         RETURNING id`,
        [id, user.id],
      );
    });

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "بودجه پیدا نشد." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Aryon budgets DELETE error:", error);
    return NextResponse.json({ error: "حذف بودجه ناموفق بود." }, { status: 500 });
  }
}
