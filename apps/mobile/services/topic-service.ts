/**
 * services/topic-service.ts
 *
 * Topic API service for SmartStudy Mobile.
 * Connects with Next.js /api/topics endpoints.
 */

import { apiClient } from "../lib/api/client";
import type { TopicItem } from "../types";

export interface CreateTopicInput {
  subjectId: string;
  name: string;
  confidence?: number;
}

/**
 * Input for updating topic attributes.
 * Topic status mapping:
 * - PENDING   → In Progress
 * - WEAK      → Needs Review
 * - COMPLETED → Completed
 */
export interface UpdateTopicInput {
  confidence?: number;
  status?: "PENDING" | "WEAK" | "COMPLETED" | string;
}

export const topicService = {
  /**
   * Create a new syllabus topic under a subject.
   */
  async createTopic(data: CreateTopicInput): Promise<TopicItem> {
    const payload = {
      subjectId: data.subjectId,
      name: data.name.trim(),
      confidence: data.confidence ?? 3,
    };

    const response = await apiClient.post<TopicItem>("/api/topics", payload);
    if (!response) {
      throw new Error("Failed to create topic");
    }
    return response;
  },

  /**
   * Update a topic's confidence rating (1-5) or status (PENDING/WEAK/COMPLETED).
   * Note: Backend automatically preserves COMPLETED status when confidence is updated.
   */
  async updateTopic(id: string, data: UpdateTopicInput): Promise<TopicItem> {
    const payload: { id: string; confidence?: number; status?: string } = {
      id,
    };

    if (data.confidence !== undefined) {
      payload.confidence = data.confidence;
    }

    if (data.status !== undefined) {
      payload.status = data.status;
    }

    const response = await apiClient.patch<TopicItem>("/api/topics", payload);
    if (!response) {
      throw new Error("Failed to update topic");
    }
    return response;
  },

  /**
   * Delete a topic by ID.
   */
  async deleteTopic(id: string): Promise<{ success: boolean }> {
    const response = await apiClient.delete<{ success: boolean }>(
      `/api/topics?id=${encodeURIComponent(id)}`
    );
    return response || { success: true };
  },
};

