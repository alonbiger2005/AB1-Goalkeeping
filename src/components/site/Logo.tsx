import Image from "next/image";
import Link from "next/link";

/** Horizontal lockup for navigation (reversed inks for dark UI). */
export function NavLogo() {
  return (
    <Link href="/" className="flex items-center" aria-label="AB1 Goalkeeping — home">
      <Image src="/brand/ab1-horizontal-reversed.webp" alt="AB1 Goalkeeping" width={1927} height={257} preload loading="eager" className="h-7 w-auto sm:h-8" />
    </Link>
  );
}
