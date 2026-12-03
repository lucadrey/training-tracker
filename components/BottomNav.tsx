"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Start", icon: "⌂" },
  { href: "/plan", label: "Plan", icon: "☰" },
  { href: "/workout/new", label: "Neu", icon: "+", primary: true },
  { href: "/runs", label: "Läufe", icon: "↗" },
  { href: "/exercises", label: "Übungen", icon: "◎" },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around">
        {ITEMS.map((item) => {
          const active = item.href === "/" ? path === "/" : path.startsWith(item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                {item.primary ? (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-2xl font-bold text-accent-fg">
                    {item.icon}
                  </span>
                ) : (
                  <>
                    <span className="text-xl leading-none">{item.icon}</span>
                    <span>{item.label}</span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
