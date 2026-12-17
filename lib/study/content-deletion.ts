/**
 * lib/study/content-deletion.ts
 *
 * Ownership-verified transactional deletion helpers for Quizzes, FlashcardDecks,
 * and Flashcards. Returns false when the target record does not exist or belongs
 * to another user.
 */

export async function deleteUserQuiz(
  dbClient: any,
  quizId: string,
  userId: string
): Promise<boolean> {
  const existing = await dbClient.quiz.findFirst({
    where: { id: quizId, userId },
    select: { id: true },
  });

  if (!existing) {
    return false;
  }

  await dbClient.$transaction(async (tx: any) => {
    await tx.quizQuestion.deleteMany({
      where: { quizId: existing.id },
    });
    await tx.quizAttempt.deleteMany({
      where: { quizId: existing.id, userId },
    });
    await tx.quiz.delete({
      where: { id: existing.id },
    });
  });

  return true;
}

export async function deleteUserFlashcardDeck(
  dbClient: any,
  deckId: string,
  userId: string
): Promise<boolean> {
  const existing = await dbClient.flashcardDeck.findFirst({
    where: { id: deckId, userId },
    select: { id: true },
  });

  if (!existing) {
    return false;
  }

  await dbClient.$transaction(async (tx: any) => {
    await tx.flashcard.deleteMany({
      where: { deckId: existing.id },
    });
    await tx.flashcardDeck.delete({
      where: { id: existing.id },
    });
  });

  return true;
}

export async function deleteUserFlashcardCard(
  dbClient: any,
  cardId: string,
  userId: string
): Promise<boolean> {
  const existing = await dbClient.flashcard.findFirst({
    where: {
      id: cardId,
      deck: { userId },
    },
    select: { id: true },
  });

  if (!existing) {
    return false;
  }

  await dbClient.flashcard.delete({
    where: { id: existing.id },
  });

  return true;
}
