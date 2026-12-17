/**
 * components/subjects/EditTopicModal.tsx
 *
 * Modal bottom sheet for updating a topic's confidence and status.
 * (Topic title editing is omitted because the PATCH API does not support renaming).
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
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { topicService } from "../../services/topic-service";
import type { TopicItem } from "../../types";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface EditTopicModalProps {
  visible: boolean;
  topic: TopicItem | null;
  onClose: () => void;
  onUpdated: (updatedTopic: TopicItem) => void;
}

const CONFIDENCE_COLORS: Record<number, string> = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#eab308",
  4: "#84cc16",
  5: "#10b981",
};

export function EditTopicModal({
  visible,
  topic,
  onClose,
  onUpdated,
}: EditTopicModalProps) {
  const [confidence, setConfidence] = useState(3);
  // Topic status mapping:
  // - PENDING   → In Progress
  // - WEAK      → Needs Review
  // - COMPLETED → Completed
  const [status, setStatus] = useState<"PENDING" | "WEAK" | "COMPLETED">("PENDING");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (topic) {
      setConfidence(topic.confidence);
      setStatus(
        topic.status === "COMPLETED"
          ? "COMPLETED"
          : topic.status === "WEAK" || topic.confidence <= 2
          ? "WEAK"
          : "PENDING"
      );
      setError(null);
    }
  }, [topic, visible]);

  if (!topic) return null;

  const handleClose = () => {
    if (loading) return;
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      const updated = await topicService.updateTopic(topic.id, {
        confidence,
        status,
      });

      const result: TopicItem = {
        ...topic,
        ...updated,
      };

      onUpdated(result);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update topic.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.sheet}
            >
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Header with read-only topic name */}
                <View style={styles.sheetHeader}>
                  <View style={styles.headerTitleContainer}>
                    <Text style={styles.sheetTitle}>Edit Topic</Text>
                    <Text style={styles.sheetTopicName} numberOfLines={1}>
                      {topic.name}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleClose}
                    disabled={loading}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.closeIcon}>✕</Text>
                  </TouchableOpacity>
                </View>

                {/* Error Banner */}
                {error && (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                {/* Confidence Rating */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Confidence Rating (1-5)</Text>
                  <View style={styles.ratingRow}>
                    {[1, 2, 3, 4, 5].map((lvl) => {
                      const isSelected = confidence === lvl;
                      const lvlColor = CONFIDENCE_COLORS[lvl];

                      return (
                        <TouchableOpacity
                          key={lvl}
                          style={[
                            styles.ratingButton,
                            isSelected && {
                              backgroundColor: lvlColor,
                              borderColor: lvlColor,
                            },
                          ]}
                          onPress={() => setConfidence(lvl)}
                          disabled={loading}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.ratingButtonText,
                              isSelected && styles.ratingButtonTextActive,
                            ]}
                          >
                            {lvl}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Topic Status Chips */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Status</Text>
                  <View style={styles.statusChipsRow}>
                    <TouchableOpacity
                      style={[
                        styles.statusChip,
                        status === "PENDING" && styles.chipActivePending,
                      ]}
                      onPress={() => setStatus("PENDING")}
                      disabled={loading}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          status === "PENDING" && styles.chipTextActive,
                        ]}
                      >
                        In Progress
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.statusChip,
                        status === "WEAK" && styles.chipActiveWeak,
                      ]}
                      onPress={() => setStatus("WEAK")}
                      disabled={loading}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          status === "WEAK" && styles.chipTextActive,
                        ]}
                      >
                        Needs Review
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.statusChip,
                        status === "COMPLETED" && styles.chipActiveCompleted,
                      ]}
                      onPress={() => setStatus("COMPLETED")}
                      disabled={loading}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          status === "COMPLETED" && styles.chipTextActive,
                        ]}
                      >
                        Completed
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={[styles.button, styles.cancelButton]}
                    onPress={handleClose}
                    disabled={loading}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.button, styles.submitButton, loading && styles.disabledButton]}
                    onPress={handleSubmit}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.submitButtonText}>Save Changes</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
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
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    borderColor: colors.border,
    borderTopWidth: 1,
    padding: spacing.xl,
    maxHeight: "85%",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  headerTitleContainer: {
    flex: 1,
    marginRight: spacing.sm,
  },
  sheetTitle: {
    ...typography.heading2,
    fontSize: 20,
    color: colors.textPrimary,
  },
  sheetTopicName: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeIcon: {
    fontSize: 18,
    color: colors.textSecondary,
    padding: 4,
  },
  errorBanner: {
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    ...typography.bodySmall,
    color: colors.error,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  inputLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    fontWeight: "600",
  },
  ratingRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  ratingButton: {
    flex: 1,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  ratingButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  ratingButtonTextActive: {
    color: "#ffffff",
  },
  statusChipsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  statusChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    alignItems: "center",
  },
  chipActivePending: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  chipActiveWeak: {
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    borderColor: colors.warning,
  },
  chipActiveCompleted: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderColor: colors.success,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.textPrimary,
    fontWeight: "700",
  },
  buttonRow: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  button: {
    flex: 1,
    height: 46,
    borderRadius: borderRadius.md,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
  cancelButtonText: {
    ...typography.button,
    color: colors.textSecondary,
  },
  submitButton: {
    backgroundColor: colors.primary,
  },
  submitButtonText: {
    ...typography.button,
    color: "#ffffff",
  },
  disabledButton: {
    opacity: 0.6,
  },
});

