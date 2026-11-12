/**
 * components/flashcards/FlashcardReviewCard.tsx
 *
 * Full-screen 3D perspective animated flip card for flashcard study sessions.
 * Uses React Native's built-in Animated API with useNativeDriver: true.
 * Zero external animation packages required.
 */

import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";
import type { FlashcardItem } from "../../types";

interface FlashcardReviewCardProps {
  card: FlashcardItem;
  onFlipStateChange?: (isFlipped: boolean) => void;
  disabled?: boolean;
}

export function FlashcardReviewCard({
  card,
  onFlipStateChange,
  disabled = false,
}: FlashcardReviewCardProps) {
  const animatedValue = useRef(new Animated.Value(0)).current;
  const [isFlipped, setIsFlipped] = useState(false);

  // Reset flip to front when card changes
  useEffect(() => {
    animatedValue.setValue(0);
    setIsFlipped(false);
    onFlipStateChange?.(false);
  }, [card.id]);

  const flipCard = () => {
    if (disabled) return;

    if (isFlipped) {
      Animated.spring(animatedValue, {
        toValue: 0,
        friction: 8,
        tension: 10,
        useNativeDriver: true,
      }).start();
      setIsFlipped(false);
      onFlipStateChange?.(false);
    } else {
      Animated.spring(animatedValue, {
        toValue: 180,
        friction: 8,
        tension: 10,
        useNativeDriver: true,
      }).start();
      setIsFlipped(true);
      onFlipStateChange?.(true);
    }
  };

  const frontInterpolate = animatedValue.interpolate({
    inputRange: [0, 180],
    outputRange: ["0deg", "180deg"],
  });

  const backInterpolate = animatedValue.interpolate({
    inputRange: [0, 180],
    outputRange: ["180deg", "360deg"],
  });

  const frontAnimatedStyle = {
    transform: [{ perspective: 1000 }, { rotateY: frontInterpolate }],
  };

  const backAnimatedStyle = {
    transform: [{ perspective: 1000 }, { rotateY: backInterpolate }],
  };

  const stageLabel =
    card.reviewStage >= 5
      ? "Mastered"
      : card.reviewStage > 0
      ? `Stage ${card.reviewStage}`
      : "New Card";

  return (
    <TouchableOpacity
      activeOpacity={0.95}
      onPress={flipCard}
      disabled={disabled}
      style={styles.cardWrapper}
    >
      {/* Front Face (Prompt / Question) */}
      <Animated.View style={[styles.cardFace, frontAnimatedStyle]}>
        <View style={styles.cardHeader}>
          <View style={styles.faceTag}>
            <Text style={styles.faceTagText}>PROMPT</Text>
          </View>
          <View style={styles.stageTag}>
            <Text style={styles.stageTagText}>{stageLabel}</Text>
          </View>
        </View>

        <View style={styles.contentContainer}>
          <Text style={styles.promptText}>{card.front}</Text>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.tapPrompt}>👆 Tap card to reveal answer</Text>
        </View>
      </Animated.View>

      {/* Back Face (Answer / Explanation) */}
      <Animated.View style={[styles.cardFace, styles.cardFaceBack, backAnimatedStyle]}>
        <View style={styles.cardHeader}>
          <View style={[styles.faceTag, styles.faceTagAnswer]}>
            <Text style={[styles.faceTagText, styles.faceTagTextAnswer]}>ANSWER</Text>
          </View>
          <View style={styles.stageTag}>
            <Text style={styles.stageTagText}>{stageLabel}</Text>
          </View>
        </View>

        <View style={styles.contentContainer}>
          <Text style={styles.answerText}>{card.back}</Text>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.tapPrompt}>👆 Tap to flip back</Text>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  cardWrapper: {
    width: "100%",
    minHeight: 280,
    marginVertical: spacing.md,
  },
  cardFace: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    justifyContent: "space-between",
    backfaceVisibility: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  cardFaceBack: {
    backgroundColor: "#16161a",
    borderColor: "rgba(99, 102, 241, 0.4)",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  faceTag: {
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  faceTagText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  faceTagAnswer: {
    backgroundColor: colors.primarySubtle,
  },
  faceTagTextAnswer: {
    color: colors.primary,
  },
  stageTag: {
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  stageTagText: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  contentContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: spacing.lg,
  },
  promptText: {
    ...typography.heading2,
    fontSize: 20,
    color: colors.textPrimary,
    textAlign: "center",
    lineHeight: 28,
  },
  answerText: {
    ...typography.body,
    fontSize: 18,
    color: colors.textPrimary,
    textAlign: "center",
    lineHeight: 26,
    fontWeight: "500",
  },
  cardFooter: {
    alignItems: "center",
  },
  tapPrompt: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 11,
  },
});
