import type { Metadata } from "next";
import { PageHero, Section } from "@/components/ui/Section";
import { getPolicies, getProfile } from "@/lib/content";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Privacy Notice",
  description: "How AB1 Goalkeeping collects, uses and protects information submitted through this website.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const [profile, policies] = await Promise.all([getProfile(), getPolicies()]);
  return (
    <>
      <PageHero eyebrow="Privacy" title="Privacy notice" intro="Plain-language summary of how AB1 Goalkeeping handles your information." />
      <Section>
        <div className="prose-ab1 max-w-3xl space-y-8 text-white/85">
          {!policies.privacyReviewed && <p className="text-sm text-mute">This notice is pending final review.</p>}
          <div>
            <h2 className="display mb-3 text-3xl text-white">What we collect</h2>
            <p>
              When you request a session we collect the parent or guardian&apos;s name, email and phone number; the goalkeeper&apos;s name, age group and
              experience level; the program, number of players, location, preferred date and time; and any training goals you choose to share. When you send a
              message we collect your name, email, optional phone number and your message.
            </p>
            <p>We do not collect payment card details. Payment is made after training via Venmo or Zelle, outside this website.</p>
          </div>
          <div>
            <h2 className="display mb-3 text-3xl text-white">How we use it</h2>
            <p>
              Only to respond to you and to schedule, confirm, change and deliver training sessions — including adding confirmed sessions to the coach&apos;s
              private Google Calendar and sending booking emails. We do not sell or share your information for marketing.
            </p>
          </div>
          <div>
            <h2 className="display mb-3 text-3xl text-white">Young athletes</h2>
            <p>
              Bookings for athletes under 18 are made and managed by a parent or guardian. We never create public profiles for young athletes and never publish an
              athlete&apos;s name, photo, testimonial or progress without written permission from a parent or guardian.
            </p>
          </div>
          <div>
            <h2 className="display mb-3 text-3xl text-white">Storage & security</h2>
            <p>
              Information is stored in a secured database accessible only to the coach. Calendar access tokens are encrypted, and availability shown on this site
              never reveals details of the coach&apos;s personal calendar. Service providers used to run the site (hosting, database, email delivery, Google
              Calendar) process data only to provide those services.
            </p>
          </div>
          <div>
            <h2 className="display mb-3 text-3xl text-white">Your choices</h2>
            <p>
              You can ask to see, correct or delete your information at any time
              {profile.email ? (
                <>
                  {" "}
                  by emailing{" "}
                  <a href={`mailto:${profile.email}`} className="text-volt underline">
                    {profile.email}
                  </a>
                </>
              ) : null}{" "}
              or by calling{" "}
              <a href={`tel:${profile.phoneE164}`} className="text-volt underline">
                {profile.phoneDisplay}
              </a>
              .
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
