import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withUserDb } from "@/lib/db";

export const runtime = "nodejs";

type LegacySubject = { id?: string; name?: string; color?: string; teacher?: string; description?: string };
type LegacyExam = { subject?: string; title?: string; date?: string; chapters?: string; difficulty?: string; hours?: number };
type LegacyTask = { title?: string; subject?: string; due?: string; done?: boolean; kind?: string };
type LegacyFlashcard = { subject?: string; front?: string; back?: string; box?: number };
type LegacyGrade = { subject?: string; title?: string; score?: number; total?: number; date?: string; note?: string };
type LegacyNote = { title?: string; body?: string; tag?: string };

function validDate(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    }

    const body = await request.json();
    const subjects: LegacySubject[] = Array.isArray(body.subjects) ? body.subjects : [];
    const exams: LegacyExam[] = Array.isArray(body.exams) ? body.exams : [];
    const tasks: LegacyTask[] = Array.isArray(body.tasks) ? body.tasks : [];
    const flashcards: LegacyFlashcard[] = Array.isArray(body.flashcards) ? body.flashcards : [];
    const grades: LegacyGrade[] = Array.isArray(body.grades) ? body.grades : [];
    const notes: LegacyNote[] = Array.isArray(body.notes) ? body.notes : [];
    const planItems: string[] = Array.isArray(body.plan)
      ? body.plan.filter((item: unknown): item is string => typeof item === "string").slice(0, 100)
      : [];
    const availableHours = Number(body.availableHours ?? 3);

    const result = await withUserDb(user.id, async (client) => {
      const ledger = await client.query(
        `INSERT INTO public.study_migrations (user_id, migration_key)
         VALUES ($1, 'localstorage-v1')
         ON CONFLICT (user_id, migration_key) DO NOTHING
         RETURNING user_id`,
        [user.id]
      );

      if (ledger.rowCount === 0) {
        return { alreadyMigrated: true, imported: 0 };
      }

      const subjectNames = new Map<string, string>();

      for (const item of subjects.slice(0, 100)) {
        const name = typeof item.name === "string" ? item.name.trim().slice(0, 150) : "";
        if (!name) continue;

        const inserted = await client.query(
          `INSERT INTO public.study_subjects
             (user_id, title, description, color, teacher, is_active)
           VALUES ($1, $2, $3, $4, $5, TRUE)
           RETURNING id`,
          [
            user.id,
            name,
            typeof item.description === "string" ? item.description.slice(0, 2000) : null,
            typeof item.color === "string" ? item.color.slice(0, 20) : "#B49A75",
            typeof item.teacher === "string" ? item.teacher.slice(0, 150) : null,
          ]
        );

        const id = String(inserted.rows[0].id);
        if (!subjectNames.has(name)) subjectNames.set(name, id);
      }

      let imported = 0;

      for (const item of exams.slice(0, 300)) {
        const title = typeof item.title === "string" ? item.title.trim().slice(0, 200) : "";
        if (!title) continue;
        const subjectName = typeof item.subject === "string" ? item.subject.trim() : "";
        const subjectId = subjectNames.get(subjectName) || null;
        const date = validDate(item.date);
        const hours = Number(item.hours ?? 1);
        await client.query(
          `INSERT INTO public.exams
             (user_id, subject_id, title, exam_at, notes, status, chapters, difficulty, target_hours)
           VALUES ($1, $2, $3, $4, NULL, 'planned', $5, $6, $7)`,
          [
            user.id,
            subjectId,
            title,
            date,
            typeof item.chapters === "string" ? item.chapters.slice(0, 5000) : null,
            typeof item.difficulty === "string" ? item.difficulty.slice(0, 30) : "متوسط",
            Number.isInteger(hours) && hours >= 1 && hours <= 100 ? hours : 1,
          ]
        );
        imported++;
      }

      for (const item of tasks.slice(0, 1000)) {
        const title = typeof item.title === "string" ? item.title.trim().slice(0, 250) : "";
        const due = validDate(item.due);
        if (!title || !due) continue;
        await client.query(
          `INSERT INTO public.study_tasks (user_id, title, subject, due_date, done, kind)
           VALUES ($1, $2, $3, $4::date, $5, $6)`,
          [
            user.id,
            title,
            typeof item.subject === "string" ? item.subject.slice(0, 150) : "",
            due,
            Boolean(item.done),
            typeof item.kind === "string" ? item.kind.slice(0, 40) : "تکلیف",
          ]
        );
        imported++;
      }

      for (const item of flashcards.slice(0, 2000)) {
        const subject = typeof item.subject === "string" ? item.subject.trim().slice(0, 150) : "";
        const front = typeof item.front === "string" ? item.front.trim().slice(0, 10000) : "";
        const back = typeof item.back === "string" ? item.back.trim().slice(0, 10000) : "";
        if (!subject || !front || !back) continue;
        const uiBox = Number(item.box ?? 0);
        const dbBox = Number.isInteger(uiBox) ? Math.min(6, Math.max(1, uiBox + 1)) : 1;
        await client.query(
          `INSERT INTO public.study_flashcards (user_id, subject, front, back, box)
           VALUES ($1, $2, $3, $4, $5)`,
          [user.id, subject, front, back, dbBox]
        );
        imported++;
      }

      for (const item of grades.slice(0, 1000)) {
        const subject = typeof item.subject === "string" ? item.subject.trim().slice(0, 150) : "";
        const title = typeof item.title === "string" ? item.title.trim().slice(0, 200) : "";
        const score = Number(item.score);
        const total = Number(item.total);
        if (!subject || !title || !Number.isFinite(score) || !Number.isFinite(total) || total <= 0 || score < 0 || score > total) continue;
        await client.query(
          `INSERT INTO public.study_grades (user_id, subject, title, score, total, grade_date, note)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            user.id,
            subject,
            title,
            score,
            total,
            validDate(item.date),
            typeof item.note === "string" ? item.note.slice(0, 5000) : null,
          ]
        );
        imported++;
      }

      for (const item of notes.slice(0, 2000)) {
        const title = typeof item.title === "string" ? item.title.trim().slice(0, 200) : "";
        const content = typeof item.body === "string" ? item.body.trim().slice(0, 20000) : "";
        if (!title || !content) continue;
        await client.query(
          `INSERT INTO public.study_notes (user_id, title, body, tag)
           VALUES ($1, $2, $3, $4)`,
          [
            user.id,
            title,
            content,
            typeof item.tag === "string" ? item.tag.slice(0, 60) : "عمومی",
          ]
        );
        imported++;
      }

      if (planItems.length) {
        const safeHours = Number.isInteger(availableHours) && availableHours >= 1 && availableHours <= 8 ? availableHours : 3;
        await client.query(
          `INSERT INTO public.study_plan_snapshots
             (user_id, title, daily_available_hours, plan_content)
           VALUES ($1, 'برنامه مطالعاتی منتقل‌شده', $2, $3::jsonb)`,
          [user.id, safeHours, JSON.stringify(planItems)]
        );
        imported += planItems.length;
      }

      return { alreadyMigrated: false, imported };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Study migration error:", error);
    return NextResponse.json({ error: "انتقال اطلاعات درسی به دیتابیس کامل نشد." }, { status: 500 });
  }
}
