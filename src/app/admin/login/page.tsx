import Image from "next/image";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth/session";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="stripe flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Image src="/brand/ab1-horizontal-reversed.webp" alt="AB1 Goalkeeping" width={1927} height={257} className="mx-auto h-8 w-auto" preload loading="eager" />
        <div className="card mt-8 p-6">
          <h1 className="display text-3xl">Coach dashboard</h1>
          <p className="mt-1 text-sm text-mute">Authorized administrators only.</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
