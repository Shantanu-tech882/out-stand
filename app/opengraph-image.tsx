import { ImageResponse } from "next/og";

export const alt = "OUT-STAND — Personalized Study Planner";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const BRAIN_PATHS = [
  "M 50 15 L 50 82",
  "M 50 15 C 46 9 35 9 30 15 C 23 16 19 22 21 28 C 13 30 11 38 14 44 C 9 49 10 57 15 61 C 12 68 17 77 25 80 C 29 89 44 90 50 82",
  "M 50 15 C 54 9 65 9 70 15 C 77 16 81 22 79 28 C 87 30 89 38 86 44 C 91 49 90 57 85 61 C 88 68 83 77 75 80 C 71 89 56 90 50 82",
  "M 31 16 C 34 20 37 22 40 22",
  "M 69 16 C 66 20 63 22 60 22",
  "M 50 32 C 47 29 44 29 42 29",
  "M 50 37 C 53 34 56 34 58 34",
  "M 22 29 C 29 30 35 34 36 39",
  "M 78 29 C 71 30 65 34 64 39",
  "M 22 41 C 23 51 33 55 41 48",
  "M 33 52 C 31 56 26 59 22 59",
  "M 78 41 C 77 51 67 55 59 48",
  "M 67 52 C 69 56 74 59 78 59",
  "M 40 62 C 33 65 29 70 28 73",
  "M 31 70 C 35 72 38 75 39 79",
  "M 60 62 C 67 65 71 70 72 73",
  "M 69 70 C 65 72 62 75 61 79",
  "M 50 75 C 53 71 56 69 58 69",
];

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
            "radial-gradient(circle at 50% 0%, rgba(79, 107, 255, 0.22) 0%, rgba(11, 13, 18, 0) 60%), radial-gradient(circle at 85% 90%, rgba(37, 99, 235, 0.14) 0%, rgba(11, 13, 18, 0) 50%)",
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
          {/* White rounded-box brand mark matching app/icon.svg */}
          <div
            style={{
              width: 128,
              height: 128,
              borderRadius: 28,
              backgroundColor: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 20px 60px rgba(79, 107, 255, 0.28)",
            }}
          >
            <svg
              width="92"
              height="92"
              viewBox="0 0 100 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient
                  id="og-brain-grad"
                  gradientUnits="userSpaceOnUse"
                  x1="15"
                  y1="15"
                  x2="85"
                  y2="85"
                >
                  <stop offset="0%" stopColor="#4338ca" />
                  <stop offset="55%" stopColor="#4f46e5" />
                  <stop offset="100%" stopColor="#2563eb" />
                </linearGradient>
              </defs>
              {BRAIN_PATHS.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke="url(#og-brain-grad)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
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
                  "linear-gradient(90deg, #4338ca 0%, #4F6BFF 55%, #2563eb 100%)",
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
