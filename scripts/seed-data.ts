/**
 * Initial content, derived from /research (see research/claims.json).
 *  - "verified"         → confirmed on an official/primary source (link shown publicly)
 *  - "founder_provided" → stated by the founder; publishable, not independently verified
 *  - "pending"          → unverified/contradicted → stored but NEVER shown publicly
 */
import type { Achievement, SourceLink, StatItem } from "../src/db/schema";

const S = {
  maryvilleBio: "https://mcscots.com/sports/mens-soccer/roster/alon-biger/6503",
  maryvilleRoster: "https://mcscots.com/sports/mens-soccer/roster/2025",
  maryvilleStats2024: "https://mcscots.com/sports/mens-soccer/stats/2024",
  maryvilleStats2025: "https://mcscots.com/sports/mens-soccer/stats/2025",
  maryvilleStats2026: "https://mcscots.com/sports/mens-soccer/stats/2026",
  centreRecap: "https://mcscots.com/news/2024/9/22/mens-soccer-colonels-march-past-scots-1-0.aspx",
  ccsTitle: "https://mcscots.com/news/2025/11/10/mens-soccer-maryville-outlasts-covenant-in-shootout-to-bring-home-the-ccs-championship.aspx",
  tssaaChampions: "https://tssaasports.com/history/results/champions/?sport=soccer",
  tssaaBracket: "https://tssaasports.com/event/bracket.cfm?id=20231603",
  tssaaFinal: "https://tssaasports.com/event/results.cfm?id=126214",
  tssaaSemi: "https://tssaasports.com/event/results.cfm?id=126212",
  tssaaQuarter: "https://tssaasports.com/event/results.cfm?id=126209",
  heraldAotw:
    "https://www.williamsonherald.com/sports/leichty-biger-tabbed-gateway-tire-athletes-of-the-week-after-showing-out-in-postseason/article_1ed5d7ce-146a-11ef-a27e-bfc9b6917583.html",
  tssaAllTournament: "https://www.tnsoccer.org/news/2023/11/29/fall-2023-all-tournament-teams/",
  tssaFinals: "https://www.tnsoccer.org/news/2023/11/17/champions-crowned-at-tennessee-state-cup/",
  nisaNation: "https://www.nisanation.com/news/2025/02/04/nisa-nation-announces-new-arkansas--tennessee-region",
};

type CareerSeed = {
  organization: string;
  team?: string;
  periodLabel: string;
  startYear?: number;
  endYear?: number;
  country: string;
  level: string;
  position?: string;
  summary: string;
  achievements: Achievement[];
  stats: StatItem[];
  sources: SourceLink[];
  /** Club crest, shown at the top right of the stage (files in public/media/logos). */
  logoUrl?: string;
  verification: "verified" | "founder_provided" | "pending";
  published: boolean;
  sortOrder: number;
};

