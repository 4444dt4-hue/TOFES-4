import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isLoggedIn, isPasswordConfigured } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { Notice } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "כניסה" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isLoggedIn()) redirect("/");
  const configured = isPasswordConfigured();
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Logo size={56} />
          <h1 className="text-xl font-bold">ניהול טופס 4</h1>
          <p className="text-sm text-muted">כניסה למערכת</p>
        </div>
        {configured ? (
          <LoginForm />
        ) : (
          <Notice tone="warning">
            עדיין לא הוגדרה סיסמה. יש להגדיר את המשתנה <span className="ltr font-mono">APP_PASSWORD</span> ולהפעיל
            מחדש.
          </Notice>
        )}
      </div>
    </main>
  );
}
