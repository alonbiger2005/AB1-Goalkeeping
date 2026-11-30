import { saveAnnouncement, saveMethod, savePolicies, saveProfile, saveVenmo } from "@/app/admin/actions";
import { Field, Panel, PageTitle, Toggle } from "@/components/admin/primitives";
import { AdminForm, Submit } from "@/components/admin/ui";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "Profile & settings" };

export default async function ContentPage() {
  const [profile, announcement, venmo, method, policies] = await Promise.all([
    getSetting("profile"),
    getSetting("announcement"),
    getSetting("venmo"),
    getSetting("method"),
    getSetting("policies"),
  ]);
  const pillars = [...method.pillars, { title: "", description: "" }];
  return (
    <>
      <PageTitle title="Profile & settings" description="Biography, contact details, Venmo, announcements, the AB1 Method and policies." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Founder profile & contact">
          <AdminForm action={saveProfile} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input name="name" defaultValue={profile.name} className="field" required />
              </Field>
              <Field label="Title">
                <input name="title" defaultValue={profile.title} className="field" />
              </Field>
              <Field label="Public email">
                <input name="email" type="email" defaultValue={profile.email} className="field" />
              </Field>
              <Field label="Phone">
                <input name="phoneDisplay" type="tel" defaultValue={profile.phoneDisplay} className="field" required />
              </Field>
              <Field label="Instagram username">
                <input name="instagram" defaultValue={profile.instagram} className="field" />
              </Field>
              <Field label="YouTube channel URL">
                <input name="youtube" type="url" defaultValue={profile.youtube} className="field" />
              </Field>
            </div>
            <Field label="Short bio (homepage)">
              <textarea name="shortBio" rows={3} defaultValue={profile.shortBio} className="field" />
            </Field>
            <Field label="Full biography (About page)" hint="Separate paragraphs with a blank line. Only include verified or founder-confirmed facts.">
              <textarea name="bio" rows={12} defaultValue={profile.bio.join("\n\n")} className="field" />
            </Field>
            <Field label="Service areas (one per line)" hint="Only list areas where you actually offer sessions.">
              <textarea name="serviceAreas" rows={2} defaultValue={profile.serviceAreas.join("\n")} className="field" />
            </Field>
            <Field label="Hero photo URL" hint="Upload under Media first, then paste its URL here. Leave blank to use the logo artwork.">
              <input name="heroImageUrl" defaultValue={profile.heroImageUrl} className="field" />
            </Field>
            <Field label="Portrait photo URL">
              <input name="portraitImageUrl" defaultValue={profile.portraitImageUrl} className="field" />
            </Field>
            <Submit>Save profile</Submit>
          </AdminForm>
        </Panel>

        <div className="space-y-6">
          <div id="venmo">
            <Panel title="Venmo — pay after training" description="Shown to families after booking. Use your authorized Venmo business profile for coaching payments.">
              <AdminForm action={saveVenmo} className="space-y-3">
                <Field label="Venmo username" hint="Without the @. Leave blank until your business profile is ready.">
                  <input name="username" defaultValue={venmo.username} className="field" placeholder="e.g. AB1-Goalkeeping" />
                </Field>
                <Field label="Payment QR code image URL (optional)">
                  <input name="qrImageUrl" defaultValue={venmo.qrImageUrl} className="field" />
                </Field>
                <Toggle name="isBusinessProfile" label="This is a Venmo business profile" defaultChecked={venmo.isBusinessProfile} />
                <Submit>Save Venmo</Submit>
              </AdminForm>
            </Panel>
          </div>
          <Panel title="Website announcement">
            <AdminForm action={saveAnnouncement} className="space-y-3">
              <Toggle name="enabled" label="Show announcement bar" defaultChecked={announcement.enabled} />
              <Field label="Message">
                <input name="message" defaultValue={announcement.message} className="field" maxLength={160} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Link label">
                  <input name="linkLabel" defaultValue={announcement.linkLabel} className="field" />
                </Field>
                <Field label="Link (e.g. /book)">
                  <input name="linkHref" defaultValue={announcement.linkHref} className="field" />
                </Field>
              </div>
              <Submit>Save announcement</Submit>
            </AdminForm>
          </Panel>
          <div id="policies">
            <Panel title="Policies & waiver" description="Have these reviewed (ideally by a lawyer) before launch.">
              <AdminForm action={savePolicies} className="space-y-3">
                <Toggle name="privacyReviewed" label="Privacy notice has been reviewed" defaultChecked={policies.privacyReviewed} />
                <Field label="Training location note (shown on Training page)">
                  <textarea name="trainingLocationNote" rows={2} defaultValue={policies.trainingLocationNote} className="field" />
                </Field>
                <Field label="Participation waiver text" hint="Draft your waiver here. It can only be enabled once marked reviewed.">
                  <textarea name="waiverText" rows={6} defaultValue={policies.waiverText} className="field" />
                </Field>
                <Toggle name="waiverReviewed" label="Waiver has been legally reviewed" defaultChecked={policies.waiverReviewed} />
                <Toggle name="waiverEnabled" label="Require waiver acknowledgment (coming with waiver workflow)" defaultChecked={policies.waiverEnabled} />
                <Submit>Save policies</Submit>
              </AdminForm>
            </Panel>
          </div>
        </div>
      </div>

      <div id="method" className="mt-6">
        <Panel title="The AB1 Method" description="Shown on the homepage and Coaching page. Marked as a proposed framework until you approve it.">
          <AdminForm action={saveMethod} className="space-y-3">
            <Toggle name="approved" label="I approve this as my coaching philosophy" defaultChecked={method.approved} />
            <Field label="Introduction">
              <textarea name="intro" rows={2} defaultValue={method.intro} className="field" />
            </Field>
            <div className="grid gap-3 md:grid-cols-2">
              {pillars.map((p, i) => (
                <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                  <input name="pillarTitle" defaultValue={p.title} placeholder={i === pillars.length - 1 ? "Add a pillar…" : ""} aria-label={`Pillar ${i + 1} title`} className="field" />
                  <textarea name="pillarDescription" rows={2} defaultValue={p.description} aria-label={`Pillar ${i + 1} description`} className="field" />
                </div>
              ))}
            </div>
            <p className="text-xs text-mute">Clear a title to remove that pillar.</p>
            <Submit>Save method</Submit>
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
