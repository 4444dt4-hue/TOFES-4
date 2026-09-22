import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listFilesAwaitingReview, listUnassignedFiles } from "@/lib/data";
import { Logo } from "@/components/logo";
import { NavLinks } from "@/components/nav-links";
import { logout } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUser();
  const [unassigned, review] = await Promise.all([listUnassignedFiles(), listFilesAwaitingReview()]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-bold text-ink">
            <Logo size={30} />
            <span>T4 ניהול טופס 4</span>
          </Link>
          <div className="order-3 w-full sm:order-2 sm:w-auto sm:flex-1">
            <NavLinks inboxCount={unassigned.length + review.length} />
          </div>
          <form action={logout} className="order-2 ms-auto sm:order-3">
            <button type="submit" className="text-sm text-muted hover:text-ink">
              יציאה
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
