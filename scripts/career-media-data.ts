/**
 * Curated media for each playing-career section.
 *  - Videos: Alon's own uploads on YouTube (@alonbiger2005) → founder-owned, published.
 *  - Photos: from Alon's own Instagram posts (@alon_biger) → founder-owned, published.
 *  - Graphics made by team accounts (Dream FC, Maryville Men's Soccer) are stored
 *    HIDDEN with rights "pending" until the founder confirms the team is OK with it.
 * `section` matches career_entries.organization.
 */
export type CareerMediaSeed = {
  section: string;
  kind: "image" | "video";
  title: string;
  url: string; // image path in /public or YouTube watch URL
  alt: string;
  credit: string;
  sourceUrl: string;
  category: "playing_career" | "highlights" | "international";
  rights: "founder_owned" | "pending";
  sortOrder: number;
};

const YT = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const IG = "Alon Biger — Instagram @alon_biger";

export const CAREER_MEDIA: CareerMediaSeed[] = [
  // Israel
  { section: "Youth Soccer — Israel", kind: "video", title: "Best saves — 2021–2022 season (Israel)", url: YT("zhTmfNhdNBg"), alt: "Alon Biger best saves, 2021–2022 season in Israel", credit: "Alon Biger — YouTube", sourceUrl: YT("zhTmfNhdNBg"), category: "international", rights: "founder_owned", sortOrder: 10 },
  // Tennessee Soccer Club
  { section: "Tennessee Soccer Club", kind: "video", title: "2023 club season highlights", url: YT("mO1-l9boa_4"), alt: "Alon Biger 2023 club season highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("mO1-l9boa_4"), category: "playing_career", rights: "founder_owned", sortOrder: 20 },
  { section: "Tennessee Soccer Club", kind: "video", title: "2022 club season highlights", url: YT("SL7yYuIVis8"), alt: "Alon Biger 2022 club season highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("SL7yYuIVis8"), category: "playing_career", rights: "founder_owned", sortOrder: 21 },
  // Ravenwood
  { section: "Ravenwood High School", kind: "image", title: "In goal for Ravenwood, 2024", url: "/media/career/ravenwood-2024-in-goal.webp", alt: "Alon Biger in Ravenwood's neon goalkeeper kit striking a goal kick", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/C8j4-RbRuWi/", category: "playing_career", rights: "founder_owned", sortOrder: 30 },
  { section: "Ravenwood High School", kind: "video", title: "2024 Ravenwood High School season highlights", url: YT("tXMbE460Bfk"), alt: "Alon Biger 2024 Ravenwood season highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("tXMbE460Bfk"), category: "playing_career", rights: "founder_owned", sortOrder: 31 },
  // Maryville College
  { section: "Maryville College", kind: "image", title: "Maryville College media day", url: "/media/career/maryville-media-day.webp", alt: "Alon Biger in Maryville's light-blue No. 1 goalkeeper kit", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DN0akfH2hSE/", category: "playing_career", rights: "founder_owned", sortOrder: 40 },
  { section: "Maryville College", kind: "image", title: "2025 CCS champions", url: "/media/career/maryville-ccs-trophy-2025.webp", alt: "Alon Biger lifting the 2025 Collegiate Conference of the South championship trophy", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DQ1vCJJjVjr/", category: "playing_career", rights: "founder_owned", sortOrder: 41 },
  { section: "Maryville College", kind: "image", title: "Celebrating the 2025 CCS title", url: "/media/career/maryville-ccs-celebration-2025.webp", alt: "Alon Biger and Maryville goalkeepers with the CCS championship plaque", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DQ1vCJJjVjr/", category: "playing_career", rights: "founder_owned", sortOrder: 42 },
  { section: "Maryville College", kind: "image", title: "Maryville College men's soccer, 2025", url: "/media/career/maryville-team-2025.webp", alt: "Maryville College men's soccer team photo, 2025", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DN0akfH2hSE/", category: "playing_career", rights: "founder_owned", sortOrder: 43 },
  { section: "Maryville College", kind: "image", title: "Signing day, April 2024", url: "/media/career/maryville-signing-day-2024.webp", alt: "Alon Biger signing with Maryville College at Ravenwood High School", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/C56PMFRrWk4/", category: "playing_career", rights: "founder_owned", sortOrder: 44 },
  { section: "Maryville College", kind: "image", title: "Committed to Maryville", url: "/media/career/maryville-committed-2024.webp", alt: "Maryville College men's soccer commitment graphic for Alon Biger", credit: "Maryville College Men's Soccer — Instagram", sourceUrl: "https://www.instagram.com/mcscotsmsoccer/p/C4ngeuuMkt7/", category: "playing_career", rights: "pending", sortOrder: 45 },
  { section: "Maryville College", kind: "video", title: "2024/2025 Maryville College & Dream FC highlights", url: YT("Y_Pau4uGvhI"), alt: "Alon Biger 2024/2025 Maryville College and Dream FC highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("Y_Pau4uGvhI"), category: "highlights", rights: "founder_owned", sortOrder: 46 },
  // Dream FC
  { section: "Dream FC", kind: "image", title: "Welcome to Dream FC", url: "/media/career/dreamfc-welcome-2025.webp", alt: "Dream FC signing announcement graphic for Alon Biger", credit: "Dream FC — Instagram", sourceUrl: "https://www.instagram.com/dreamfcfootball/p/DGYpWQLRx7M/", category: "playing_career", rights: "pending", sortOrder: 50 },
  { section: "Dream FC", kind: "video", title: "2024/2025 Maryville College & Dream FC highlights", url: YT("Y_Pau4uGvhI"), alt: "Alon Biger 2024/2025 Maryville College and Dream FC highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("Y_Pau4uGvhI"), category: "highlights", rights: "founder_owned", sortOrder: 51 },
  // 2026 tour
  { section: "International Tour — Italy", kind: "image", title: "Venice, summer 2026 tour", url: "/media/career/tour-2026-venice.webp", alt: "Alon Biger in Venice during Maryville College's 2026 Italy and France tour", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DcBtyhqFj4B/", category: "international", rights: "founder_owned", sortOrder: 60 },
  { section: "International Tour — Italy", kind: "image", title: "On the coast with the team", url: "/media/career/tour-2026-coast.webp", alt: "Maryville College players on the rocky Mediterranean coast during the 2026 tour", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DcBtyhqFj4B/", category: "international", rights: "founder_owned", sortOrder: 61 },
  // Not tied to a section
  { section: "", kind: "video", title: "UAB ID Camp highlights", url: YT("cUrtB-SXYso"), alt: "Alon Biger UAB ID camp highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("cUrtB-SXYso"), category: "highlights", rights: "founder_owned", sortOrder: 70 },
];

/** The 2026 tour is confirmed by Alon's own post ("Bringing some soccer to the football continent 🇮🇹🇫🇷"). */
export const TOUR_UPDATE = {
  organization: "International Tour — Italy",
  values: {
    organization: "International Tour — Italy & France",
    periodLabel: "Summer 2026",
    country: "Italy & France",
    level: "International team tour",
    summary:
      "Traveled with Maryville College men's soccer on its summer 2026 Italy & France team experience, which included matches against Italian clubs and a Swiss U20 side.",
    achievements: [{ text: "Maryville College 2026 Italy & France team tour", status: "founder_provided" as const }],
    verification: "founder_provided" as const,
    published: true,
  },
};

export function youtubeEmbed(url: string): string | null {
  const id = new URL(url).searchParams.get("v");
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
