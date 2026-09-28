/**
 * services/subject-service.ts
 *
 * Subject service for SmartStudy Mobile, consuming the existing Next.js backend API
 * and sharing contracts from @smartstudy/shared.
 */

import { apiClient } from "../lib/api/client";
import type { SubjectItem } from "../types";

export interface SubjectsApiResponse {
  subjects: SubjectItem[];
}

export const subjectService = {
  /**
   * Fetch all active subjects for the authenticated student.
   * Invokes GET /api/subjects with Authorization: Bearer <JWT>.
   */
  async getSubjects(): Promise<SubjectItem[]> {
    const response = await apiClient.get<SubjectsApiResponse>("/api/subjects");
    return response?.subjects || [];
  },
};
