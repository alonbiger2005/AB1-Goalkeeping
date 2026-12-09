/**
 * Curated media for each playing-career section.
 *  - Videos: Alon's own uploads on YouTube (@alonbiger2005) → founder-owned.
 *  - Photos from Alon's own Instagram (@alon_biger) or video covers → founder-owned.
 *  - Third-party photos (Williamson Herald, Dream FC) → "founder_approved":
 *    published at the founder's request, always credited and linked to the source.
 *  - Graphics still awaiting a decision → "pending" (hidden).
 * `section` matches career_entries.organization ("" = Media page only).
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
  rights: "founder_owned" | "founder_approved" | "pending";
  sortOrder: number;
};

const YT = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const IG = "Alon Biger — Instagram @alon_biger";
/** Photos Alon sent in directly for the site. */
const ALON = "Alon Biger";
const HERALD = "Williamson Herald";
const H = {
  aotw: "https://www.williamsonherald.com/sports/leichty-biger-tabbed-gateway-tire-athletes-of-the-week-after-showing-out-in-postseason/article_1ed5d7ce-146a-11ef-a27e-bfc9b6917583.html",
  houston: "https://www.williamsonherald.com/sports/soccer-bjorkman-strikes-twice-ravenwood-tops-houston/article_dc1a99d4-1823-11ef-b7be-ebcdb85fabfc.html",
  region: "https://www.williamsonherald.com/sports/soccer-ravenwood-takes-region-title-in-battle-of-the-woods-clash/article_f6182452-1466-11ef-a458-ef4a90948b8d.html",
};

