import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

const MOCK_SUBJECTS_MASTERY = [
  { name: "Biology", icon: "biotech", color: "#a78bfa", progress: 92 },
  { name: "Computer Science", icon: "code", color: "#60a5fa", progress: 85 },
  { name: "Literature", icon: "menu_book", color: "#f472b6", progress: 78 },
  { name: "Mathematics", icon: "calculate", color: "#fbbf24", progress: 64 },
];

const MOCK_FOCUS_AREAS = [
  {
    subject: "Physics",
    icon: "science",
    description:
      "Thermodynamics concepts require review. Quiz scores below average.",
    priority: "high" as const,
    iconBg: "bg-destructive-container/20",
    iconColor: "text-destructive",
  },
  {
    subject: "History",
    icon: "history_edu",
    description:
      "Industrial Revolution timeline events need solidification before finals.",
    priority: "high" as const,
    iconBg: "bg-warning/10",
    iconColor: "text-warning",
  },
  {
    subject: "Math",
    icon: "functions",
    description:
      "Complex Integrals practice set scheduled for tomorrow. Preparedness check.",
    priority: "review" as const,
    iconBg: "bg-secondary/10",
    iconColor: "text-secondary",
  },
];

export default function ProgressPage() {
  return (
    <>
      <PageHeader
        title="Progress Analytics"
        description="A clear view of your learning trajectory and focus areas."
      />

      {/* Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Overall Journey Ring */}
        <Card className="md:col-span-4 p-6 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--primary-muted),transparent)] opacity-20 pointer-events-none" />
          <h3 className="text-label-md text-muted-foreground self-start w-full border-b border-border pb-4 mb-6">
            Overall Journey
          </h3>
          <div className="relative w-48 h-48 flex items-center justify-center mb-4">
            <svg
              className="w-full h-full transform -rotate-90"
              viewBox="0 0 36 36"
            >
              <path
                className="text-surface-2"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className="text-primary"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeDasharray="73, 100"
                strokeLinecap="round"
                strokeWidth="3"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-display text-foreground">
                73
                <span className="text-2xl text-muted-foreground">%</span>
              </span>
              <span className="text-label-sm text-muted-foreground uppercase tracking-wider mt-1">
                Completed
              </span>
            </div>
          </div>
          <div className="flex justify-between w-full mt-4 pt-4 border-t border-border/50">
            <div className="text-center">
              <div className="text-label-sm text-muted-foreground">Target</div>
              <div className="text-label-md text-foreground">Q3 Goals</div>
            </div>
            <div className="text-center">
              <div className="text-label-sm text-muted-foreground">Trend</div>
              <div className="text-label-md text-success flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">
                  trending_up
                </span>
                +5%
              </div>
            </div>
          </div>
        </Card>

        {/* Rhythm of Focus */}
        <Card className="md:col-span-8 p-6 flex flex-col">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
            <h3 className="text-label-md text-muted-foreground">
              Rhythm of Focus
            </h3>
            <div className="flex items-center gap-2 text-muted-foreground text-label-sm">
              <span className="w-3 h-3 rounded-sm bg-primary inline-block" />{" "}
              Deep Work
              <span className="w-3 h-3 rounded-sm bg-surface-2 border border-border inline-block ml-3" />{" "}
              Review
            </div>
          </div>
          <div className="flex-1 flex items-end justify-between gap-2 h-64 mt-4">
            {[
              { day: "M", deep: 60, review: 25 },
              { day: "T", deep: 80, review: 20 },
              { day: "W", deep: 45, review: 30 },
              { day: "T", deep: 55, review: 25 },
              { day: "F", deep: 85, review: 15 },
              { day: "S", deep: 20, review: 10 },
              { day: "S", deep: 30, review: 20 },
            ].map((bar, i) => (
              <div
                key={i}
                className="flex flex-col items-center flex-1 h-full justify-end"
              >
                <div className="w-full max-w-[40px] flex flex-col gap-1 justify-end h-full">
                  <div
                    className="w-full bg-primary rounded-t-sm"
                    style={{ height: `${bar.deep}%` }}
                  />
                  <div
                    className="w-full bg-surface-2 border border-border rounded-sm"
                    style={{ height: `${bar.review}%` }}
                  />
                </div>
                <span className="text-label-sm text-muted-foreground mt-2">
                  {bar.day}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Areas for Focus */}
        <Card className="md:col-span-6 p-6">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-4">
            <h3 className="text-label-md text-muted-foreground">
              Areas for Focus
            </h3>
            <button className="text-primary hover:text-foreground transition-colors text-label-sm flex items-center gap-1">
              View Details
              <span className="material-symbols-outlined text-[16px]">
                arrow_forward
              </span>
            </button>
          </div>
          <ul className="space-y-3">
            {MOCK_FOCUS_AREAS.map((area) => (
              <li
                key={area.subject}
                className="bg-accent border border-border rounded-lg p-4 flex items-start gap-4 hover:border-primary transition-colors cursor-pointer group"
              >
                <div
                  className={`w-10 h-10 rounded ${area.iconBg} flex items-center justify-center ${area.iconColor} mt-1 shrink-0`}
                >
                  <span className="material-symbols-outlined">
                    {area.icon}
                  </span>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="text-label-md text-foreground group-hover:text-primary transition-colors">
                      {area.subject}
                    </h4>
                    <Badge variant={area.priority}>
                      {area.priority === "high"
                        ? "High Priority"
                        : "Review"}
                    </Badge>
                  </div>
                  <p className="text-body-sm text-muted-foreground">
                    {area.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {/* Subject Mastery */}
        <Card className="md:col-span-6 p-6">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
            <h3 className="text-label-md text-muted-foreground">
              Subject Mastery
            </h3>
            <span className="material-symbols-outlined text-muted-foreground text-[20px]">
              leaderboard
            </span>
          </div>
          <div className="space-y-6">
            {MOCK_SUBJECTS_MASTERY.map((subject) => (
              <div key={subject.name}>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-label-md text-foreground flex items-center gap-2">
                    <span
                      className="material-symbols-outlined text-[16px]"
                      style={{ color: subject.color }}
                    >
                      {subject.icon}
                    </span>
                    {subject.name}
                  </span>
                  <span className="text-label-md text-foreground">
                    {subject.progress}%
                  </span>
                </div>
                <Progress value={subject.progress} size="md" />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
