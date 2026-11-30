import Link from "next/link";

export default function NotFound() {
  return (
    <section className="flex min-h-[70vh] items-center bg-ink">
      <div className="mx-auto max-w-3xl px-4 pt-24 text-center">
        <p className="eyebrow">404</p>
        <h1 className="display mt-4 text-7xl">Saved! Page not found.</h1>
        <p className="mt-4 text-white/70">That page doesn&apos;t exist — or the link has expired.</p>
        <Link href="/" className="btn btn-primary mt-8">
          Back to home
        </Link>
      </div>
    </section>
  );
}
