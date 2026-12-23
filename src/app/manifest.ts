import type { MetadataRoute } from "next";

// Lets the family add HOMEVAULT to their phone's home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HOMEVAULT", short_name: "HOMEVAULT",
    description: "Every Collection. Every Record. Accounted For.",
    start_url: "/", display: "standalone",
    background_color: "#F7F4EA", theme_color: "#245C40",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
