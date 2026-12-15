import {
  deleteMyQuiz,
  getMyQuizzes,
  type GetMyQuizzesData,
} from "../../dataconnect-generated/admin";
import { getAuthenticatedUser } from "./auth-helper";
import {
  getFirebaseDataConnectContext,
  type FirebaseDataConnectContext,
} from "./data-connect";
import { toApiUuid, toDataConnectUuid } from "./subject-data";

type DataConnectQuiz = GetMyQuizzesData["quizzes"][number];

export type QuizApiRecord = Omit<
  DataConnectQuiz,
  "id" | "subjectId" | "topicId" | "noteId" | "questions" | "attempts"
> & {
  id: string;
  subjectId?: string | null;
  topicId?: string | null;
  noteId?: string | null;
  questions: Array<
    Omit<DataConnectQuiz["questions"][number], "id" | "quizId"> & {
      id: string;
      quizId: string;
    }
  >;
  attempts: Array<
    Omit<DataConnectQuiz["attempts"][number], "id" | "quizId"> & {
      id: string;
      quizId: string;
    }
  >;
};

export type QuizApiBackend =
  | {
      kind: "firebase";
      context: FirebaseDataConnectContext;
      userId: string;
    }
  | {
      kind: "prisma";
      context: null;
      userId: string;
    }
  | {
      kind: "unauthorized";
      context: null;
      userId: null;
    };

export function isFirebaseSqlConnectQuizzesEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_QUIZZES_ENABLED === "true";
}

export async function resolveQuizApiBackend(
  request?: Request
): Promise<QuizApiBackend> {
  if (isFirebaseSqlConnectQuizzesEnabled()) {
    const context = await getFirebaseDataConnectContext(request);
    return context
      ? { kind: "firebase", context, userId: context.user.id }
      : { kind: "unauthorized", context: null, userId: null };
  }

  const { user } = await getAuthenticatedUser(request);
  return user
    ? { kind: "prisma", context: null, userId: user.id }
    : { kind: "unauthorized", context: null, userId: null };
}


export function mapQuizDataConnectToApi(quiz: DataConnectQuiz): QuizApiRecord {
  return {
    ...quiz,
    id: toApiUuid(quiz.id),
    subjectId: quiz.subjectId == null ? quiz.subjectId : toApiUuid(quiz.subjectId),
    topicId: quiz.topicId == null ? quiz.topicId : toApiUuid(quiz.topicId),
    noteId: quiz.noteId == null ? quiz.noteId : toApiUuid(quiz.noteId),
    questions: quiz.questions.map((question) => ({
      ...question,
      id: toApiUuid(question.id),
      quizId: toApiUuid(question.quizId),
    })),
    attempts: quiz.attempts.map((attempt) => ({
      ...attempt,
      id: toApiUuid(attempt.id),
      quizId: toApiUuid(attempt.quizId),
    })),
  };
}

/** Fetch every page because Prisma's current endpoint returns every quiz. */
export async function getFirebaseQuizzesForApi(
  context: FirebaseDataConnectContext
): Promise<QuizApiRecord[]> {
  const pageSize = 100;
  const quizzes: DataConnectQuiz[] = [];
  let offset = 0;

  while (true) {
    const response = await getMyQuizzes(
      context.dataConnect,
      { limit: pageSize, offset },
      context.userOptions
    );
    quizzes.push(...response.data.quizzes);
    if (response.data.quizzes.length < pageSize) break;
    offset += response.data.quizzes.length;
  }

  return quizzes.map(mapQuizDataConnectToApi);
}

export async function deleteFirebaseQuizForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<boolean> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return false;

  const quizzes = await getFirebaseQuizzesForApi(context);
  const owned = quizzes.some((q) => toDataConnectUuid(q.id) === normalizedId);
  if (!owned) return false;

  try {
    const response = await deleteMyQuiz(
      context.dataConnect,
      { id: normalizedId },
      context.userOptions
    );
    return Boolean(response.data.quiz_delete);
  } catch {
    return false;
  }
}