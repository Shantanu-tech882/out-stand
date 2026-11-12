/**
 * app/flashcards/index.tsx
 *
 * AI Flashcards Deck Library Screen for SmartStudy Mobile.
 * Full deck management: list decks, due review stats, AI generator, and manual creation.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";
import { flashcardService } from "../../services/flashcard-service";
import { subjectService } from "../../services/subject-service";
import { DeckCard } from "../../components/flashcards/DeckCard";
import { DeckEmptyState } from "../../components/flashcards/DeckEmptyState";
import { CreateDeckModal } from "../../components/flashcards/CreateDeckModal";
import { GenerateDeckModal } from "../../components/flashcards/GenerateDeckModal";
import { ConfirmDeleteModal } from "../../components/common/ConfirmDeleteModal";
import type { FlashcardDeckItem, SubjectItem, CreateDeckInput, GenerateDeckInput } from "../../types";

export default function FlashcardsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [decks, setDecks] = useState<FlashcardDeckItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deckToDelete, setDeckToDelete] = useState<FlashcardDeckItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // 15-second loading watchdog timer
  const watchdogTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    // Arm 15s watchdog
    if (watchdogTimer.current) clearTimeout(watchdogTimer.current);
    watchdogTimer.current = setTimeout(() => {
      setLoading(false);
      setRefreshing(false);
      setError("Loading took longer than expected. Please check your network and retry.");
    }, 15000);

    try {
      const [fetchedDecks, fetchedSubjects] = await Promise.all([
        flashcardService.getDecks(),
        subjectService.getSubjects().catch(() => []),
      ]);

      setDecks(fetchedDecks);
      setSubjects(fetchedSubjects);
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Failed to load flashcard decks.");
    } finally {
      if (watchdogTimer.current) clearTimeout(watchdogTimer.current);
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    return () => {
      if (watchdogTimer.current) clearTimeout(watchdogTimer.current);
    };
  }, [loadData]);

  const handleStudyDeck = (deck: FlashcardDeckItem) => {
    router.push(`/flashcards/${deck.id}` as any);
  };

  const handleCreateManualDeck = async (data: CreateDeckInput) => {
    const created = await flashcardService.createDeck(data);
    setDecks((prev) => [created, ...prev]);
  };

  const handleGenerateAIDeck = async (data: GenerateDeckInput) => {
    const generated = await flashcardService.generateDeck(data);
    setDecks((prev) => [generated, ...prev]);
    // Optionally open the generated deck immediately for study
    router.push(`/flashcards/${generated.id}` as any);
  };

  const handleConfirmDelete = async () => {
    if (!deckToDelete) return;
    try {
      setDeleting(true);
      await flashcardService.deleteDeck(deckToDelete.id);
      setDecks((prev) => prev.filter((d) => d.id !== deckToDelete.id));
      setDeckToDelete(null);
    } catch (err: any) {
      alert(err?.message || "Failed to delete flashcard deck.");
    } finally {
      setDeleting(false);
    }
  };

  // Compute aggregate statistics
  const totalDecks = decks.length;
  const totalCards = decks.reduce((acc, d) => acc + (d.cards?.length || 0), 0);
  const now = new Date();
  const totalDueCards = decks.reduce((acc, d) => {
    const dueInDeck = (d.cards || []).filter((c) => {
      if (c.reviewStage === 0) return true;
      if (!c.nextReviewAt) return false;
      return new Date(c.nextReviewAt) <= now;
    }).length;
    return acc + dueInDeck;
  }, 0);

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View
        style={[
          styles.headerBar,
          {
            paddingTop: Math.max(insets.top, spacing.md),
            paddingHorizontal: layout.screenPadding,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>AI Flashcards</Text>
          <Text style={styles.headerSubtitle}>Spaced Repetition Decks</Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => setIsCreateOpen(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.headerActionText}>➕</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerActionBtn, styles.headerActionAiBtn]}
            onPress={() => setIsGenerateOpen(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.headerActionAiText}>✨</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Body */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your study decks...</Text>
        </View>
      ) : error ? (
        <View style={[styles.centerContainer, { paddingHorizontal: layout.screenPadding }]}>
          <View style={styles.errorCard}>
            <Text style={styles.errorIcon}>⚠️</Text>
            <Text style={styles.errorTitle}>Unable to load flashcards</Text>
            <Text style={styles.errorMessage}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => loadData()}
              activeOpacity={0.8}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          data={decks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <DeckCard
              deck={item}
              onStudy={handleStudyDeck}
              onDelete={setDeckToDelete}
            />
          )}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingHorizontal: layout.screenPadding,
              paddingBottom: Math.max(insets.bottom, 24) + 40,
            },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            totalDecks > 0 ? (
              <View style={styles.statsCard}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{totalDecks}</Text>
                  <Text style={styles.statLabel}>Decks</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{totalCards}</Text>
                  <Text style={styles.statLabel}>Cards</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text
                    style={[
                      styles.statValue,
                      totalDueCards > 0 && styles.statValueDue,
                    ]}
                  >
                    {totalDueCards}
                  </Text>
                  <Text style={styles.statLabel}>Due Today</Text>
                </View>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <DeckEmptyState
              onGenerate={() => setIsGenerateOpen(true)}
              onCreateManual={() => setIsCreateOpen(true)}
            />
          }
        />
      )}

      {/* Manual Creation Modal */}
      <CreateDeckModal
        visible={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateManualDeck}
        subjects={subjects}
      />

      {/* AI Deck Generation Modal */}
      <GenerateDeckModal
        visible={isGenerateOpen}
        onClose={() => setIsGenerateOpen(false)}
        onSubmit={handleGenerateAIDeck}
        subjects={subjects}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        visible={Boolean(deckToDelete)}
        title="Delete Flashcard Deck?"
        message={`Are you sure you want to delete "${deckToDelete?.title}"? All cards in this deck will be permanently removed.`}
        confirmText="Delete Deck"
        cancelText="Cancel"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setDeckToDelete(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.md,
  },
  backButton: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: borderRadius.md,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  backIcon: {
    fontSize: 24,
    color: colors.primary,
    lineHeight: 28,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  headerActionText: {
    fontSize: 14,
  },
  headerActionAiBtn: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  headerActionAiText: {
    fontSize: 14,
  },
  listContent: {
    paddingTop: spacing.md,
  },
  statsCard: {
    flexDirection: "row",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
    alignItems: "center",
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: "700",
  },
  statValueDue: {
    color: colors.warning,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  errorCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
    maxWidth: 380,
    width: "100%",
  },
  errorIcon: {
    fontSize: 32,
    marginBottom: spacing.sm,
  },
  errorTitle: {
    ...typography.heading3,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  errorMessage: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: spacing.lg,
    lineHeight: 18,
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xl,
  },
  retryButtonText: {
    ...typography.button,
    color: "#ffffff",
    fontWeight: "700",
  },
});
