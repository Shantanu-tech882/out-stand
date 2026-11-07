import { apiClient } from "../lib/api/client";

export interface StudyTask {
  id: string;
  planId: string;
  subjectId: string | null;
  topicId: string | null;
  title: string;
  subjectName: string;
  date: string;
  durationMinutes: number;
  actualMinutes: number;
  priority: string;
  taskType: string;
  reason: string | null;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TasksApiResponse {
  tasks: StudyTask[];
  plan: {
    id: string;
    version: number;
    summary: string | null;
  } | null;
}

export const taskService = {
  async getTasks(date?: string): Promise<TasksApiResponse> {
    const query = date
      ? `?date=${encodeURIComponent(date)}`
      : "";

    const response = await apiClient.get<TasksApiResponse>(
      `/api/tasks${query}`
    );

    return response || { tasks: [], plan: null };
  },

  async setCompleted(id: string, completed: boolean): Promise<StudyTask> {
    const response = await apiClient.patch<StudyTask>("/api/tasks", {
      id,
      completed,
    });

    if (!response) {
      throw new Error("Failed to update study task");
    }

    return response;
  },
};
