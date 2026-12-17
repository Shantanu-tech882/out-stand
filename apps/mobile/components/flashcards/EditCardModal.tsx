/**
 * components/flashcards/EditCardModal.tsx
 *
 * Modal for editing an existing flashcard's front question and back answer.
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
import type { FlashcardItem } from "../../types";

interface EditCardModalProps {
  visible: boolean;
  card: FlashcardItem | null;
  onClose: () => void;
  onCardUpdated: (card: FlashcardItem) => void;
}

export function EditCardModal({
  visible,
  card,
  onClose,
  onCardUpdated,
}: EditCardModalProps) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (card) {
      setFront(card.front);
      setBack(card.back);
      setError(null);
    }
  }, [card]);

  const handleClose = () => {
    if (loading) return;
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!card) return;

    const trimmedFront = front.trim();
    const trimmedBack = back.trim();

    if (!trimmedFront) {
      setError("Question / Front cannot be empty.");
      return;
    }

    if (!trimmedBack) {
      setError("Answer / Back cannot be empty.");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const updated = await flashcardService.updateCard(card.id, {
        front: trimmedFront,
        back: trimmedBack,
      });

      onCardUpdated(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to update flashcard.");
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
              style={styles.keyboardView}
            >
              <View style={styles.card}>
                <View style={styles.header}>
                  <Text style={styles.headerTitle}>Edit Flashcard</Text>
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

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {/* Front / Question Input */}
                  <View style={styles.inputGroup}>
                    <View style={styles.labelRow}>
                      <Text style={styles.inputLabel}>Question / Front *</Text>
                      <Text style={styles.counterText}>{front.length}/2000</Text>
                    </View>
                    <TextInput
                      style={[styles.textInput, styles.multilineInput]}
                      value={front}
                      onChangeText={(val) => {
                        setFront(val);
                        if (error) setError(null);
                      }}
                      placeholder="Question or prompt"
                      placeholderTextColor={colors.textMuted}
                      editable={!loading}
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                      maxLength={2000}
                    />
                  </View>

                  {/* Back / Answer Input */}
                  <View style={styles.inputGroup}>
                    <View style={styles.labelRow}>
                      <Text style={styles.inputLabel}>Answer / Back *</Text>
                      <Text style={styles.counterText}>{back.length}/5000</Text>
                    </View>
                    <TextInput
                      style={[styles.textInput, styles.multilineInputLarge]}
                      value={back}
                      onChangeText={(val) => {
                        setBack(val);
                        if (error) setError(null);
                      }}
                      placeholder="Answer or explanation"
                      placeholderTextColor={colors.textMuted}
                      editable={!loading}
                      multiline
                      numberOfLines={5}
                      textAlignVertical="top"
                      maxLength={5000}
                    />
                  </View>

                  {/* Submit Actions */}
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={handleClose}
                      disabled={loading}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.cancelButtonText}>Cancel</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.submitButton, loading && styles.submitButtonDisabled]}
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
  keyboardView: {
    width: "100%",
    maxWidth: 440,
  },
  card: {
    width: "100%",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    maxHeight: "90%",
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
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  inputLabel: {
    ...typography.caption,
    fontWeight: "700",
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  counterText: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10,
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
  multilineInput: {
    minHeight: 70,
  },
  multilineInputLarge: {
    minHeight: 110,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  cancelButton: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelButtonText: {
    ...typography.button,
    fontSize: 13,
    color: colors.textSecondary,
  },
  submitButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.md,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 110,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    ...typography.button,
    fontSize: 13,
    color: "#ffffff",
  },
});

