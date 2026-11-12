/**
 * components/flashcards/CreateDeckModal.tsx
 *
 * Modal for creating a new manual flashcard deck.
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
import { colors, spacing, borderRadius, typography } from "../../constants/theme";
import type { SubjectItem } from "../../types";

interface CreateDeckModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: { title: string; subjectId?: string; topicId?: string }) => Promise<void>;
  subjects: SubjectItem[];
}

export function CreateDeckModal({
  visible,
  onClose,
  onSubmit,
  subjects,
}: CreateDeckModalProps) {
  const [title, setTitle] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);
  const availableTopics = selectedSubject?.topics || [];

  const handleReset = () => {
    setTitle("");
    setSelectedSubjectId("");
    setSelectedTopicId("");
    setError(null);
    setLoading(false);
  };

  const handleClose = () => {
    if (loading) return;
    handleReset();
    onClose();
  };

  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Please enter a deck title.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await onSubmit({
        title: trimmedTitle,
        subjectId: selectedSubjectId || undefined,
        topicId: selectedTopicId || undefined,
      });
      handleReset();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to create flashcard deck.");
    } finally {
      setLoading(false);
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
              style={{ width: "100%", maxWidth: 420 }}
            >
              <View style={styles.card}>
                <View style={styles.header}>
                <Text style={styles.headerTitle}>Create New Deck</Text>
                <TouchableOpacity
                  onPress={handleClose}
                  disabled={loading}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.closeIcon}>✕</Text>
                </TouchableOpacity>
              </View>

              {error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Title Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Deck Title *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={title}
                    onChangeText={(val) => {
                      setTitle(val);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Molecular Genetics Key Terms"
                    placeholderTextColor={colors.textMuted}
                    editable={!loading}
                    autoFocus
                  />
                </View>

                {/* Subject Selector */}
                {subjects.length > 0 && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Link to Subject (Optional)</Text>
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
                        disabled={loading}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selectedSubjectId === "" && styles.chipTextActive,
                          ]}
                        >
                          None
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
                          disabled={loading}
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
                    <Text style={styles.inputLabel}>Link to Topic (Optional)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                      <TouchableOpacity
                        style={[
                          styles.chip,
                          selectedTopicId === "" && styles.chipActive,
                        ]}
                        onPress={() => setSelectedTopicId("")}
                        disabled={loading}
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
                          disabled={loading}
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

                {/* Buttons */}
                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={handleClose}
                    disabled={loading}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                    onPress={handleSubmit}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.submitBtnText}>Create Deck</Text>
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
    maxWidth: 420,
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    maxHeight: "85%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  headerTitle: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
  },
  closeIcon: {
    fontSize: 18,
    color: colors.textMuted,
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
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 120,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    ...typography.button,
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});

