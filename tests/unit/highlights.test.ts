import { describe, expect, it } from "vitest";
import { recentHighlightVideos, type PublicCareerEntry } from "@/lib/content";

const v = (id: string, title: string) => ({ id, kind: "video", title, url: null, embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, alt: "", credit: null, sourceUrl: null });
const entry = (media: ReturnType<typeof v>[]) => ({ media }) as unknown as PublicCareerEntry;

describe("recentHighlightVideos", () => {
  it("takes videos from the latest career stages first, without duplicates", () => {
    const career = [entry([v("isr", "Israel")]), entry([v("rav", "Ravenwood")]), entry([v("mc", "Maryville & Dream FC")]), entry([v("mc", "Maryville & Dream FC")])];
    expect(recentHighlightVideos(career, 2).map((m) => m.title)).toEqual(["Maryville & Dream FC", "Ravenwood"]);
  });
});
