import type { Metadata } from "next";
import { ContactCards } from "@/components/site/blocks";
import { ContactForm } from "@/components/site/ContactForm";
import { PageHero, Section } from "@/components/ui/Section";
import { getProfile } from "@/lib/content";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Alon Biger at AB1 Goalkeeping about private goalkeeper coaching, group training, soccer camps and club partnerships in Tennessee.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const profile = await getProfile();
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title={
          <>
            Let&apos;s <span className="text-volt">talk</span>
          </>
        }
        intro="Private coaching, group training, soccer camps, club partnerships or general questions — Alon would love to hear from you."
      />
      <Section>
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="display text-4xl">{profile.name}</p>
            <p className="mt-1 text-volt">Founder — AB1 Goalkeeping</p>
            <div className="mt-8">
              <ContactCards profile={profile} />
            </div>
            <p className="mt-6 text-sm text-mute">
              Tap “Call” or “Text” on a phone to reach Alon directly. Texts go to Alon personally — there is no automated text messaging.
            </p>
          </div>
          <div className="lg:col-span-7">
            <h2 className="display mb-6 text-4xl">Send a message</h2>
            <ContactForm />
          </div>
        </div>
      </Section>
    </>
  );
}
