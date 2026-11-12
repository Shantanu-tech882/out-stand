/**
 * components/flashcards/GenerateDeckModal.tsx
 *
 * Modal for generating an AI flashcard deck from subjects/topics.
 * Fetches dynamic AI models and real-time student credit balance.
 */

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";
import { flashcardService } from "../../services/flashcard-service";
import type { SubjectItem, AIModelItem, GenerateDeckInput } from "../../types";

interface GenerateDeckModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: GenerateDeckInput) => Promise<void>;
  subjects: SubjectItem[];
  preselectedSubjectId?: string;
  preselectedTopicId?: string;
}

export function GenerateDeckModal({
  visible,
  onClose,
  onSubmit,
  subjects,
  preselectedSubjectId,
  preselectedTopicId,
}: GenerateDeckModalProps) {
  const [title, setTitle] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(preselectedSubjectId || "");
  const [selectedTopicId, setSelectedTopicId] = useState<string>(preselectedTopicId || "");
  const [count, setCount] = useState<number>(5);
  const [selectedModelId, setSelectedModelId] = useState<string>("smartstudy-fast");

  const [models, setModels] = useState<AIModelItem[]>([]);
  const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null);
  const [modelsLoading, setModelsLoading] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load models & credit balance when modal becomes visible
  useEffect(() => {
    if (!visible) return;

    if (preselectedSubjectId) setSelectedSubjectId(preselectedSubjectId);
    if (preselectedTopicId) setSelectedTopicId(preselectedTopicId);

    let isMounted = true;
    setModelsLoading(true);

    Promise.all([
      flashcardService.getAIModels(),
      flashcardService.getBillingUsage(),
    ])
      .then(([fetchedModels, usage]) => {
        if (!isMounted) return;
        if (fetchedModels.length > 0) {
          setModels(fetchedModels);
          // Set default model to smartstudy-fast if present
          const hasFast = fetchedModels.some((m) => m.id === "smartstudy-fast");
          if (hasFast) {
            setSelectedModelId("smartstudy-fast");
          } else {
            setSelectedModelId(fetchedModels[0].id);
          }
        }
        if (usage?.subscription?.creditsRemaining !== undefined) {
          setCreditsRemaining(usage.subscription.creditsRemaining);
        }
      })
      .catch(() => {
        // Fallback models if offline
      })
      .finally(() => {
        if (isMounted) setModelsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [visible]);

  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);
  const availableTopics = selectedSubject?.topics || [];
  const currentModel = models.find((m) => m.id === selectedModelId);
  const creditCost = currentModel?.creditCost || 1;
  const hasInsufficientCredits =
    creditsRemaining !== null && creditsRemaining < creditCost;

  const handleReset = () => {
    setTitle("");
    setSelectedSubjectId("");
    setSelectedTopicId("");
    setCount(5);
    setSelectedModelId("smartstudy-fast");
    setError(null);
    setGenerating(false);
  };

  const handleClose = () => {
    if (generating) return;
    handleReset();
    onClose();
  };

  const handleSubmit = async () => {
    if (hasInsufficientCredits) {
      setError(
        `Insufficient AI credits (${creditsRemaining} remaining, ${creditCost} required). Please upgrade your plan on the web portal.`
      );
      return;
    }

    try {
      setGenerating(true);
      setError(null);
      await onSubmit({
        title: title.trim() || undefined,
        subjectId: selectedSubjectId || undefined,
        topicId: selectedTopicId || undefined,
        count,
        modelId: selectedModelId,
      });
      handleReset();
      onClose();
    } catch (err: any) {
      if (err?.status === 429) {
        // If server provided a specific message (e.g. from rate limiter with retry-after), display it cleanly;
        // otherwise provide clear student-friendly feedback without speculative timers.
        const serverMsg = err?.message;
        if (serverMsg && !serverMsg.startsWith("HTTP error 429")) {
          setError(serverMsg);
        } else {
          setError(
            "Rate limit reached. Please wait a moment before generating more flashcards."
          );
        }
      } else {
        const msg = err?.message || "Failed to generate AI flashcard deck.";
        setError(msg);
      }
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : undefined}
              style={{ width: "100%", maxWidth: 440 }}
            >
              <View style={styles.card}>
              <View style={styles.header}>
                <View>
                  <Text style={styles.headerTitle}>✨ Generate Deck with AI</Text>
                  <Text style={styles.headerSubtitle}>
                    Automatic active recall cards grounded in your syllabus
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={handleClose}
                  disabled={generating}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.closeIcon}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Credit Balance Indicator */}
              <View style={styles.creditBar}>
                <Text style={styles.creditBarLabel}>AI Credit Balance</Text>
                <View style={styles.creditValueBadge}>
                  <Text style={styles.creditValueText}>
                    {creditsRemaining !== null
                      ? `${creditsRemaining} credits`
                      : "Loading..."}
                  </Text>
                </View>
              </View>

              {error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>⚠️ {error}</Text>
                </View>
              )}

              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Title Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Deck Title (Optional)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={title}
                    onChangeText={(val) => {
                      setTitle(val);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Photosynthesis Light Reactions"
                    placeholderTextColor={colors.textMuted}
                    editable={!generating}
                  />
                </View>

                {/* Subject Selector */}
                {subjects.length > 0 && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Subject</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                      <TouchableOpacity
                        style={[
                          styles.chip,
                          selectedSubjectId === "" && styles.chipActive,
                        ]}
                        onPress={() => {
                          setSelectedSubjectId("");
                          setSelectedTopicId("");
                        }}
                        disabled={generating}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selectedSubjectId === "" && styles.chipTextActive,
                          ]}
                        >
                          Any Subject
                        </Text>
                      </TouchableOpacity>

                      {subjects.map((s) => (
                        <TouchableOpacity
                          key={s.id}
                          style={[
                            styles.chip,
                            selectedSubjectId === s.id && styles.chipActive,
                          ]}
                          onPress={() => {
                            setSelectedSubjectId(s.id);
                            setSelectedTopicId("");
                          }}
                          disabled={generating}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              selectedSubjectId === s.id && styles.chipTextActive,
                            ]}
                          >
                            {s.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Topic Selector */}
                {selectedSubjectId !== "" && availableTopics.length > 0 && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Topic</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                      <TouchableOpacity
                        style={[
                          styles.chip,
                          selectedTopicId === "" && styles.chipActive,
                        ]}
                        onPress={() => setSelectedTopicId("")}
                        disabled={generating}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selectedTopicId === "" && styles.chipTextActive,
                          ]}
                        >
                          All Topics
                        </Text>
                      </TouchableOpacity>

                      {availableTopics.map((t) => (
                        <TouchableOpacity
                          key={t.id}
                          style={[
                            styles.chip,
                            selectedTopicId === t.id && styles.chipActive,
                          ]}
                          onPress={() => setSelectedTopicId(t.id)}
                          disabled={generating}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              selectedTopicId === t.id && styles.chipTextActive,
                            ]}
                          >
                            {t.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Card Count Selector */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Card Count</Text>
                  <View style={styles.countRow}>
                    {[5, 10, 15].map((cnt) => (
                      <TouchableOpacity
                        key={cnt}
                        style={[
                          styles.countOption,
                          count === cnt && styles.countOptionActive,
                        ]}
                        onPress={() => setCount(cnt)}
                        disabled={generating}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.countText,
                            count === cnt && styles.countTextActive,
                          ]}
                        >
                          {cnt} Cards
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* AI Model Selector */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>AI Model Engine</Text>
                  {modelsLoading ? (
                    <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 8 }} />
                  ) : (
                    <View style={styles.modelContainer}>
                      {models.map((m) => {
                        const isSelected = selectedModelId === m.id;
                        const isAuthorized = m.isAuthorized !== false;

                        return (
                          <TouchableOpacity
                            key={m.id}
                            style={[
                              styles.modelCard,
                              isSelected && styles.modelCardSelected,
                              !isAuthorized && styles.modelCardLocked,
                            ]}
                            onPress={() => {
                              if (isAuthorized) setSelectedModelId(m.id);
                            }}
                            disabled={!isAuthorized || generating}
                            activeOpacity={0.7}
                          >
                            <View style={styles.modelHeader}>
                              <Text
                                style={[
                                  styles.modelName,
                                  isSelected && styles.modelNameSelected,
                                  !isAuthorized && styles.modelNameLocked,
                                ]}
                              >
                                {m.displayName}
                              </Text>
                              <View
                                style={[
                                  styles.creditBadge,
                                  isSelected && styles.creditBadgeSelected,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.creditBadgeText,
                                    isSelected && styles.creditBadgeTextSelected,
                                  ]}
                                >
                                  {m.creditCost} {m.creditCost === 1 ? "credit" : "credits"}
                                </Text>
                              </View>
                            </View>

                            <Text style={styles.modelDesc} numberOfLines={2}>
                              {m.description}
                            </Text>

                            {!isAuthorized && (
                              <Text style={styles.tierRequiredText}>
                                Requires {m.requiredTier} tier on web
                              </Text>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>

                {/* Submit Actions */}
                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={handleClose}
                    disabled={generating}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.submitBtn,
                      (generating || hasInsufficientCredits) && styles.submitBtnDisabled,
                    ]}
                    onPress={handleSubmit}
                    disabled={generating || hasInsufficientCredits}
                    activeOpacity={0.8}
                  >
                    {generating ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.submitBtnText}>
                        Generate ({creditCost} {creditCost === 1 ? "credit" : "credits"})
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </View>
    </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    maxHeight: "88%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.md,
  },
  headerTitle: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeIcon: {
    fontSize: 18,
    color: colors.textMuted,
  },
  creditBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  creditBarLabel: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  creditValueBadge: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: borderRadius.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  creditValueText: {
    ...typography.caption,
    fontWeight: "700",
    color: colors.primary,
  },
  errorBox: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
    lineHeight: 16,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    ...typography.caption,
    fontWeight: "700",
    color: colors.textSecondary,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    color: colors.textPrimary,
    fontSize: 14,
  },
  chipScroll: {
    flexDirection: "row",
    marginTop: 2,
  },
  chip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.sm,
  },
  chipActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  chipText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primary,
    fontWeight: "700",
  },
  countRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  countOption: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 2,
    alignItems: "center",
  },
  countOptionActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  countText: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  countTextActive: {
    color: colors.primary,
    fontWeight: "700",
  },
  modelContainer: {
    gap: spacing.sm,
  },
  modelCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  modelCardSelected: {
    borderColor: colors.primary,
    backgroundColor: "rgba(99, 102, 241, 0.08)",
  },
  modelCardLocked: {
    opacity: 0.5,
  },
  modelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  modelName: {
    ...typography.bodySmall,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  modelNameSelected: {
    color: colors.primary,
  },
  modelNameLocked: {
    color: colors.textMuted,
  },
  creditBadge: {
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  creditBadgeSelected: {
    backgroundColor: colors.primarySubtle,
  },
  creditBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
  },
  creditBadgeTextSelected: {
    color: colors.primary,
  },
  modelDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
  },
  tierRequiredText: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.warning,
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  cancelBtn: {
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelBtnText: {
    ...typography.button,
    color: colors.textSecondary,
    fontSize: 14,
  },
  submitBtn: {
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 140,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
    ...typography.button,
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
});

