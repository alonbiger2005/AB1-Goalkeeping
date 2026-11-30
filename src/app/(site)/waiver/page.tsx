import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/ui/Section";
import { getPolicies } from "@/lib/content";

export const revalidate = 300;
export const metadata: Metadata = { title: "Participation Waiver", alternates: { canonical: "/waiver" } };

export default async function WaiverPage() {
  const policies = await getPolicies();
  // Only shown once the coach has had the waiver reviewed and enabled it.
  if (!policies.waiverEnabled || !policies.waiverReviewed || !policies.waiverText.trim()) notFound();
  return (
    <>
      <PageHero eyebrow="Policies" title="Participation waiver" />
      <Section>
        <div className="prose-ab1 max-w-3xl">
          {policies.waiverText
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                {p}
              </p>
            ))}
        </div>
      </Section>
    </>
  );
}
