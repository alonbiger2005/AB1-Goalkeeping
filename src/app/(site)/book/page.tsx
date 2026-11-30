import type { Metadata } from "next";
import { BookingForm } from "@/components/booking/BookingForm";
import { PageHero, Section } from "@/components/ui/Section";
import { getActiveLocations, getActivePrograms, getBookingSettings, getPolicies, getProfile, getVenmo } from "@/lib/content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Book a Goalkeeper Training Session",
  description: "Request an individual, small-group or group goalkeeper training session with Alon Biger. No payment up front — pay after training via Venmo.",
  alternates: { canonical: "/book" },
};

export default async function BookPage({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  const [{ program }, programs, locations, settings, venmo, profile, policies] = await Promise.all([
    searchParams,
    getActivePrograms(),
    getActiveLocations(),
    getBookingSettings(),
    getVenmo(),
    getProfile(),
    getPolicies(),
  ]);
  const ready = settings.bookingsEnabled && Boolean(settings.sessionDurationMinutes) && locations.length > 0;
  return (
    <>
      <PageHero
        eyebrow="Book a session"
        title={
          <>
            Request your <span className="text-volt">session</span>
          </>
        }
        intro="Choose a program, pick an open time and send your request. Alon reviews every request personally — you'll get an email once it's confirmed."
      />
      <Section>
        {ready ? (
          <BookingForm
            programs={programs.map((p) => ({ id: p.id, slug: p.slug, name: p.name, tagline: p.tagline, pricePerPlayerCents: p.pricePerPlayerCents, minPlayers: p.minPlayers, maxPlayers: p.maxPlayers }))}
            locations={locations.map((l) => ({ id: l.id, name: l.name, area: l.area, timezone: l.timezone, notes: l.notes }))}
            initialProgram={program}
            durationMinutes={settings.sessionDurationMinutes!}
            venmoUsername={venmo.username || undefined}
            waiverRequired={policies.waiverEnabled && policies.waiverReviewed && Boolean(policies.waiverText.trim())}
          />
        ) : (
          <div className="card stripe mx-auto max-w-2xl p-10 text-center">
            <p className="display text-4xl">{settings.bookingsEnabled ? "Online scheduling opens soon" : "Booking is paused"}</p>
            <p className="mt-4 text-white/75">
              {settings.bookingsEnabled ? "Online scheduling is being set up. In the meantime, contact Alon directly to arrange a session." : settings.pausedMessage}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <a href={`tel:${profile.phoneE164}`} className="btn btn-primary">
                Call {profile.phoneDisplay}
              </a>
              <a href={`sms:${profile.phoneE164}`} className="btn btn-outline">
                Send a text
              </a>
              <a href="/contact" className="btn btn-outline">
                Message
              </a>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}
