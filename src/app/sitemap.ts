import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/request";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["", "/about", "/career", "/coaching", "/book", "/media", "/contact", "/privacy"];
  return routes.map((r) => ({
    url: `${siteUrl()}${r}`,
    changeFrequency: r === "" || r === "/book" ? "weekly" : "monthly",
    priority: r === "" ? 1 : r === "/book" ? 0.9 : 0.7,
  }));
}
