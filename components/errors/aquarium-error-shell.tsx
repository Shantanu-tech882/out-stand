"use client";

import { useState, type ReactNode } from "react";
import { APP_NAME } from "@smartstudy/shared";
import { BrandLogo } from "@/components/ui/brand-logo";
import {
  AquariumCanvas,
  type AquariumLightingMode,
} from "@/components/errors/aquarium-canvas";

export type ErrorBadgeTone = "indigo" | "amber" | "emerald" | "rose";

export interface ErrorShellAction {
  label: string;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary";
}

export interface ErrorShellQuickLink {
  label: string;
  href: string;
}

export interface AquariumErrorShellProps {
  badge: string;
  badgeTone?: ErrorBadgeTone;
  title: string;
  description: string;
  digest?: string | null;
  actions?: ErrorShellAction[];
  quickLinks?: ErrorShellQuickLink[];
  defaultLighting?: AquariumLightingMode;
  extraContent?: ReactNode;
}

const BADGE_STYLES: Record<
  ErrorBadgeTone,
  { bg: string; border: string; color: string; dot: string }
> = {
  indigo: {
    bg: "rgba(99, 102, 241, 0.16)",
    border: "rgba(129, 140, 248, 0.35)",
    color: "#c7d2fe",
    dot: "#818cf8",
  },
  amber: {
    bg: "rgba(245, 158, 11, 0.15)",
    border: "rgba(251, 191, 36, 0.35)",
    color: "#fde68a",
    dot: "#f59e0b",
  },
  emerald: {
    bg: "rgba(16, 185, 129, 0.16)",
    border: "rgba(52, 211, 153, 0.4)",
    color: "#a7f3d0",
    dot: "#10b981",
  },
  rose: {
    bg: "rgba(244, 63, 94, 0.16)",
    border: "rgba(251, 113, 133, 0.38)",
    color: "#fecdd3",
    dot: "#f43f5e",
  },
};

