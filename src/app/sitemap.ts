import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/request";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["", "/about", "/career", "/coaching", "/training", "/book", "/media", "/contact", "/privacy"];
  return routes.map((r) => ({
    url: `${siteUrl()}${r}`,
    changeFrequency: r === "" || r === "/book" ? "weekly" : "monthly",
    priority: r === "" ? 1 : r === "/training" || r === "/book" ? 0.9 : 0.7,
  }));
}
