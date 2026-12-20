/**
 * services/flashcard-service.ts
 *
 * Flashcards API service for SmartStudy Mobile.
 * Connects directly with Next.js /api/flashcards, /api/ai/models, and /api/billing/usage endpoints.
 * All requests are authenticated with Firebase Bearer tokens via apiClient.
 */

import { apiClient } from "../lib/api/client";
import type {
  FlashcardDeckItem,
  FlashcardItem,
  CreateDeckInput,
  GenerateDeckInput,
  AddCardInput,
  EditCardInput,
  CardMutationResponse,
  ReviewCardResponse,
  AIModelItem,
  BillingUsageResponse,
} from "../types";

export const flashcardService = {
  /**
   * Fetch all flashcard decks for the authenticated student, including nested cards.
   */
  async getDecks(): Promise<FlashcardDeckItem[]> {
    const response = await apiClient.get<FlashcardDeckItem[]>("/api/flashcards");
    return response || [];
  },

  /**
   * Fetch a single flashcard deck by its ID from local or remote decks.
   */
  async getDeck(id: string): Promise<FlashcardDeckItem | null> {
    const decks = await this.getDecks();
    return decks.find((d) => d.id === id) || null;
  },

  /**
   * Create a manual empty flashcard deck.
   */
  async createDeck(data: CreateDeckInput): Promise<FlashcardDeckItem> {
    const response = await apiClient.post<FlashcardDeckItem>("/api/flashcards", data);
    if (!response) {
      throw new Error("Failed to create flashcard deck");
    }
    return response;
  },

  /**
   * Delete a flashcard deck by ID (cascades to all cards in the deck).
   */
  async deleteDeck(id: string): Promise<{ success: boolean }> {
    const response = await apiClient.delete<{ success: boolean }>(
      `/api/flashcards?id=${encodeURIComponent(id)}`
    );
    return response || { success: true };
  },

  /**
   * Add a single manual flashcard to an existing deck.
   */
  async addCard(data: AddCardInput): Promise<FlashcardItem> {
    const response = await apiClient.post<CardMutationResponse>(
      "/api/flashcards/cards",
      data
    );
    if (!response?.card) {
      throw new Error("Failed to add flashcard");
    }
    return response.card;
  },

  /**
   * Update question (front) and/or answer (back) of an existing card.
   */
  async updateCard(cardId: string, data: EditCardInput): Promise<FlashcardItem> {
    const response = await apiClient.patch<CardMutationResponse>(
      `/api/flashcards/cards/${encodeURIComponent(cardId)}`,
      data
    );
    if (!response?.card) {
      throw new Error("Failed to update flashcard");
    }
    return response.card;
  },

  /**
   * Delete a single flashcard by ID.
   */
  async deleteCard(cardId: string): Promise<{ success: boolean }> {
    const response = await apiClient.delete<{ success: boolean }>(
      `/api/flashcards/cards/${encodeURIComponent(cardId)}`
    );
    return response || { success: true };
  },

  /**
   * Generate an AI flashcard deck from subject, topic, or source note.
   * If deckId is provided, appends generated cards to the existing deck.
   */
  async generateDeck(data: GenerateDeckInput): Promise<FlashcardDeckItem> {
    const response = await apiClient.post<FlashcardDeckItem>(
      "/api/flashcards/generate",
      data
    );
    if (!response) {
      throw new Error("Failed to generate flashcard deck");
    }
    return response;
  },

  /**
   * Submit recall rating (1: Again, 2: Hard, 3: Good, 4: Easy) for SuperMemo-2 scheduling.
   * Synchronizes spaced repetition progress with any linked topic.
   */
  async reviewCard(
    cardId: string,
    rating: 1 | 2 | 3 | 4
  ): Promise<ReviewCardResponse> {
    const response = await apiClient.post<ReviewCardResponse>(
      "/api/flashcards/review",
      { cardId, rating }
    );
    if (!response) {
      throw new Error("Failed to submit card review");
    }
    return response;
  },

  /**
   * Fetch available AI models with credit costs and authorization status.
   */
  async getAIModels(): Promise<AIModelItem[]> {
    try {
      const response = await apiClient.get<AIModelItem[]>("/api/ai/models");
      return response || [];
    } catch {
      return [];
    }
  },

  /**
   * Fetch user's subscription credit balance for display in generation modal.
   */
  async getBillingUsage(): Promise<BillingUsageResponse | null> {
    try {
      const response = await apiClient.get<BillingUsageResponse>(
        "/api/billing/usage"
      );
      return response || null;
    } catch {
      return null;
    }
  },
};

