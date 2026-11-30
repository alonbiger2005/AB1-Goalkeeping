import Image from "next/image";

/**
 * Hero visual: the approved logo artwork (or a founder-supplied hero photo).
 * Animated with CSS (transform only, so it is visible and paintable at once and
 * renders identically on server and client; disabled for reduced motion).
 */
export function HeroArt({ heroImageUrl }: { heroImageUrl?: string }) {
  return (
    <div className="hero-art-in relative mx-auto w-full max-w-[320px] sm:max-w-[460px] lg:max-w-[640px]">
      <div className="absolute inset-[12%] rounded-full bg-volt/25 blur-[90px]" aria-hidden />
      {heroImageUrl ? (
        <div className="relative overflow-hidden rounded-3xl border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={heroImageUrl} alt="Alon Biger making a save" className="aspect-[4/5] w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink to-transparent p-6">
            <Image src="/brand/ab1-wordmark-reversed.webp" alt="AB1 Goalkeeping" width={1149} height={460} className="h-auto w-48" />
          </div>
        </div>
      ) : (
        <Image
          src="/brand/ab1-logo-dark-bg.webp"
          alt="AB1 Goalkeeping logo — Alon Biger making an extended diving save"
          width={1226}
          height={1156}
          preload
          loading="eager"
          sizes="(min-width: 1024px) 640px, (min-width: 640px) 460px, 320px"
          className="relative h-auto w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]"
        />
      )}
    </div>
  );
}
