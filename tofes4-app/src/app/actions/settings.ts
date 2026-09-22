"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertUser } from "@/lib/auth";
import { isSmtpConfigured } from "@/lib/config";
import { getSettings } from "@/lib/data";
import { getDb } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { explainEmailError, sendEmail } from "@/lib/email";
import { errorMessage } from "@/lib/errors";
import { syncInbox } from "@/lib/inbound";

export type FormState = { error?: string; ok?: boolean; message?: string } | undefined;

const settingsSchema = z.object({
  sendMode: z.enum(["auto", "manual"]),
  reminderAfterDays: z.coerce.number().int().min(1, "לפחות יום אחד").max(60, "עד 60 ימים"),
  senderName: z.string().trim().min(1, "יש להזין שם שולח").max(100),
  ownerEmail: z
    .string()
    .trim()
    .max(200)
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "כתובת המייל אינה תקינה"),
  dailyDigest: z.boolean(),
});

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const parsed = settingsSchema.safeParse({
    sendMode: formData.get("sendMode"),
    reminderAfterDays: formData.get("reminderAfterDays"),
    senderName: formData.get("senderName") ?? "",
    ownerEmail: formData.get("ownerEmail") ?? "",
    dailyDigest: formData.get("dailyDigest") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "נתונים לא תקינים" };
  await getSettings();
  const db = await getDb();
  await db
    .update(settings)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(settings.id, 1));
  revalidatePath("/", "layout");
  return { ok: true, message: "ההגדרות נשמרו" };
}

export async function syncInboxNow(): Promise<{ ok: boolean; message: string }> {
  await assertUser();
  try {
    const result = await syncInbox();
    revalidatePath("/", "layout");
    if (!result.ok) return { ok: false, message: `בדיקת המייל נכשלה: ${result.error ?? ""}` };
    return {
      ok: true,
      message: result.files ? `נמצאו ${result.files} קבצים חדשים` : "לא נמצאו קבצים חדשים",
    };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function sendTestEmail(): Promise<{ ok: boolean; message: string }> {
  await assertUser();
  const s = await getSettings();
  if (!isSmtpConfigured()) return { ok: false, message: "שליחת מייל עדיין לא הוגדרה" };
  if (!s.ownerEmail) return { ok: false, message: "יש להזין קודם את המייל שלך בהגדרות" };
  try {
    await sendEmail({
      to: s.ownerEmail,
      subject: "בדיקה ממערכת ניהול טופס 4",
      text: "אם קיבלת את המייל הזה, שליחת המיילים מהמערכת עובדת.",
      senderName: s.senderName,
    });
    return { ok: true, message: `נשלח מייל בדיקה אל ${s.ownerEmail}` };
  } catch (err) {
    return { ok: false, message: explainEmailError(err) };
  }
}
