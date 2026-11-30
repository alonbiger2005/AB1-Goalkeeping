import type { CSSProperties, ReactNode } from "react";

/**
 * Scroll-in reveal using CSS scroll-driven animations. Content is always
 * rendered visible (no JS required, crawler-friendly); supporting browsers
 * animate it as it enters the viewport. Disabled for reduced-motion users.
 */
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <div className={`reveal ${className}`} style={{ "--reveal-delay": `${Math.round(delay * 100)}%` } as CSSProperties}>
      {children}
    </div>
  );
}
