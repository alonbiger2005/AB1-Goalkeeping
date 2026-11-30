import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | AB1 Admin" }, robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-ink text-white">{children}</div>;
}
