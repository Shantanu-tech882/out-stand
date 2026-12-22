import { ImageResponse } from "next/og";

export const alt = "OUT-STAND — Personalized Study Planner";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const BROKEN_O_PATH = "M 380 231 A 128 128 0 1 1 282 133";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0B0D12",
          backgroundImage:
            "radial-gradient(circle at 50% 0%, rgba(79, 107, 255, 0.22) 0%, rgba(11, 13, 18, 0) 60%), radial-gradient(circle at 85% 90%, rgba(34, 211, 238, 0.14) 0%, rgba(11, 13, 18, 0) 50%)",
          color: "#F5F7FA",
          fontFamily: "system-ui, -apple-system, sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 32,
            borderRadius: 28,
            border: "1px solid rgba(255, 255, 255, 0.08)",
            backgroundColor: "rgba(21, 25, 34, 0.45)",
            display: "flex",
          }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
            position: "relative",
          }}
        >
          {/* Dark-native Soft-Terminal Glow "O" monogram matching public/logo.svg */}
          <div
            style={{
              width: 140,
              height: 140,
              borderRadius: 32,
              backgroundColor: "#0B0D12",
              backgroundImage:
                "radial-gradient(circle at 50% 46%, #161B2A 0%, #0B0D12 100%)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow:
                "0 20px 60px rgba(79, 107, 255, 0.24), 0 0 36px rgba(34, 211, 238, 0.12)",
              overflow: "hidden",
            }}
          >
            <svg
              width="140"
              height="140"
              viewBox="0 0 512 512"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient
                  id="og-bar-grad"
                  gradientUnits="userSpaceOnUse"
                  x1="255"
                  y1="258"
                  x2="385"
                  y2="128"
                >
                  <stop offset="0%" stopColor="#4F6BFF" />
                  <stop offset="50%" stopColor="#3898FF" />
                  <stop offset="100%" stopColor="#22D3EE" />
                </linearGradient>
              </defs>
              <path
                d={BROKEN_O_PATH}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="44"
                strokeLinecap="round"
              />
              {/* Layered translucent strokes replicate soft terminal glow safely in Satori */}
              <line
                x1="255"
                y1="258"
                x2="385"
                y2="128"
                stroke="url(#og-bar-grad)"
                strokeWidth="84"
                strokeLinecap="round"
                opacity="0.14"
              />
              <line
                x1="255"
                y1="258"
                x2="385"
                y2="128"
                stroke="url(#og-bar-grad)"
                strokeWidth="62"
                strokeLinecap="round"
                opacity="0.28"
              />
              <line
                x1="255"
                y1="258"
                x2="385"
                y2="128"
                stroke="url(#og-bar-grad)"
                strokeWidth="44"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                fontSize: 76,
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "#F5F7FA",
                lineHeight: 1.05,
                display: "flex",
              }}
            >
              OUT-STAND
            </div>

            <div
              style={{
                width: 72,
                height: 4,
                borderRadius: 999,
                backgroundImage:
                  "linear-gradient(90deg, #4F6BFF 0%, #3898FF 50%, #22D3EE 100%)",
                display: "flex",
              }}
            />

            <div
              style={{
                fontSize: 30,
                fontWeight: 500,
                color: "#A7AFBF",
                letterSpacing: "0.01em",
                marginTop: 4,
                display: "flex",
              }}
            >
              Personalized Study Planner
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
