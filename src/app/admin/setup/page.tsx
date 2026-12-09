import Image from "next/image";
import { notFound } from "next/navigation";
import { adminExists, setupTokenValid } from "@/lib/auth/setup";
import { SetupForm } from "./SetupForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up your coach account", robots: { index: false, follow: false } };

/** One-time owner setup. 404 unless the link's token matches ADMIN_SETUP_TOKEN and no account exists yet. */
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams;
  if (!setupTokenValid(t) || (await adminExists())) notFound();
  return (
    <main className="stripe flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Image src="/brand/ab1-horizontal-reversed.webp" alt="AB1 Goalkeeping" width={1927} height={257} className="mx-auto h-8 w-auto" preload loading="eager" />
        <div className="card mt-8 p-6">
          <h1 className="display text-3xl">Set up your coach account</h1>
          <p className="mt-2 text-sm text-mute">
            Choose the email and password you&apos;ll use to sign in to the coach dashboard. Booking and cancellation notices go to this email until you set a
            different contact email in the dashboard. This page works only once.
          </p>
          <SetupForm token={t} />
        </div>
      </div>
    </main>
  );
}