export const CAREER: CareerSeed[] = [
  {
    organization: "Youth Soccer — Israel",
    logoUrl: "/media/logos/youth-soccer-israel.webp",
    team: "SC Kadima Zoran",
    periodLabel: "Youth career",
    endYear: 2022,
    country: "Israel",
    level: "Israeli youth soccer",
    summary:
      "Born in Kfar Saba, Israel, Alon developed as a youth goalkeeper in Israel before continuing his career in the United States.",
    achievements: [
      { text: "Born in Kfar Saba, Israel", status: "verified", sourceUrl: S.maryvilleBio },
      { text: "Youth goalkeeper with SC Kadima Zoran", status: "founder_provided" },
    ],
    stats: [],
    sources: [{ label: "Maryville College player bio", url: S.maryvilleBio }],
    verification: "founder_provided",
    published: true,
    sortOrder: 1,
  },
  {
    organization: "Tennessee Soccer Club",
    logoUrl: "/media/logos/tennessee-soccer-club.webp",
    team: "TSC Williamson 2005/2006 Boys Showcase",
    periodLabel: "Club · through 2023",
    endYear: 2023,
    country: "United States",
    level: "Competitive youth club soccer (U19)",
    summary:
      "Club goalkeeper for Tennessee Soccer Club's TSC Williamson 2005/2006 Boys Showcase team, competing in the Tennessee State Cup.",
    achievements: [
      {
        text: "Named to the Tennessee State Soccer Association 2023 Fall State Cup All-Tournament Team — 19U Division 2 Boys",
        status: "verified",
        sourceUrl: S.tssaAllTournament,
      },
      { text: "Reached the 2023 Tennessee State Cup 19U Division 2 Boys final", status: "verified", sourceUrl: S.tssaFinals },
      { text: "U19 team captain", status: "founder_provided" },
    ],
    stats: [],
    sources: [
      { label: "TSSA — Fall 2023 All-Tournament Teams", url: S.tssaAllTournament },
      { label: "TSSA — State Cup champions crowned", url: S.tssaFinals },
    ],
    verification: "verified",
    published: true,
    sortOrder: 2,
  },
  {
    organization: "Ravenwood High School",
    logoUrl: "/media/logos/ravenwood-high-school.webp",
    team: "Ravenwood Raptors — Brentwood, TN",
    periodLabel: "Varsity · Class of 2024",
    endYear: 2024,
    country: "United States",
    level: "TSSAA Class AAA high school soccer",
    summary:
      "Senior varsity goalkeeper on the Ravenwood team that reached the 2024 TSSAA Class AAA state championship match, finishing as state runner-up.",
    achievements: [
      { text: "2024 TSSAA Class AAA State Runner-Up", status: "verified", sourceUrl: S.tssaaChampions },
      {
        text: "Started the 2024 Class AAA state final — 110 minutes, 7 saves, no goals conceded in open play (decided on penalties)",
        status: "verified",
        sourceUrl: S.tssaaFinal,
      },
      { text: "Clean sheet in the 2–0 state semifinal win over Howard", status: "verified", sourceUrl: S.tssaaSemi },
      { text: "Winning goalkeeper in the 3–2 state quarterfinal over Houston", status: "verified", sourceUrl: S.tssaaQuarter },
      {
        text: "Stopped three penalty kicks in the District 10-AAA final, securing Ravenwood's first district title since 2017",
        status: "verified",
        sourceUrl: S.heraldAotw,
      },
      { text: "Williamson Herald Gateway Tire Athlete of the Week (May 2024)", status: "verified", sourceUrl: S.heraldAotw },
      { text: "Team captain", status: "founder_provided" },
      { text: "106 saves and 12 shutouts as a senior (needs confirmation — sources disagree)", status: "pending", sourceUrl: S.maryvilleBio },
    ],
    stats: [
      { label: "State final minutes", value: "110:00", context: "2024 Class AAA final", sourceUrl: S.tssaaFinal },
      { label: "State final saves", value: "7", context: "2024 Class AAA final", sourceUrl: S.tssaaFinal },
      { label: "Team record", value: "18-3-4", context: "2023–24 season (TSSAA)", sourceUrl: S.tssaaChampions },
      { label: "Senior saves", value: "106", context: "Pending founder confirmation", sourceUrl: S.maryvilleBio, pending: true },
      { label: "Senior shutouts", value: "12", context: "Pending — other sources list 11", sourceUrl: S.maryvilleBio, pending: true },
    ],
    sources: [
      { label: "TSSAA champions history", url: S.tssaaChampions },
      { label: "TSSAA 2024 Class AAA bracket", url: S.tssaaBracket },
      { label: "TSSAA state final box score", url: S.tssaaFinal },
      { label: "Williamson Herald — Athlete of the Week", url: S.heraldAotw },
    ],
    verification: "verified",
    published: true,
    sortOrder: 3,
  },
  {
    organization: "Maryville College",
    logoUrl: "/media/logos/maryville-college.webp",
    team: "Maryville Scots Men's Soccer",
    periodLabel: "2024 – present",
    startYear: 2024,
    country: "United States",
    level: "NCAA Division III",
    summary:
      "Goalkeeper wearing No. 1 for the Maryville College Scots in NCAA Division III, listed on the 2024, 2025 and 2026 rosters while studying engineering.",
    achievements: [
      { text: "Rostered goalkeeper (No. 1) in 2024, 2025 and 2026", status: "verified", sourceUrl: S.maryvilleBio },
      {
        text: "First collegiate start vs. Centre (Sept. 22, 2024) — seven saves, the most by an individual Scots goalkeeper that season",
        status: "verified",
        sourceUrl: S.centreRecap,
      },
      { text: "Member of the 2025 Collegiate Conference of the South championship squad", status: "verified", sourceUrl: S.ccsTitle },
    ],
    stats: [
      { label: "Appearances", value: "8", context: "2024–2026 seasons", sourceUrl: S.maryvilleStats2026 },
      { label: "Starts", value: "4", context: "2024–2026 seasons", sourceUrl: S.maryvilleStats2026 },
      { label: "Saves", value: "14", context: "2024–2026 seasons", sourceUrl: S.maryvilleStats2024 },
      { label: "Minutes", value: "429:58", context: "2024–2026 seasons", sourceUrl: S.maryvilleStats2025 },
    ],
    sources: [
      { label: "Maryville College player bio", url: S.maryvilleBio },
      { label: "2024 season statistics", url: S.maryvilleStats2024 },
      { label: "2025 season statistics", url: S.maryvilleStats2025 },
      { label: "2026 season statistics", url: S.maryvilleStats2026 },
    ],
    verification: "verified",
    published: true,
    sortOrder: 4,
  },
  {
    organization: "Dream FC",
    logoUrl: "/media/logos/dream-fc.webp",
    team: "Dream FC — Nashville",
    periodLabel: "2025",
    startYear: 2025,
    endYear: 2025,
    country: "United States",
    level: "NISA Nation — national amateur league (semi-pro level)",
    summary:
      "Played semi-pro soccer with Dream FC of Nashville, a club competing in the NISA Nation amateur national league's Arkansas & Tennessee region.",
    achievements: [
      { text: "Goalkeeper for Dream FC (NISA Nation), 2025", status: "founder_provided" },
      { text: "Dream FC competed in NISA Nation's Arkansas & Tennessee region in 2025", status: "verified", sourceUrl: S.nisaNation },
    ],
    stats: [],
    sources: [{ label: "NISA Nation — Arkansas & Tennessee region announcement", url: S.nisaNation }],
    verification: "founder_provided",
    published: true,
    sortOrder: 5,
  },
  {
    organization: "International Tour — Italy",
    team: "Maryville College Men's Soccer",
    periodLabel: "Summer 2026",
    startYear: 2026,
    endYear: 2026,
    country: "Italy",
    level: "International team tour",
    summary:
      "Maryville College's 2026 Italy & France team experience included matches against Italian clubs and a Swiss U20 side. Participation and match details await founder confirmation.",
    achievements: [{ text: "Tour participation — awaiting founder confirmation", status: "pending" }],
    stats: [],
    sources: [],
    verification: "pending",
    published: false,
    sortOrder: 6,
  },
];

