/**
 * app/flashcards/[id].tsx
 *
 * Complete Flashcard Deck Experience for SmartStudy Mobile.
 * Provides two synchronized modes:
 * 1. Card List Mode: Full CRUD (Add, Edit, Delete, View all cards, AI generation into this deck).
 * 2. Study Mode: Native 3D perspective flip, SuperMemo-2 rating actions, and in-flight idempotency guards.
 *
 * Empty decks never dead-end: clear CTAs for manual addition and AI generation.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";
import { flashcardService } from "../../services/flashcard-service";
import { subjectService } from "../../services/subject-service";
import { FlashcardReviewCard } from "../../components/flashcards/FlashcardReviewCard";
import { RatingControls } from "../../components/flashcards/RatingControls";
import { CardListItem } from "../../components/flashcards/CardListItem";
import { AddCardModal } from "../../components/flashcards/AddCardModal";
import { EditCardModal } from "../../components/flashcards/EditCardModal";
import { GenerateDeckModal } from "../../components/flashcards/GenerateDeckModal";
import { ConfirmDeleteModal } from "../../components/common/ConfirmDeleteModal";
import type { FlashcardDeckItem, FlashcardItem, GenerateDeckInput, SubjectItem } from "../../types";

type ViewMode = "list" | "study";

export default function FlashcardStudyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [deck, setDeck] = useState<FlashcardDeckItem | null>(null);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // View mode: 'list' (deck management) vs 'study' (spaced repetition)
  const [viewMode, setViewMode] = useState<ViewMode>("list");

  // Active study session state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);

  // Modals state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [cardToEdit, setCardToEdit] = useState<FlashcardItem | null>(null);
  const [cardToDelete, setCardToDelete] = useState<FlashcardItem | null>(null);
  const [deletingCard, setDeletingCard] = useState(false);
  const [generateModalVisible, setGenerateModalVisible] = useState(false);

  // Session idempotency guard: prevents submitting the same card more than once
  const reviewedCardIds = useRef<Set<string>>(new Set());

  // 15-second loading watchdog timer
  const watchdogTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadDeck = useCallback(async (isRefresh = false) => {
    if (!id) return;
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    if (watchdogTimer.current) clearTimeout(watchdogTimer.current);
    watchdogTimer.current = setTimeout(() => {
      setLoading(false);
      setRefreshing(false);
      setError("Loading study deck took longer than expected. Please check your network and retry.");
    }, 15000);

    try {
      const [fetchedDeck, fetchedSubjects] = await Promise.all([
        flashcardService.getDeck(id),
        subjectService.getSubjects().catch(() => []),
      ]);

      if (!fetchedDeck) {
        setError("Flashcard deck not found.");
      } else {
        setDeck(fetchedDeck);
        setSubjects(fetchedSubjects);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load study deck.");
    } finally {
      if (watchdogTimer.current) clearTimeout(watchdogTimer.current);
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    loadDeck();
    return () => {
      if (watchdogTimer.current) clearTimeout(watchdogTimer.current);
    };
  }, [loadDeck]);

  const cards = deck?.cards || [];
  const totalCards = cards.length;

  // Study Session Controls
  const handleStartStudy = () => {
    if (totalCards === 0) return;
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsComplete(false);
    reviewedCardIds.current.clear();
    setReviewError(null);
    setViewMode("study");
  };

  const handleExitStudy = () => {
    if (currentIndex > 0 && !isComplete) {
      Alert.alert(
        "Exit Study Session?",
        "Your completed card reviews have been saved. Unreviewed cards will remain due for review.",
        [
          { text: "Continue Studying", style: "cancel" },
          { text: "Exit to Cards", style: "destructive", onPress: () => setViewMode("list") },
        ]
      );
    } else {
      setViewMode("list");
    }
  };

  const handleRestartStudy = () => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsComplete(false);
    reviewedCardIds.current.clear();
    setReviewError(null);
  };

  const handleRating = async (rating: 1 | 2 | 3 | 4) => {
    if (!deck || isReviewing) return;
    const currentCard = cards[currentIndex];
    if (!currentCard) return;

    // Idempotency check: prevent duplicate submission of the same card in this session
    if (reviewedCardIds.current.has(currentCard.id)) {
      if (currentIndex < cards.length - 1) {
        setCurrentIndex((prev) => prev + 1);
        setIsFlipped(false);
      } else {
        setIsComplete(true);
      }
      return;
    }

    try {
      setIsReviewing(true);
      setReviewError(null);

      // Submit review to server (enforces SM-2 scheduling & +40 XP gamification)
      const reviewRes = await flashcardService.reviewCard(currentCard.id, rating);

      // Update card in local deck state
      if (reviewRes?.card) {
        setDeck((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            cards: prev.cards.map((c) => (c.id === currentCard.id ? reviewRes.card : c)),
          };
        });
      }

      reviewedCardIds.current.add(currentCard.id);

      if (currentIndex < cards.length - 1) {
        setCurrentIndex((prev) => prev + 1);
        setIsFlipped(false);
      } else {
        setIsComplete(true);
      }
    } catch (err: any) {
      setReviewError(err?.message || "Failed to record card review. Tap to retry.");
    } finally {
      setIsReviewing(false);
    }
  };

  // Card Management Callbacks
  const handleCardAdded = (newCard: FlashcardItem) => {
    setDeck((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cards: [...prev.cards, newCard],
      };
    });
  };

  const handleCardUpdated = (updatedCard: FlashcardItem) => {
    setDeck((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cards: prev.cards.map((c) => (c.id === updatedCard.id ? updatedCard : c)),
      };
    });
  };

  const handleConfirmDeleteCard = async () => {
    if (!cardToDelete) return;
    try {
      setDeletingCard(true);
      await flashcardService.deleteCard(cardToDelete.id);
      setDeck((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          cards: prev.cards.filter((c) => c.id !== cardToDelete.id),
        };
      });
      setCardToDelete(null);
    } catch (err: any) {
      alert(err?.message || "Failed to delete card.");
    } finally {
      setDeletingCard(false);
    }
  };

  const handleAIGenerateCards = async (data: GenerateDeckInput) => {
    if (!deck) return;
    const updated = await flashcardService.generateDeck({
      ...data,
      deckId: deck.id,
    });
    setDeck(updated);
    setGenerateModalVisible(false);
  };

  const currentCard = cards[currentIndex];
  const progressPercent = totalCards > 0 ? Math.round(((currentIndex + 1) / totalCards) * 100) : 0;

  // Mastered count
  const masteredCount = cards.filter((c) => c.reviewStage >= 5).length;
  const now = new Date();
  const dueCount = cards.filter((c) => {
    if (c.reviewStage === 0) return true;
    if (!c.nextReviewAt) return false;
    return new Date(c.nextReviewAt) <= now;
  }).length;

  return (
    <View style={styles.container}>
      {/* ──────────────────────────────────────────────────────────── */}
      {/* CARD LIST MODE (Full CRUD & Deck Overview)                  */}
      {/* ──────────────────────────────────────────────────────────── */}
      {viewMode === "list" ? (
        <View style={styles.container}>
          {/* Top Header Bar */}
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
              <Text style={styles.headerTitle} numberOfLines={1}>
                {deck?.title || "Flashcard Deck"}
              </Text>
              <Text style={styles.headerSubtitle}>
                {totalCards} {totalCards === 1 ? "card" : "cards"} • {dueCount} due
              </Text>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerActionBtn}
                onPress={() => setGenerateModalVisible(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.headerActionText}>✨ AI</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.headerActionBtn, styles.headerActionBtnPrimary]}
                onPress={() => setAddModalVisible(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.headerActionTextPrimary}>+ Card</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Body Content */}
          {loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading flashcard deck...</Text>
            </View>
          ) : error ? (
            <View style={[styles.centerContainer, { paddingHorizontal: layout.screenPadding }]}>
              <View style={styles.errorCard}>
                <Text style={styles.errorIcon}>⚠️</Text>
                <Text style={styles.errorTitle}>Error Loading Deck</Text>
                <Text style={styles.errorMessage}>{error}</Text>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={() => loadDeck(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.retryButtonText}>Retry</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <FlatList
              data={cards}
              keyExtractor={(item) => item.id}
              contentContainerStyle={[
                styles.listContent,
                {
                  paddingHorizontal: layout.screenPadding,
                  paddingBottom: Math.max(insets.bottom, 24) + 40,
                },
              ]}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => loadDeck(true)}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                />
              }
              ListHeaderComponent={
                <View style={styles.listHeaderSection}>
                  {/* Deck Stats Snapshot */}
                  <View style={styles.statsCard}>
                    <View style={styles.statCol}>
                      <Text style={styles.statNumber}>{totalCards}</Text>
                      <Text style={styles.statLabel}>Total Cards</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statCol}>
                      <Text style={[styles.statNumber, { color: colors.primary }]}>{dueCount}</Text>
                      <Text style={styles.statLabel}>Due Today</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statCol}>
                      <Text style={[styles.statNumber, { color: "#10b981" }]}>{masteredCount}</Text>
                      <Text style={styles.statLabel}>Mastered</Text>
                    </View>
                  </View>

                  {/* Primary Study Call-to-Action */}
                  {totalCards > 0 && (
                    <TouchableOpacity
                      style={styles.startStudyHeroBtn}
                      onPress={handleStartStudy}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.startStudyHeroIcon}>▶</Text>
                      <View style={styles.startStudyHeroContent}>
                        <Text style={styles.startStudyHeroTitle}>Start Study Session</Text>
                        <Text style={styles.startStudyHeroSubtitle}>
                          {dueCount > 0
                            ? `${dueCount} cards due for recall practice`
                            : "All cards reviewed • Practice anytime"}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}

                  <View style={styles.sectionHeadingRow}>
                    <Text style={styles.sectionHeading}>Deck Cards ({totalCards})</Text>
                  </View>
                </View>
              }
              renderItem={({ item, index }) => (
                <CardListItem
                  card={item}
                  index={index}
                  onEdit={(card) => setCardToEdit(card)}
                  onDelete={(card) => setCardToDelete(card)}
                />
              )}
              ListEmptyComponent={undefined}
              ListFooterComponent={
                totalCards === 0 ? (
                  <View style={styles.emptyCardContainer}>
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyIcon}>📭</Text>
                      <Text style={styles.emptyTitle}>This Deck Has No Cards Yet</Text>
                      <Text style={styles.emptyMessage}>
                        Add question & answer cards manually or generate a targeted set with AI.
                      </Text>

                      <View style={styles.emptyActionButtons}>
                        <TouchableOpacity
                          style={styles.emptyPrimaryBtn}
                          onPress={() => setAddModalVisible(true)}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.emptyPrimaryBtnText}>+ Add First Card</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.emptySecondaryBtn}
                          onPress={() => setGenerateModalVisible(true)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.emptySecondaryBtnText}>✨ Generate Cards with AI</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ) : undefined
              }
            />
          )}
        </View>
      ) : (
        /* ──────────────────────────────────────────────────────────── */
        /* STUDY MODE (Active 3D Flip Spaced Repetition Session)         */
        /* ──────────────────────────────────────────────────────────── */
        <View style={styles.container}>
          {/* Study Header */}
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
              style={styles.exitButton}
              onPress={handleExitStudy}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.exitIcon}>✕</Text>
            </TouchableOpacity>

            <View style={styles.headerTitleContainer}>
              <Text style={styles.deckTitle} numberOfLines={1}>
                {deck?.title || "Study Session"}
              </Text>
              {totalCards > 0 && !isComplete && (
                <Text style={styles.progressCounter}>
                  Card {currentIndex + 1} of {totalCards}
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={styles.cardListToggleBtn}
              onPress={() => setViewMode("list")}
              activeOpacity={0.7}
            >
              <Text style={styles.cardListToggleText}>Cards 📋</Text>
            </TouchableOpacity>
          </View>

          {/* Progress Bar Across Top */}
          {totalCards > 0 && !isComplete && (
            <View style={styles.progressBarTrack}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${progressPercent}%` },
                ]}
              />
            </View>
          )}

          {/* Study Body */}
          {isComplete ? (
            /* Session Completed Screen */
            <ScrollView
              contentContainerStyle={[
                styles.completedContent,
                { paddingHorizontal: layout.screenPadding, paddingBottom: Math.max(insets.bottom, 24) + 40 },
              ]}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.celebrationCard}>
                <View style={styles.trophyCircle}>
                  <Text style={styles.trophyIcon}>🎉</Text>
                </View>

                <Text style={styles.celebrationTitle}>Deck Review Completed!</Text>
                <Text style={styles.celebrationSubtitle}>
                  Great job reinforcing your memory with active recall.
                </Text>

                {/* Session Summary Stats */}
                <View style={styles.summaryBox}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Cards Reviewed</Text>
                    <Text style={styles.summaryValue}>{totalCards}</Text>
                  </View>

                  <View style={styles.summaryDivider} />

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Gamification XP</Text>
                    <Text style={[styles.summaryValue, { color: colors.primary }]}>
                      +{totalCards * 40} XP
                    </Text>
                  </View>

                  <View style={styles.summaryDivider} />

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Spaced Repetition</Text>
                    <Text style={[styles.summaryValue, { color: "#10b981" }]}>
                      Scheduled
                    </Text>
                  </View>
                </View>

                <View style={styles.completionActions}>
                  <TouchableOpacity
                    style={styles.studyAgainBtn}
                    onPress={handleRestartStudy}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.studyAgainText}>Study Deck Again</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.doneBtn}
                    onPress={() => setViewMode("list")}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.doneText}>View Cards List</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          ) : currentCard ? (
            /* Active 3D Card Review */
            <ScrollView
              contentContainerStyle={[
                styles.studyScrollContent,
                {
                  paddingHorizontal: layout.screenPadding,
                  paddingBottom: Math.max(insets.bottom, 24) + 40,
                },
              ]}
              showsVerticalScrollIndicator={false}
            >
              <FlashcardReviewCard
                card={currentCard}
                onFlipStateChange={setIsFlipped}
              />

              {/* Review Error Banner (Displays retry if network failed) */}
              {reviewError && (
                <View style={styles.reviewErrorBanner}>
                  <Text style={styles.reviewErrorText}>{reviewError}</Text>
                </View>
              )}

              {/* SuperMemo-2 Spaced Repetition Rating Buttons */}
              <View style={styles.ratingSection}>
                <RatingControls
                  currentStage={currentCard.reviewStage}
                  isReviewing={isReviewing}
                  onRate={handleRating}
                />
              </View>
            </ScrollView>
          ) : null}
        </View>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MODALS: Add Card, Edit Card, Delete Card, AI Generate         */}
      {/* ──────────────────────────────────────────────────────────── */}
      {deck && (
        <AddCardModal
          visible={addModalVisible}
          deckId={deck.id}
          topicId={deck.topicId}
          onClose={() => setAddModalVisible(false)}
          onCardAdded={handleCardAdded}
        />
      )}

      <EditCardModal
        visible={Boolean(cardToEdit)}
        card={cardToEdit}
        onClose={() => setCardToEdit(null)}
        onCardUpdated={handleCardUpdated}
      />

      <ConfirmDeleteModal
        visible={Boolean(cardToDelete)}
        title="Delete Flashcard?"
        message="Are you sure you want to delete this card? This action cannot be undone."
        loading={deletingCard}
        onConfirm={handleConfirmDeleteCard}
        onCancel={() => setCardToDelete(null)}
      />

      <GenerateDeckModal
        visible={generateModalVisible}
        onClose={() => setGenerateModalVisible(false)}
        onSubmit={handleAIGenerateCards}
        subjects={subjects}
        preselectedSubjectId={deck?.subjectId || undefined}
        preselectedTopicId={deck?.topicId || undefined}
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
    justifyContent: "space-between",
    paddingBottom: spacing.sm + 4,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
    marginRight: spacing.xs,
  },
  backIcon: {
    fontSize: 28,
    color: colors.primary,
    lineHeight: 30,
  },
  exitButton: {
    padding: spacing.xs,
    marginRight: spacing.xs,
  },
  exitIcon: {
    fontSize: 20,
    color: colors.textMuted,
  },
  headerTitleContainer: {
    flex: 1,
    justifyContent: "center",
  },
  headerTitle: {
    ...typography.heading2,
    fontSize: 17,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  deckTitle: {
    ...typography.heading3,
    fontSize: 16,
    color: colors.textPrimary,
  },
  progressCounter: {
    ...typography.caption,
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  headerActionBtn: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: borderRadius.md,
  },
  headerActionText: {
    ...typography.button,
    fontSize: 11,
    color: colors.textSecondary,
  },
  headerActionBtnPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  headerActionTextPrimary: {
    ...typography.button,
    fontSize: 11,
    color: "#ffffff",
  },
  cardListToggleBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardListToggleText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: colors.border,
    width: "100%",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: colors.primary,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.body,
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
    maxWidth: 360,
  },
  errorIcon: {
    fontSize: 32,
    marginBottom: spacing.sm,
  },
  errorTitle: {
    ...typography.heading3,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  errorMessage: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: spacing.lg,
  },
  retryButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.md,
  },
  retryButtonText: {
    ...typography.button,
    color: "#ffffff",
  },
  listContent: {
    paddingTop: spacing.md,
  },
  listHeaderSection: {
    marginBottom: spacing.md,
  },
  statsCard: {
    flexDirection: "row",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    alignItems: "center",
  },
  statCol: {
    flex: 1,
    alignItems: "center",
  },
  statNumber: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10,
    marginTop: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    height: "70%",
    backgroundColor: colors.border,
  },
  startStudyHeroBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  startStudyHeroIcon: {
    fontSize: 20,
    color: "#ffffff",
    marginRight: spacing.md,
  },
  startStudyHeroContent: {
    flex: 1,
  },
  startStudyHeroTitle: {
    ...typography.button,
    fontSize: 15,
    color: "#ffffff",
  },
  startStudyHeroSubtitle: {
    ...typography.caption,
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 11,
    marginTop: 2,
  },
  sectionHeadingRow: {
    marginTop: spacing.xs,
    marginBottom: spacing.xs + 2,
  },
  sectionHeading: {
    ...typography.caption,
    fontWeight: "700",
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  emptyCardContainer: {
    paddingVertical: spacing.xl,
  },
  emptyCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    ...typography.heading3,
    fontSize: 17,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  emptyMessage: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: spacing.lg,
    maxWidth: 280,
  },
  emptyActionButtons: {
    width: "100%",
    gap: spacing.sm,
  },
  emptyPrimaryBtn: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm + 4,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyPrimaryBtnText: {
    ...typography.button,
    color: "#ffffff",
    fontSize: 14,
  },
  emptySecondaryBtn: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    paddingVertical: spacing.sm + 4,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  emptySecondaryBtnText: {
    ...typography.button,
    color: colors.textPrimary,
    fontSize: 13,
  },
  studyScrollContent: {
    paddingTop: spacing.lg,
  },
  reviewErrorBanner: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  reviewErrorText: {
    ...typography.caption,
    color: colors.error,
    textAlign: "center",
  },
  ratingSection: {
    marginTop: spacing.md,
  },
  completedContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: spacing.xl,
  },
  celebrationCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
  },
  trophyCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(99, 102, 241, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  trophyIcon: {
    fontSize: 36,
  },
  celebrationTitle: {
    ...typography.heading2,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    textAlign: "center",
  },
  celebrationSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: spacing.lg,
  },
  summaryBox: {
    width: "100%",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  summaryLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  summaryValue: {
    ...typography.heading3,
    fontSize: 15,
    color: colors.textPrimary,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  completionActions: {
    width: "100%",
    gap: spacing.sm,
  },
  studyAgainBtn: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm + 4,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  studyAgainText: {
    ...typography.button,
    color: "#ffffff",
    fontSize: 14,
  },
  doneBtn: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    paddingVertical: spacing.sm + 4,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  doneText: {
    ...typography.button,
    color: colors.textSecondary,
    fontSize: 14,
  },
});
