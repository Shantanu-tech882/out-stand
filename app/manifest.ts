import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "OUT-STAND",
    short_name: "OUT-STAND",
    description:
      "Personalized AI-powered study planner for school, college, and university students. Organize subjects, build adaptive schedules, and master exams.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0d1117",
    theme_color: "#0d1117",
    categories: ["education", "productivity"],
    shortcuts: [
      {
        name: "AI Tutor",
        short_name: "Tutor",
        description: "Ask syllabus questions and learn step by step",
        url: "/tutor",
        icons: [
          {
            src: "/icon-192.png?v=4",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Study Plan",
        short_name: "Plan",
        description: "Open your weekly adaptive study plan",
        url: "/plan",
        icons: [
          {
            src: "/icon-192.png?v=4",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Focus Timer",
        short_name: "Focus",
        description: "Start a task-linked Pomodoro focus session",
        url: "/focus",
        icons: [
          {
            src: "/icon-192.png?v=4",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
    ],
    screenshots: [
      {
        src: "/pwa/screenshot-mobile.png?v=2",
        sizes: "750x1334",
        type: "image/png",
        form_factor: "narrow",
        label: "OUT-STAND daily study plan and quick tools on mobile",
      },
      {
        src: "/pwa/screenshot-desktop.png?v=2",
        sizes: "1280x720",
        type: "image/png",
        form_factor: "wide",
        label: "OUT-STAND weekly study plan and AI Tutor workspace",
      },
    ],
    icons: [
      {
        src: "/icon.svg?v=4",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-192.png?v=4",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png?v=4",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png?v=4",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
