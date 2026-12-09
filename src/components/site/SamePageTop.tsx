"use client";
import { useEffect } from "react";

/** A link to the page you're already on (e.g. footer "Home" on the home page) scrolls back to the top
 * instead of doing nothing. Links with a #hash keep their normal behaviour. */
export function SamePageTop() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.hash || url.pathname !== location.pathname || url.search !== location.search) return;
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
