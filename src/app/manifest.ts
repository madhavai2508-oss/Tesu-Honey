import type { MetadataRoute } from "next";

/**
 * The web app manifest: the name, colours and icon a phone uses when the site
 * is added to the home screen. The colours are the site's cream and olive.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dihat Honey",
    short_name: "Dihat",
    description: "Pure natural honey from rural India.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4eade",
    theme_color: "#34360e",
    lang: "en-IN",
    icons: [
      { src: "/icon.png", sizes: "any", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
