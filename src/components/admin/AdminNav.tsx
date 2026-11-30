"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/app/admin/actions";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/bookings", label: "Bookings", count: "pending" },
  { href: "/admin/availability", label: "Availability" },
  { href: "/admin/calendar", label: "Google Calendar", count: "conflicts" },
  { href: "/admin/pricing", label: "Pricing" },
  { href: "/admin/inquiries", label: "Inquiries", count: "inquiries" },
  { href: "/admin/content", label: "Profile & settings" },
  { href: "/admin/career", label: "Career" },
  { href: "/admin/coaching", label: "Coaching" },
  { href: "/admin/media", label: "Media" },
  { href: "/admin/testimonials", label: "Testimonials" },
  { href: "/admin/emails", label: "Email log" },
] as const;

export function AdminNav({ admin, counts }: { admin: { name: string; email: string }; counts: Record<string, number> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(path);
  if (prevPath !== path) {
    setPrevPath(path);
    setOpen(false);
  }
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <>
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-ink/95 px-4 backdrop-blur lg:hidden">
        <Link href="/admin" className="flex items-center gap-2">
          <Image src="/brand/ab1-icon-reversed.webp" alt="AB1" width={892} height={269} className="h-5 w-auto" />
          <span className="font-display text-sm font-bold uppercase tracking-widest text-mute">Admin</span>
        </Link>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="admin-nav" className="rounded-md border border-line px-3 py-1.5 text-sm">
          {open ? "Close" : "Menu"}
          {counts.pending > 0 && !open && <span className="ml-2 rounded-full bg-volt px-1.5 text-xs font-bold text-ink">{counts.pending}</span>}
        </button>
      </div>
      <aside
        id="admin-nav"
        className={`${open ? "block" : "hidden"} border-b border-line bg-coal lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r`}
      >
        <div className="hidden p-6 lg:block">
          <Link href="/admin">
            <Image src="/brand/ab1-horizontal-reversed.webp" alt="AB1 Goalkeeping" width={1927} height={257} className="h-6 w-auto" />
          </Link>
          <p className="mt-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-mute">Coach dashboard</p>
        </div>
        <nav aria-label="Admin" className="px-3 py-3 lg:py-0">
          <ul className="space-y-0.5">
            {LINKS.map((l) => {
              const countKey = "count" in l ? l.count : null;
              const n = countKey ? counts[countKey] : 0;
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isActive(l.href) ? "page" : undefined}
                    className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive(l.href) ? "bg-volt text-ink" : "text-white/80 hover:bg-white/5"
                    }`}
                  >
                    {l.label}
                    {n > 0 && <span className={`rounded-full px-2 text-xs font-bold ${isActive(l.href) ? "bg-ink text-volt" : countKey === "conflicts" ? "bg-danger text-white" : "bg-volt text-ink"}`}>{n}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-4 border-t border-line p-4 text-sm">
          <p className="font-semibold">{admin.name}</p>
          <p className="truncate text-xs text-mute">{admin.email}</p>
          <div className="mt-3 flex gap-2">
            <Link href="/" className="rounded-md border border-line px-3 py-1.5 text-xs hover:border-white" target="_blank">
              View site ↗
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="rounded-md border border-line px-3 py-1.5 text-xs hover:border-white">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}
