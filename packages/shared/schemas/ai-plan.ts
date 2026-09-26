import { z } from "zod";

export const aiTaskSchema = z.object({
  topicId: z.string().optional().nullable(),
  subjectId: z.string().optional().nullable(),
  subjectName: z.string().min(1, "Subject name is required"),
  title: z.string().min(1, "Task title is required"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  day: z.enum(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]),
  durationMinutes: z
    .number()
    .min(15, "Minimum task duration is 15 minutes")
    .max(360, "Maximum single task duration is 360 minutes"),
  priority: z.enum(["HIGH", "MEDIUM", "REVIEW"]),
  taskType: z.enum(["STUDY", "PRACTICE", "REVIEW"]).default("STUDY"),
  reason: z.string().optional().nullable(),
});

export type AITaskInput = z.infer<typeof aiTaskSchema>;

export const aiPlanSchema = z.object({
  summary: z.string().min(5, "Plan summary must be at least 5 characters"),
  tasks: z
    .array(aiTaskSchema)
    .min(1, "AI generated plan must include at least one study task"),
});

export type AIPlanResponse = z.infer<typeof aiPlanSchema>;
