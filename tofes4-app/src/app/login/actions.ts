"use server";

import { redirect } from "next/navigation";
import { checkPassword, createSession, destroySession, isPasswordConfigured } from "@/lib/auth";

export async function login(_prev: { error?: string } | undefined, formData: FormData) {
  if (!isPasswordConfigured()) return { error: "יש להגדיר סיסמה במשתנה APP_PASSWORD" };
  const password = String(formData.get("password") ?? "");
  if (!checkPassword(password)) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 800));
    return { error: "הסיסמה שגויה" };
  }
  await createSession();
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
