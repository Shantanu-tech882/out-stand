"use client";

import { AquariumErrorShell } from "@/components/errors/aquarium-error-shell";

export default function NotFound() {
  const handleGoBack = () => {
    if (typeof window !== "undefined") {
      if (window.history.length > 1) {
        window.history.back();
        return;
      }
      const fallbackLink = document.createElement("a");
      fallbackLink.href = "/dashboard";
      document.body.appendChild(fallbackLink);
      fallbackLink.click();
      fallbackLink.remove();
    }
  };

  return (
    <AquariumErrorShell
      badge="ERROR 404"
      badgeTone="indigo"
      title="This resource drifted out of reach."
      description="The page, subject, note, or quiz you're looking for may have been moved, deleted, or doesn't exist."
      actions={[
        {
          label: "Back to Dashboard",
          href: "/dashboard",
          variant: "primary",
        },
        {
          label: "Go Back",
          onClick: handleGoBack,
          variant: "secondary",
        },
      ]}
      quickLinks={[
        { label: "AI Tutor", href: "/tutor" },
        { label: "Subjects", href: "/subjects" },
        { label: "Notes", href: "/notes" },
      ]}
    />
  );
}
