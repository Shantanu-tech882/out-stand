/**
 * components/subjects/AddTopicModal.tsx
 *
 * Modal bottom sheet for adding a new syllabus topic to a subject.
 */

import React, { useState } from "react";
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
import { topicService } from "../../services/topic-service";
import type { TopicItem } from "../../types";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface AddTopicModalProps {
  visible: boolean;
  subjectId: string;
  onClose: () => void;
  onCreated: (newTopic: TopicItem) => void;
}

const CONFIDENCE_LABELS: Record<number, string> = {
  1: "1 — Don't know this yet",
  2: "2 — Struggle with it",
  3: "3 — Understand the basics",
  4: "4 — Comfortable",
  5: "5 — Know it well",
};

const CONFIDENCE_COLORS: Record<number, string> = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#eab308",
  4: "#84cc16",
  5: "#10b981",
};

export function AddTopicModal({
  visible,
  subjectId,
  onClose,
  onCreated,
}: AddTopicModalProps) {
  const [name, setName] = useState("");
  const [confidence, setConfidence] = useState(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setName("");
    setConfidence(3);
    setError(null);
    setLoading(false);
  };

  const handleClose = () => {
    if (loading) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter a topic name.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const created = await topicService.createTopic({
        subjectId,
        name: trimmedName,
        confidence,
      });
      resetForm();
      onCreated(created);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to add topic.";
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
                {/* Header */}
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>Add Syllabus Topic</Text>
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

                {/* Topic Name Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Topic Title</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Memory Virtualization, Normalization"
                    placeholderTextColor={colors.textMuted}
                    value={name}
                    onChangeText={setName}
                    editable={!loading}
                    autoCapitalize="sentences"
                  />
                </View>

                {/* Initial Confidence Rating */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Initial Confidence</Text>
                  <Text style={styles.confidenceDesc}>
                    {CONFIDENCE_LABELS[confidence]}
                  </Text>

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
                      <Text style={styles.submitButtonText}>Add Topic</Text>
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
  sheetTitle: {
    ...typography.heading2,
    fontSize: 20,
    color: colors.textPrimary,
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
  confidenceDesc: {
    ...typography.bodySmall,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  textInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.inputBorder,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.textPrimary,
    fontSize: 15,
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

