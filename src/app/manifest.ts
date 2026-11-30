import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AB1 Goalkeeping",
    short_name: "AB1 GK",
    description: "Specialized goalkeeper training with Alon Biger.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0D0F",
    theme_color: "#0B0D0F",
    icons: [
      { src: "/brand/ab1-app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/ab1-app-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
