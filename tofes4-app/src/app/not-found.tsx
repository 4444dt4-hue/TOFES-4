import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-bold">הדף לא נמצא</h1>
      <p className="text-muted">ייתכן שהקישור שגוי או שכבר אינו בתוקף.</p>
      <Link href="/" className="text-primary underline">
        לדף הבית
      </Link>
    </main>
  );
}
