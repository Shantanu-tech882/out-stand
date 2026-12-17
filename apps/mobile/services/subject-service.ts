/**
 * services/subject-service.ts
 *
 * Subject API service for SmartStudy Mobile.
 * Connects with Next.js /api/subjects endpoints.
 */

import { apiClient } from "../lib/api/client";
import type { SubjectItem } from "../types";

export interface CreateSubjectInput {
  name: string;
  examDate: string; // ISO date or YYYY-MM-DD
}

export interface UpdateSubjectInput {
  name?: string;
  examDate?: string; // ISO date or YYYY-MM-DD
}

export const subjectService = {
  /**
   * Fetch all enrolled subjects for the authenticated student.
   */
  async getSubjects(): Promise<SubjectItem[]> {
    const response = await apiClient.get<SubjectItem[]>("/api/subjects");
    return response || [];
  },

  /**
   * Fetch a single subject with its topics by ID.
   */
  async getSubject(id: string): Promise<SubjectItem> {
    const response = await apiClient.get<SubjectItem>(`/api/subjects/${id}`);
    if (!response) {
      throw new Error("Subject not found");
    }
    return response;
  },

  /**
   * Create a new subject.
   */
  async createSubject(data: CreateSubjectInput): Promise<SubjectItem> {
    const response = await apiClient.post<SubjectItem>("/api/subjects", data);
    if (!response) {
      throw new Error("Failed to create subject");
    }
    return response;
  },

  /**
   * Update an existing subject's name or exam date.
   */
  async updateSubject(
    id: string,
    data: UpdateSubjectInput
  ): Promise<SubjectItem> {
    const response = await apiClient.patch<SubjectItem>(
      `/api/subjects/${id}`,
      data
    );
    if (!response) {
      throw new Error("Failed to update subject");
    }
    return response;
  },

  /**
   * Delete a subject and cascade delete its topics.
   */
  async deleteSubject(id: string): Promise<{ success: boolean }> {
    const response = await apiClient.delete<{ success: boolean }>(
      `/api/subjects/${id}`
    );
    return response || { success: true };
  },
};
