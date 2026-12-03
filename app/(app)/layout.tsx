import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header
        className="mx-auto flex max-w-lg items-center justify-between px-4 pt-3"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
      >
        <Link href="/" className="font-bold tracking-tight">
          Training
        </Link>
        <Link href="/settings" className="flex h-11 w-11 items-center justify-center text-xl text-muted" aria-label="Einstellungen">
          ⚙
        </Link>
      </header>
      <main className="mx-auto max-w-lg px-4 pb-28 pt-2">{children}</main>
      <BottomNav />
    </>
  );
}
