"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NavLogo } from "./Logo";
import { NAV } from "./nav";


export type Announcement = { enabled: boolean; message: string; linkLabel: string; linkHref: string };

export function SiteHeader({ announcement }: { announcement?: Announcement }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open ? "border-b border-line bg-ink/95 backdrop-blur" : "bg-gradient-to-b from-ink/80 to-transparent"
      }`}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-volt focus:px-4 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      {announcement?.enabled && announcement.message && (
        <div className="bg-volt px-4 py-2 text-center text-sm font-semibold text-ink">
          {announcement.message}
          {announcement.linkHref && announcement.linkLabel && (
            <Link href={announcement.linkHref} className="ml-2 underline underline-offset-2">
              {announcement.linkLabel}
            </Link>
          )}
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 md:h-20 lg:px-8">
        <NavLogo />
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {NAV.map((n) => {
            const active = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`relative font-display text-[1.05rem] font-bold uppercase tracking-wider transition-colors hover:text-volt ${
                  active ? "text-volt" : "text-white/85"
                }`}
              >
                {n.label}
              </Link>
            );
          })}
          <Link href="/book" className="btn btn-primary !min-h-[42px] !px-5 !text-base">
            Book a Session
          </Link>
        </nav>
        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-md border border-line lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <span className="relative block h-3.5 w-5" aria-hidden>
            <span className={`absolute left-0 h-0.5 w-5 bg-white transition-transform ${open ? "top-1.5 rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 top-1.5 h-0.5 w-5 bg-volt transition-opacity ${open ? "opacity-0" : ""}`} />
            <span className={`absolute left-0 h-0.5 w-5 bg-white transition-transform ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
          </span>
        </button>
      </div>
      <div id="mobile-nav" hidden={!open} className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-ink lg:hidden">
        <nav aria-label="Mobile" className="flex flex-col px-4 py-6">
          {[{ href: "/", label: "Home" }, ...NAV].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={pathname === n.href ? "page" : undefined}
              className={`display border-b border-line py-4 text-4xl ${pathname === n.href ? "text-volt" : "text-white"}`}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/book" className="btn btn-primary mt-8 w-full">
            Book a Session
          </Link>
        </nav>
      </div>
    </header>
  );
}
