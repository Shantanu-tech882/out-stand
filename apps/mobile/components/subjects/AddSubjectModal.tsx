/**
 * components/subjects/AddSubjectModal.tsx
 *
 * Modal bottom sheet for enrolling a new subject with quick exam date chips.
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
import { subjectService } from "../../services/subject-service";
import type { SubjectItem } from "../../types";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface AddSubjectModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: (newSubject: SubjectItem) => void;
}

function getFutureDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

export function AddSubjectModal({
  visible,
  onClose,
  onCreated,
}: AddSubjectModalProps) {
  const [name, setName] = useState("");
  const [examDate, setExamDate] = useState(getFutureDate(30)); // default 30 days ahead
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setName("");
    setExamDate(getFutureDate(30));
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
      setError("Please enter a subject name.");
      return;
    }

    if (!examDate.trim()) {
      setError("Please specify an exam date.");
      return;
    }

    const parsedDate = new Date(examDate);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Please enter a valid date in YYYY-MM-DD format.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const created = await subjectService.createSubject({
        name: trimmedName,
        examDate: parsedDate.toISOString(),
      });
      resetForm();
      onCreated(created);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create subject.";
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
                  <Text style={styles.sheetTitle}>Add New Subject</Text>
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

                {/* Subject Name Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Subject Name</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Distributed Systems, Calculus II"
                    placeholderTextColor={colors.textMuted}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    editable={!loading}
                  />
                </View>

                {/* Exam Date Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Exam Date (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.textMuted}
                    value={examDate}
                    onChangeText={setExamDate}
                    keyboardType="numbers-and-punctuation"
                    editable={!loading}
                  />

                  {/* Preset date chips */}
                  <View style={styles.chipRow}>
                    <Text style={styles.chipHint}>Quick select:</Text>
                    <TouchableOpacity
                      style={styles.presetChip}
                      onPress={() => setExamDate(getFutureDate(14))}
                      disabled={loading}
                    >
                      <Text style={styles.presetChipText}>+2 weeks</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.presetChip}
                      onPress={() => setExamDate(getFutureDate(30))}
                      disabled={loading}
                    >
                      <Text style={styles.presetChipText}>+1 month</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.presetChip}
                      onPress={() => setExamDate(getFutureDate(60))}
                      disabled={loading}
                    >
                      <Text style={styles.presetChipText}>+2 months</Text>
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
                      <Text style={styles.submitButtonText}>Create Subject</Text>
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
  chipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: "wrap",
  },
  chipHint: {
    ...typography.bodySmall,
    color: colors.textMuted,
  },
  presetChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  presetChipText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: "600",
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