export function AquariumErrorShell({
  badge,
  badgeTone = "indigo",
  title,
  description,
  digest,
  actions = [],
  quickLinks = [],
  defaultLighting = "midnight",
  extraContent,
}: AquariumErrorShellProps) {
  const [cardHidden, setCardHidden] = useState(false);
  const tone = BADGE_STYLES[badgeTone];

  return (
    <div
      className="fixed inset-0 z-50"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        overflow: "hidden",
        color: "#f8fafc",
        fontFamily:
          "var(--font-hanken-grotesk), system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      <AquariumCanvas defaultLighting={defaultLighting} />

      {/* Interactive overlay layer: pointer-events-none so surrounding water & fish remain interactive */}
      <div
        className="pointer-events-none"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 20,
          boxSizing: "border-box",
          pointerEvents: "none",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          padding: "max(24px, env(safe-area-inset-top, 0px) + 16px) max(16px, env(safe-area-inset-right, 0px)) max(112px, env(safe-area-inset-bottom, 0px) + 96px) max(16px, env(safe-area-inset-left, 0px))",
          overflowY: "auto",
          overflowX: "hidden",
        }}
      >
        {cardHidden ? (
          <button
            type="button"
            onClick={() => setCardHidden(false)}
            className="pointer-events-auto"
            style={{
              pointerEvents: "auto",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 14px",
              borderRadius: 9999,
              backgroundColor: "rgba(13, 17, 23, 0.92)",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              color: "#e2e8f0",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              touchAction: "manipulation",
              boxShadow: "0 10px 28px rgba(0, 0, 0, 0.45)",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: 9999,
                backgroundColor: tone.dot,
              }}
            />
            Show Notice ({badge})
          </button>
        ) : (
          <section
            role="region"
            aria-label={title}
            className="pointer-events-auto"
            style={{
              pointerEvents: "auto",
              boxSizing: "border-box",
              width: "100%",
              maxWidth: "min(480px, 100%)",
              minWidth: 0,
              borderRadius: 20,
              backgroundColor: "rgba(13, 17, 23, 0.9)",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              boxShadow:
                "0 24px 60px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(99, 102, 241, 0.12)",
              padding: "20px 20px",
              textAlign: "left",
              overflowWrap: "anywhere",
            }}
          >
            {/* Brand + Status + Hide/Play toggle */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
                marginBottom: 16,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <BrandLogo
                  variant="boxed"
                  size={28}
                  boxClassName="rounded-xl p-1.5 shadow-sm ring-1 ring-white/10"
                />
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#f8fafc",
                  }}
                >
                  {APP_NAME}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 10px",
                    borderRadius: 9999,
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    backgroundColor: tone.bg,
                    border: `1px solid ${tone.border}`,
                    color: tone.color,
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 9999,
                      backgroundColor: tone.dot,
                    }}
                  />
                  {badge}
                </span>

                <button
                  type="button"
                  onClick={() => setCardHidden(true)}
                  style={{
                    padding: "4px 9px",
                    borderRadius: 8,
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    backgroundColor: "rgba(255, 255, 255, 0.05)",
                    color: "#94a3b8",
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Hide Card / Play with Tank
                </button>
              </div>
            </div>

            <h1
              style={{
                margin: "0 0 8px",
                fontSize: "clamp(19px, 5.2vw, 22px)",
                lineHeight: 1.25,
                fontWeight: 700,
                color: "#ffffff",
                letterSpacing: "-0.015em",
              }}
            >
              {title}
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: 1.6,
                color: "#cbd5e1",
              }}
            >
              {description}
            </p>

            {digest ? (
              <div
                style={{
                  marginTop: 12,
                  display: "inline-block",
                  padding: "4px 10px",
                  borderRadius: 8,
                  backgroundColor: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  fontSize: 11,
                  color: "#94a3b8",
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, monospace",
                }}
              >
                Reference ID: {digest}
              </div>
            ) : null}

            {extraContent ? (
              <div style={{ marginTop: 12 }}>{extraContent}</div>
            ) : null}

            {actions.length > 0 ? (
              <div
                style={{
                  marginTop: 18,
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                {actions.map((action, idx) => {
                  const isPrimary =
                    action.variant === "primary" ||
                    (action.variant === undefined && idx === 0);

                  const sharedStyle: React.CSSProperties = isPrimary
                    ? {
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "11px 16px",
                        minHeight: 44,
                        borderRadius: 11,
                        fontSize: 13,
                        fontWeight: 600,
                        textDecoration: "none",
                        cursor: "pointer",
                        touchAction: "manipulation",
                        border: "none",
                        background:
                          "linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)",
                        color: "#ffffff",
                        boxShadow: "0 8px 20px rgba(79, 70, 229, 0.35)",
                      }
                    : {
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "11px 16px",
                        minHeight: 44,
                        borderRadius: 11,
                        fontSize: 13,
                        fontWeight: 600,
                        textDecoration: "none",
                        cursor: "pointer",
                        touchAction: "manipulation",
                        border: "1px solid rgba(255, 255, 255, 0.14)",
                        backgroundColor: "rgba(255, 255, 255, 0.06)",
                        color: "#e2e8f0",
                      };

                  if (action.href) {
                    return (
                      <a
                        key={`${action.label}-${idx}`}
                        href={action.href}
                        style={sharedStyle}
                      >
                        {action.label}
                      </a>
                    );
                  }

                  return (
                    <button
                      key={`${action.label}-${idx}`}
                      type="button"
                      onClick={action.onClick}
                      style={sharedStyle}
                    >
                      {action.label}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {quickLinks.length > 0 ? (
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 12,
                  borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 12,
                  fontSize: 12,
                  color: "#94a3b8",
                }}
              >
                <span>Quick links:</span>
                {quickLinks.map((ql) => (
                  <a
                    key={ql.href}
                    href={ql.href}
                    style={{
                      color: "#a5b4fc",
                      textDecoration: "none",
                      fontWeight: 500,
                    }}
                  >
                    {ql.label}
                  </a>
                ))}
              </div>
            ) : null}
          </section>
        )}
      </div>
    </div>
  );
}
