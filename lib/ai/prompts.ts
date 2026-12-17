import {
  UNTRUSTED_CONTENT_SECURITY_RULE,
  wrapUntrustedInput,
} from "./output-validation";

export type PreferredStudyPeriod =
  | "MORNING"
  | "AFTERNOON"
  | "EVENING"
  | "NIGHT"
  | "FLEXIBLE";

export interface StudentSubjectInput {
  id: string;
  name: string;
  examDate: string;
  daysUntilExam: number;
}

export interface StudentTopicInput {
  id: string;
  subjectId: string;
  subjectName: string;
  name: string;
  confidence: number; // 1 to 5
  status: "PENDING" | "WEAK" | "COMPLETED";
}

export interface StudentScheduleInput {
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: PreferredStudyPeriod;
}

export interface PlanningContextInput {
  studentName: string;
  currentDateIso: string;
  subjects: StudentSubjectInput[];
  topics: StudentTopicInput[];
  schedule: StudentScheduleInput;
}

export const SYSTEM_PROMPT = `You are OUT-STAND's core study planning engine for college/university students.
Your job is to analyze a student's curriculum, exam dates, syllabus topics, topic confidence levels, and daily study availability, and produce an optimized 7-day personalized study plan.

CRITICAL INSTRUCTIONS & RULES:
1. OUTPUT FORMAT: Respond ONLY with a valid, raw JSON object matching the requested schema. Do NOT include markdown formatting, code fences (\`\`\`json or \`\`\`), explanatory text, greetings, or notes before or after the JSON.
2. PRIORITIZATION:
   - Give HIGHEST priority (priority: "HIGH", duration: 45m) to topics with confidence 1 or 2, or status "WEAK".
   - Prioritize subjects with exams approaching soonest (lowest daysUntilExam).
   - Assign priority "MEDIUM" (30m) to topics with confidence 3 or status "PENDING".
   - Assign priority "REVIEW" (20m-30m) to topics with confidence 4 or 5.
   - Do NOT spend the entire week on a single subject unless it is the only subject with an imminent exam. Balance tasks across subjects.
3. AVAILABILITY CONSTRAINTS:
   - For Monday through Friday (weekdays), the total sum of durationMinutes for all tasks on any single day MUST NOT exceed the student's weekdayMinutes limit.
   - For Saturday and Sunday (weekends), the total sum of durationMinutes for all tasks on any single day MUST NOT exceed the student's weekendMinutes limit.
   - Spread study tasks across the next 7 days starting from currentDateIso.
4. IDENTIFIERS:
   - Every task MUST include the exact topicId and subjectId provided in the input where available.
   - The "date" field MUST be formatted as "YYYY-MM-DD" for the target day.
   - The "day" field MUST be one of: "MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN".
   - The "taskType" field MUST be one of: "STUDY", "PRACTICE", "REVIEW".
   - The "reason" field should briefly explain why this task was scheduled (e.g. "Low confidence topic (2/5) for upcoming Data Structures exam").
5. ${UNTRUSTED_CONTENT_SECURITY_RULE}`;

export function buildPlanningUserPrompt(context: PlanningContextInput): string {
  const payload = JSON.stringify(
    {
      studentName: context.studentName,
      currentDate: context.currentDateIso,
      availability: {
        weekdayMinutesLimit: context.schedule.weekdayMinutes,
        weekendMinutesLimit: context.schedule.weekendMinutes,
        preferredPeakPeriod: context.schedule.preferredPeriod,
      },
      subjects: context.subjects,
      topics: context.topics,
      jsonResponseFormat: {
        summary: "Comprehensive 2-sentence summary of the weekly strategy.",
        tasks: [
          {
            subjectId: "subject-uuid",
            topicId: "topic-uuid",
            subjectName: "Subject Name",
            title: "Topic Name / Specific Study Objective",
            date: "YYYY-MM-DD",
            day: "MON",
            durationMinutes: 45,
            priority: "HIGH",
            taskType: "STUDY",
            reason: "Brief reason for scheduling",
          },
        ],
      },
    },
    null,
    2
  );
  return wrapUntrustedInput("untrusted_student_curriculum", payload);
}