export const COACHING = [
  {
    organization: "AB1 Goalkeeping",
    role: "Founder & Private Goalkeeper Coach",
    periodLabel: "Present",
    summary:
      "Individual and small-group goalkeeper development for youth and high school goalkeepers, built on the experience of competing at club, high school, collegiate and semi-pro levels.",
    highlights: ["Individual sessions", "Small-group and group sessions", "Training in Brentwood / Nashville and Knoxville"],
    verification: "founder_provided" as const,
    published: true,
    sortOrder: 1,
  },
  {
    organization: "Maryville College Soccer Camps",
    role: "Soccer Camp Coach",
    periodLabel: null,
    summary: "Coached at two Maryville College soccer camps, working with young players alongside the college program's staff and players.",
    highlights: ["Two Maryville College camps"],
    verification: "founder_provided" as const,
    published: true,
    sortOrder: 2,
  },
  {
    organization: "Centennial High School Goalkeeper Camp",
    role: "Goalkeeper Coach",
    periodLabel: "Summer camp",
    summary: "Worked as a goalkeeper coach alongside Coach Tico during a Centennial High School summer goalkeeper camp.",
    highlights: ["Goalkeeper-specific camp coaching"],
    verification: "founder_provided" as const,
    published: true,
    sortOrder: 3,
  },
];