export const CAREER_MEDIA: CareerMediaSeed[] = [
  // Israel
  { section: "Youth Soccer — Israel", kind: "image", title: "2020–21 youth league champions", url: "/media/career/kadima-champions-2021.webp", alt: "Alon Biger holding the SC Kadima Tzoran 2020–21 youth league (Sharon) champions plate", credit: ALON, sourceUrl: "", category: "international", rights: "founder_owned", sortOrder: 8 },
  { section: "Youth Soccer — Israel", kind: "image", title: "SC Kadima Tzoran", url: "/media/career/kadima-black-kit.webp", alt: "Alon Biger on the field in SC Kadima Tzoran's black training kit", credit: ALON, sourceUrl: "", category: "international", rights: "founder_owned", sortOrder: 9 },
  { section: "Youth Soccer — Israel", kind: "video", title: "Best saves — 2021–2022 season (Israel)", url: YT("zhTmfNhdNBg"), alt: "Alon Biger best saves, 2021–2022 season in Israel", credit: "Alon Biger — YouTube", sourceUrl: YT("zhTmfNhdNBg"), category: "international", rights: "founder_owned", sortOrder: 10 },
  // Tennessee Soccer Club
  { section: "Tennessee Soccer Club", kind: "image", title: "No. 1 — Tennessee Soccer Club, 2023–24", url: "/media/career/tsc-ustar-2023.webp", alt: "Alon Biger in Tennessee Soccer Club's yellow No. 1 goalkeeper kit", credit: "Alon Biger — YouTube (2023 club highlights)", sourceUrl: YT("mO1-l9boa_4"), category: "playing_career", rights: "founder_owned", sortOrder: 20 },
  { section: "Tennessee Soccer Club", kind: "video", title: "2023 club season highlights", url: YT("mO1-l9boa_4"), alt: "Alon Biger 2023 club season highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("mO1-l9boa_4"), category: "playing_career", rights: "founder_owned", sortOrder: 21 },
  // Alon confirmed the 2022 club season video belongs to Tennessee Soccer Club.
  { section: "Tennessee Soccer Club", kind: "video", title: "2022 club season highlights", url: YT("SL7yYuIVis8"), alt: "Alon Biger 2022 club season highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("SL7yYuIVis8"), category: "playing_career", rights: "founder_owned", sortOrder: 22 },
  { section: "Tennessee Soccer Club", kind: "image", title: "Full-stretch dive at the Tennessee State Cup", url: "/media/career/tsc-state-cup-dive.webp", alt: "Alon Biger diving full stretch toward a shot in Tennessee Soccer Club's yellow No. 1 kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 23 },
  { section: "Tennessee Soccer Club", kind: "image", title: "Distribution, Tennessee Soccer Club", url: "/media/career/tsc-no1-distribution.webp", alt: "Alon Biger playing the ball out in Tennessee Soccer Club's yellow No. 1 kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 24 },
  { section: "Tennessee Soccer Club", kind: "image", title: "Diving save", url: "/media/career/tsc-diving-save-black.webp", alt: "Alon Biger diving to his left in Tennessee Soccer Club's black goalkeeper kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 25 },
  { section: "Tennessee Soccer Club", kind: "image", title: "Organizing from goal", url: "/media/career/tsc-black-kit.webp", alt: "Alon Biger in goal in Tennessee Soccer Club's black goalkeeper kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 26 },
  { section: "Tennessee Soccer Club", kind: "image", title: "Quick distribution", url: "/media/career/tsc-yellow-throw.webp", alt: "Alon Biger getting ready to throw the ball out in Tennessee Soccer Club's yellow kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 27 },
  { section: "Tennessee Soccer Club", kind: "image", title: "Ball in hand", url: "/media/career/tsc-yellow-with-ball.webp", alt: "Alon Biger holding the ball in Tennessee Soccer Club's yellow goalkeeper kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 28 },
  // Ravenwood
  { section: "Ravenwood High School", kind: "image", title: "2024 TSSAA Class AAA state runner-up", url: "/media/career/ravenwood-state-runner-up-trophy-2024.webp", alt: "Alon Biger holding the 2024 TSSAA Class AAA boys soccer state runner-up trophy", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 29 },
  { section: "Ravenwood High School", kind: "image", title: "Athlete of the Week, May 2024", url: "/media/career/ravenwood-herald-catch.webp", alt: "Alon Biger catching a high ball in Ravenwood's yellow No. 1 kit", credit: HERALD, sourceUrl: H.aotw, category: "playing_career", rights: "founder_approved", sortOrder: 30 },
  { section: "Ravenwood High School", kind: "image", title: "Save vs. Houston, 2024 state tournament", url: "/media/career/ravenwood-herald-save-houston.webp", alt: "Alon Biger smothering the ball on the ground against Houston", credit: HERALD, sourceUrl: H.houston, category: "playing_career", rights: "founder_approved", sortOrder: 31 },
  { section: "Ravenwood High School", kind: "image", title: "Celebrating the win over Houston", url: "/media/career/ravenwood-herald-celebration-houston.webp", alt: "Alon Biger celebrating Ravenwood's state tournament win over Houston", credit: HERALD, sourceUrl: H.houston, category: "playing_career", rights: "founder_approved", sortOrder: 32 },
  { section: "Ravenwood High School", kind: "image", title: "Diving stop, Region 5-AAA final", url: "/media/career/ravenwood-herald-dive-region-final.webp", alt: "Alon Biger diving to stop a shot in the Region 5-AAA final against Brentwood", credit: HERALD, sourceUrl: H.region, category: "playing_career", rights: "founder_approved", sortOrder: 33 },
  { section: "Ravenwood High School", kind: "image", title: "Region 5-AAA champions", url: "/media/career/ravenwood-herald-region-title.webp", alt: "Alon Biger celebrating with Ravenwood teammates after winning the region title", credit: HERALD, sourceUrl: H.region, category: "playing_career", rights: "founder_approved", sortOrder: 34 },
  { section: "Ravenwood High School", kind: "image", title: "Region trophy celebration", url: "/media/career/ravenwood-herald-region-trophy.webp", alt: "Ravenwood players lifting the Region 5-AAA trophy with Alon Biger", credit: HERALD, sourceUrl: H.region, category: "playing_career", rights: "founder_approved", sortOrder: 35 },
  { section: "Ravenwood High School", kind: "image", title: "In goal for Ravenwood, 2024", url: "/media/career/ravenwood-2024-in-goal.webp", alt: "Alon Biger in Ravenwood's neon goalkeeper kit striking a goal kick", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/C8j4-RbRuWi/", category: "playing_career", rights: "founder_owned", sortOrder: 36 },
  { section: "Ravenwood High School", kind: "video", title: "2024 Ravenwood High School season highlights", url: YT("tXMbE460Bfk"), alt: "Alon Biger 2024 Ravenwood season highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("tXMbE460Bfk"), category: "playing_career", rights: "founder_owned", sortOrder: 37 },
  // Maryville College
  { section: "Maryville College", kind: "image", title: "Maryville College media day", url: "/media/career/maryville-media-day.webp", alt: "Alon Biger in Maryville's light-blue No. 1 goalkeeper kit", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DN0akfH2hSE/", category: "playing_career", rights: "founder_owned", sortOrder: 40 },
  { section: "Maryville College", kind: "image", title: "2025 CCS champions", url: "/media/career/maryville-ccs-trophy-2025.webp", alt: "Alon Biger lifting the 2025 Collegiate Conference of the South championship trophy", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DQ1vCJJjVjr/", category: "playing_career", rights: "founder_owned", sortOrder: 41 },
  { section: "Maryville College", kind: "image", title: "Celebrating the 2025 CCS title", url: "/media/career/maryville-ccs-celebration-2025.webp", alt: "Alon Biger and Maryville goalkeepers with the CCS championship plaque", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DQ1vCJJjVjr/", category: "playing_career", rights: "founder_owned", sortOrder: 42 },
  { section: "Maryville College", kind: "image", title: "Maryville College men's soccer, 2025", url: "/media/career/maryville-team-2025.webp", alt: "Maryville College men's soccer team photo, 2025", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/DN0akfH2hSE/", category: "playing_career", rights: "founder_owned", sortOrder: 43 },
  { section: "Maryville College", kind: "image", title: "Signing day, April 2024", url: "/media/career/maryville-signing-day-2024.webp", alt: "Alon Biger signing with Maryville College at Ravenwood High School", credit: IG, sourceUrl: "https://www.instagram.com/alon_biger/p/C56PMFRrWk4/", category: "playing_career", rights: "founder_owned", sortOrder: 44 },
  { section: "Maryville College", kind: "image", title: "Committed to Maryville", url: "/media/career/maryville-committed-2024.webp", alt: "Maryville College men's soccer commitment graphic for Alon Biger", credit: "Maryville College Men's Soccer — Instagram", sourceUrl: "https://www.instagram.com/mcscotsmsoccer/p/C4ngeuuMkt7/", category: "playing_career", rights: "pending", sortOrder: 45 },
  { section: "Maryville College", kind: "video", title: "2024/2025 Maryville College & Dream FC highlights", url: YT("Y_Pau4uGvhI"), alt: "Alon Biger 2024/2025 Maryville College and Dream FC highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("Y_Pau4uGvhI"), category: "highlights", rights: "founder_owned", sortOrder: 46 },
  // Dream FC
  { section: "Dream FC", kind: "image", title: "Dream FC goalkeeper", url: "/media/career/dreamfc-keeper.webp", alt: "Alon Biger pulling on his gloves in a white Dream FC goalkeeper jersey", credit: "Dream FC", sourceUrl: "https://www.dreamfcfootball.com/", category: "playing_career", rights: "founder_approved", sortOrder: 50 },
  { section: "Dream FC", kind: "image", title: "Welcome to Dream FC", url: "/media/career/dreamfc-welcome-2025.webp", alt: "Dream FC signing announcement graphic for Alon Biger", credit: "Dream FC — Instagram", sourceUrl: "https://www.instagram.com/dreamfcfootball/p/DGYpWQLRx7M/", category: "playing_career", rights: "founder_approved", sortOrder: 51 },
  { section: "Dream FC", kind: "image", title: "Dream FC, 2025", url: "/media/career/dreamfc-team-2025.webp", alt: "Dream FC 2025 team poster", credit: "Dream FC — Instagram", sourceUrl: "https://www.instagram.com/dreamfcfootball/p/DMMFvzax7sX/", category: "playing_career", rights: "founder_approved", sortOrder: 52 },
  { section: "Dream FC", kind: "image", title: "Captain's talk before kickoff", url: "/media/career/dreamfc-huddle.webp", alt: "Alon Biger, wearing the captain's armband, talking to Dream FC teammates before a match", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 54 },
  { section: "Dream FC", kind: "image", title: "Dream FC starting lineup", url: "/media/career/dreamfc-lineup.webp", alt: "Dream FC starting lineup photo with Alon Biger in the purple goalkeeper kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 55 },
  { section: "Dream FC", kind: "image", title: "Goal kick", url: "/media/career/dreamfc-goal-kick.webp", alt: "Alon Biger striking a goal kick in Dream FC's purple goalkeeper kit", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 56 },
  { section: "Dream FC", kind: "image", title: "Dream FC goalkeeper, 2025", url: "/media/career/dreamfc-white-kit.webp", alt: "Alon Biger tracking play in a white Dream FC goalkeeper jersey", credit: ALON, sourceUrl: "", category: "playing_career", rights: "founder_owned", sortOrder: 57 },
  { section: "Dream FC", kind: "video", title: "2024/2025 Maryville College & Dream FC highlights", url: YT("Y_Pau4uGvhI"), alt: "Alon Biger 2024/2025 Maryville College and Dream FC highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("Y_Pau4uGvhI"), category: "highlights", rights: "founder_owned", sortOrder: 53 },
  // Media page only
  { section: "", kind: "video", title: "UAB ID Camp highlights", url: YT("cUrtB-SXYso"), alt: "Alon Biger UAB ID camp highlights", credit: "Alon Biger — YouTube", sourceUrl: YT("cUrtB-SXYso"), category: "highlights", rights: "founder_owned", sortOrder: 70 },
];

/** Career sections the founder asked to remove from the site (kept in the database, unpublished). */
export const HIDDEN_SECTIONS = ["International Tour"];

/** Media rows to delete if present (removed from the site at the founder's request). */
export const REMOVED_MEDIA_URLS = ["/media/career/tour-2026-venice.webp", "/media/career/tour-2026-coast.webp"];

export function youtubeEmbed(url: string): string | null {
  const id = new URL(url).searchParams.get("v");
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
