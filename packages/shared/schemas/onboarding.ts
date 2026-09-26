import { z } from "zod";

export const profileStepSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters."),
  university: z.string().min(2, "College/University is required."),
});

export type ProfileStepInput = z.infer<typeof profileStepSchema>;

export const subjectInputSchema = z.object({
  name: z.string().min(2, "Subject name is required."),
  examDate: z.string().min(1, "Exam date is required."),
});

export const subjectsStepSchema = z.object({
  subjects: z
    .array(subjectInputSchema)
    .min(1, "Please add at least one subject to continue."),
});

export type SubjectsStepInput = z.infer<typeof subjectsStepSchema>;

export const topicInputSchema = z.object({
  name: z.string().min(2, "Topic name is required."),
  confidence: z.number().min(1).max(5),
});

export const subjectTopicsSchema = z.object({
  subjectName: z.string(),
  topics: z.array(topicInputSchema),
});

export const confidenceStepSchema = z.object({
  subjectTopics: z.array(subjectTopicsSchema),
});

export type ConfidenceStepInput = z.infer<typeof confidenceStepSchema>;

export const scheduleStepSchema = z.object({
  weekdayMinutes: z.number().min(15, "Minimum 15 minutes required.").max(480),
  weekendMinutes: z.number().min(15, "Minimum 15 minutes required.").max(480),
  preferredPeriod: z.enum([
    "MORNING",
    "AFTERNOON",
    "EVENING",
    "NIGHT",
    "FLEXIBLE",
  ]),
});

export type ScheduleStepInput = z.infer<typeof scheduleStepSchema>;