export const BIO = {
  shortBio:
    "Alon Biger is the founder of AB1 Goalkeeping and an NCAA Division III goalkeeper at Maryville College. Born in Kfar Saba, Israel, he was the starting goalkeeper on Ravenwood High School's 2024 TSSAA Class AAA state runner-up team.",
  bio: [
    "Alon Biger is the founder of AB1 Goalkeeping, a goalkeeper-coaching business serving Brentwood, Nashville and Knoxville, Tennessee. Born in Kfar Saba, Israel, he developed as a youth goalkeeper in Israel before settling in Brentwood, where he played for Ravenwood High School and Tennessee Soccer Club.",
    "With TSC Williamson's 2005/2006 Boys Showcase team, Alon was named to the Tennessee State Soccer Association's 2023 Fall State Cup All-Tournament Team (19U Division 2 Boys) — a selection voted on by opposing coaches — and helped his team reach the 19U Division 2 state final.",
    "In spring 2024, as Ravenwood's senior goalkeeper, he helped the Raptors reach the TSSAA Class AAA state championship match. He stopped three penalty kicks in the District 10-AAA final, kept a clean sheet in the state semifinal, and played all 110 minutes of the state final with seven saves before Bearden won on penalties — finishing as state runner-up.",
    "Alon joined Maryville College in 2024 and wears the No. 1 jersey for the Scots' NCAA Division III men's soccer program while studying engineering. In his first collegiate start he made seven saves — the most by an individual Scots goalkeeper that season — and he was part of the squad that won the 2025 Collegiate Conference of the South championship. He has also played semi-pro soccer with Dream FC of Nashville in NISA Nation.",
    "Today, through AB1 Goalkeeping, Alon brings that experience to young goalkeepers through individual, small-group and group training, and has coached at Maryville College soccer camps and a Centennial High School goalkeeper camp.",
  ],
};

export const LOCATIONS = [
  {
    name: "Brentwood / Nashville",
    area: "Winter break, spring break & summer",
    timezone: "America/Chicago",
    address: "Smith Park (Marcella Vivrette Smith Park), 1825 Wilson Pike, Brentwood, TN 37027",
    notes: null,
    sortOrder: 1,
  },
  {
    name: "Knoxville",
    area: "During the school year",
    timezone: "America/New_York",
    address: "UT RecSports Fields at Sutherland, 3620 Sutherland Ave, Knoxville, TN 37919",
    notes: null,
    sortOrder: 2,
  },
];

export const MEDIA = [
  { title: "2024/2025 Maryville College & Dream FC highlights", category: "highlights", url: "https://www.youtube.com/watch?v=Y_Pau4uGvhI", sortOrder: 1 },
  { title: "2024 Ravenwood High School season highlights", category: "playing_career", url: "https://www.youtube.com/watch?v=tXMbE460Bfk", sortOrder: 2 },
  { title: "2023 club season highlights", category: "playing_career", url: "https://www.youtube.com/watch?v=mO1-l9boa_4", sortOrder: 3 },
  { title: "2022 club season highlights", category: "playing_career", url: "https://www.youtube.com/watch?v=SL7yYuIVis8", sortOrder: 4 },
  { title: "Best saves 2021–2022 season (Israel)", category: "international", url: "https://www.youtube.com/watch?v=zhTmfNhdNBg", sortOrder: 5 },
  { title: "UAB ID Camp highlights", category: "highlights", url: "https://www.youtube.com/watch?v=cUrtB-SXYso", sortOrder: 6 },
] as const;
