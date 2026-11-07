/**
 * services/subject-service.ts
 *
 * Subject API service for SmartStudy Mobile.
 */

import { apiClient } from "../lib/api/client";
import type { SubjectItem } from "../types";

export const subjectService = {
  async getSubjects(): Promise<SubjectItem[]> {
    const response = await apiClient.get<SubjectItem[]>("/api/subjects");
    return response || [];
  },
};
