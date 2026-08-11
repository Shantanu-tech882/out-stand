import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SmartStudy AI — Personalized Study Planner",
    short_name: "SmartStudy AI",
    description:
      "AI-powered study planner for college and university students. Organize subjects, track progress, and optimize your schedule.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0f1319",
    theme_color: "#0f1319",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
