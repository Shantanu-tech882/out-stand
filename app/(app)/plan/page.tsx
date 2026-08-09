import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const MOCK_DAYS = [
  {
    day: "MON",
    date: "Aug 12",
    tasks: [
      {
        subject: "Data Structures",
        title: "Linked Lists",
        duration: "45m",
        color: "bg-primary",
      },
      {
        subject: "Math",
        title: "Probability",
        duration: "30m",
        color: "bg-warning",
      },
      {
        subject: "Computer Science",
        title: "Python Functions",
        duration: "60m",
        completed: true,
      },
    ],
  },
  {
    day: "TUE",
    date: "Aug 13",
    tasks: [
      {
        subject: "History",
        title: "World War II",
        duration: "120m",
        color: "bg-destructive",
      },
      {
        subject: "Data Structures",
        title: "Trees & Graphs",
        duration: "60m",
        color: "bg-primary",
      },
    ],
  },
  {
    day: "WED",
    date: "Aug 14",
    restDay: true,
  },
];

export default function PlanPage() {
  return (
    <>
      <PageHeader title="Aug 12 - Aug 18">
        <Button variant="secondary">
          <span className="material-symbols-outlined text-[18px]">
            autorenew
          </span>
          Regenerate Plan
        </Button>
        <Button>
          <span className="material-symbols-outlined text-[18px]">
            edit_calendar
          </span>
          Reschedule
        </Button>
      </PageHeader>

      <p className="text-body-md text-muted-foreground flex items-center mb-xl -mt-lg">
        <span className="material-symbols-outlined text-[18px] mr-1">
          schedule
        </span>
        14h 30m planned this week across 4 subjects.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
        {MOCK_DAYS.map((day) => (
          <div key={day.day} className="flex flex-col gap-md">
            <div className="flex justify-between items-center border-b border-border pb-2 mb-1">
              <h3 className="text-label-md text-foreground">{day.day}</h3>
              <span className="text-body-sm text-muted-foreground">
                {day.date}
              </span>
            </div>

            {day.restDay ? (
              <Card className="p-md border-dashed border-2 flex flex-col items-center justify-center text-center py-xl">
                <span className="material-symbols-outlined text-muted-foreground text-[48px] mb-2">
                  self_improvement
                </span>
                <h4 className="text-body-md font-semibold text-muted-foreground mb-1">
                  Rest Day
                </h4>
                <p className="text-body-sm text-muted-foreground">
                  Take a break to recharge.
                </p>
                <button className="mt-md text-label-sm text-primary hover:underline flex items-center">
                  <span className="material-symbols-outlined text-[14px] mr-1">
                    add
                  </span>
                  Add Task
                </button>
              </Card>
            ) : (
              day.tasks?.map((task, i) => (
                <Card
                  key={i}
                  className={`p-md transition-transform hover:-translate-y-1 duration-200 group relative overflow-hidden ${
                    task.completed ? "opacity-60" : ""
                  }`}
                >
                  {!task.completed && task.color && (
                    <div
                      className={`absolute left-0 top-0 bottom-0 w-1 ${task.color} rounded-l-lg opacity-50 group-hover:opacity-100 transition-opacity`}
                    />
                  )}
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-label-sm px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                      {task.subject}
                    </span>
                    {task.completed ? (
                      <span
                        className="material-symbols-outlined text-primary text-[18px]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        check_circle
                      </span>
                    ) : (
                      <span className="material-symbols-outlined text-muted-foreground text-[18px] cursor-pointer hover:text-primary">
                        more_horiz
                      </span>
                    )}
                  </div>
                  <h4
                    className={`text-body-md font-semibold mb-1 ${
                      task.completed
                        ? "text-muted-foreground line-through decoration-border"
                        : "text-foreground"
                    }`}
                  >
                    {task.title}
                  </h4>
                  <div
                    className={`flex items-center text-body-sm ${
                      task.completed
                        ? "text-muted-foreground/60"
                        : "text-muted-foreground"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px] mr-1">
                      timer
                    </span>
                    {task.duration}
                  </div>
                </Card>
              ))
            )}
          </div>
        ))}
      </div>
    </>
  );
}
