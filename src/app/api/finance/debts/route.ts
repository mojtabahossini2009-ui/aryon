
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";
import type { PoolClient } from "pg";

export const runtime = "nodejs";

async function getOrCreatePersonalSpace(
  client: PoolClient,
  userId: string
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
    [userId]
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
    [userId]
  );

  const spaceId = created.rows[0].id;

  await client.query(
    `INSERT INTO public.space_members
       (id, space_id, user_id, member_role, status, joined_at, created_at)
     VALUES
       (gen_random_uuid(), $1, $2, 'owner', 'active', NOW(), NOW())`,
    [spaceId, userId]
  );

  return spaceId;
}

function mapDebt(row: any) {
  return {
    id: String(row.id),
    person: String(row.person || ""),
    amount: Number(row.amount),
    direction: row.direction === "i_owe" ? "owed" : "receivable",
    due: row.due ? String(row.due).slice(0, 10) : "",
    note: String(row.note || ""),
    paid: Number(row.paid || 0)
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

    const debts = await withUserDb(user.id, async client => {
      const spaceId = await getOrCreatePersonalSpace(client, user.id);

      const result = await client.query(
        `SELECT
           id,
           counterparty_name AS person,
           total_amount AS amount,
           debt_direction AS direction,
           due_date AS due,
           notes AS note,
           paid_amount AS paid
         FROM public.debts
         WHERE created_by = $1 AND space_id = $2
         ORDER BY created_at DESC`,
        [user.id, spaceId]
      );

      return result.rows.map(mapDebt);
    });

    return NextResponse.json({ debts });
  } catch (error) {
    console.error("Debts GET error:", error);
    return NextResponse.json(
      { error: "دریافت بدهی‌ها ناموفق بود." },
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

    const person =
      typeof body.person === "string" ? body.person.trim() : "";

    const amount = Number(body.amount);
    const direction = body.direction;
    const due = body.due || null;
    const note =
      typeof body.note === "string" ? body.note.trim() : "";

    if (!person || person.length > 150) {
      return NextResponse.json(
        { error: "نام شخص معتبر نیست." },
        { status: 400 }
      );
    }

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "مبلغ باید عدد صحیح و مثبت باشد." },
        { status: 400 }
      );
    }

    if (direction !== "owed" && direction !== "receivable") {
      return NextResponse.json(
        { error: "نوع بدهی یا طلب معتبر نیست." },
        { status: 400 }
      );
    }

    if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) {
      return NextResponse.json(
        { error: "تاریخ سررسید معتبر نیست." },
        { status: 400 }
      );
    }

    const debt = await withUserDb(user.id, async client => {
      const spaceId = await getOrCreatePersonalSpace(client, user.id);

      const title =
        direction === "owed"
          ? `بدهی به ${person}`
          : `طلب از ${person}`;

      const result = await client.query(
        `INSERT INTO public.debts
           (id, space_id, created_by, counterparty_name,
            debt_direction, title, total_amount, paid_amount,
            currency, due_date, status, notes, created_at, updated_at)
         VALUES
           (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 0,
            'TOMAN', $7::date, 'open', $8, NOW(), NOW())
         RETURNING
           id,
           counterparty_name AS person,
           total_amount AS amount,
           debt_direction AS direction,
           due_date AS due,
           notes AS note,
           paid_amount AS paid`,
        [
          spaceId,
          user.id,
          person,
          direction === "owed" ? "i_owe" : "owed_to_me",
          title,
          amount,
          due,
          note
        ]
      );

      return mapDebt(result.rows[0]);
    });

    return NextResponse.json({ debt }, { status: 201 });
  } catch (error) {
    console.error("Debts POST error:", error);
    return NextResponse.json(
      { error: "ثبت بدهی یا طلب ناموفق بود." },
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
    const id = typeof body.id === "string" ? body.id : "";
    const payment = Number(body.amount);

    if (!id || !Number.isSafeInteger(payment) || payment <= 0) {
      return NextResponse.json(
        { error: "اطلاعات تسویه معتبر نیست." },
        { status: 400 }
      );
    }

    const debt = await withUserDb(user.id, async client => {
      const result = await client.query(
        `UPDATE public.debts
         SET
           paid_amount = paid_amount + $3,
           status = CASE
              WHEN paid_amount + $3 >= total_amount THEN 'paid'
              WHEN paid_amount + $3 > 0 THEN 'partially_paid'
              ELSE 'open'
            END,
           updated_at = NOW()
         WHERE id = $1
           AND created_by = $2
           AND paid_amount + $3 <= total_amount
         RETURNING
           id,
           counterparty_name AS person,
           total_amount AS amount,
           debt_direction AS direction,
           due_date AS due,
           notes AS note,
           paid_amount AS paid`,
        [id, user.id, payment]
      );

      if (!result.rows[0]) {
        return null;
      }

      return mapDebt(result.rows[0]);
    });

    if (!debt) {
      return NextResponse.json(
        { error: "مورد پیدا نشد یا مبلغ تسویه از مانده بیشتر است." },
        { status: 400 }
      );
    }

    return NextResponse.json({ debt });
  } catch (error) {
    console.error("Debts PATCH error:", error);
    return NextResponse.json(
      { error: "ثبت تسویه ناموفق بود." },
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
        { error: "شناسه بدهی معتبر نیست." },
        { status: 400 }
      );
    }

    const result = await withUserDb(user.id, async client => {
      return client.query(
        `DELETE FROM public.debts
         WHERE id = $1 AND created_by = $2
         RETURNING id`,
        [id, user.id]
      );
    });

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "مورد موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Debts DELETE error:", error);
    return NextResponse.json(
      { error: "حذف بدهی ناموفق بود." },
      { status: 500 }
    );
  }
}
