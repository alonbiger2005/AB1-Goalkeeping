"use client";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";

/** Hero visual: the approved logo artwork (or a founder-supplied hero photo). */
export function HeroArt({ heroImageUrl }: { heroImageUrl?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="relative mx-auto w-full max-w-[640px]"
      initial={reduce ? false : { opacity: 0, x: 40, rotate: -2 }}
      animate={{ opacity: 1, x: 0, rotate: 0 }}
      transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1], delay: 0.15 }}
    >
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
          priority
          sizes="(min-width: 1024px) 640px, 92vw"
          className="relative h-auto w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]"
        />
      )}
    </motion.div>
  );
}
