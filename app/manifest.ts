import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Para Takip",
    short_name: "Para Takip",
    description:
      "Gelirlerini, giderlerini, bütçelerini ve banka ekstrelerini tek yerden takip et.",
    start_url: "/protected",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
    orientation: "portrait-primary",
    lang: "tr",
    categories: ["finance", "productivity"],
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}