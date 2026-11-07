import {
  createMyNote,
  deleteMyNote,
  getMyNotes,
  getMyNotesForSubject,
  updateMyNote,
  type GetMyNotesData,
} from "../../dataconnect-generated/admin";
import { getAuthenticatedUser, type AuthHelperOptions } from "./auth-helper";
import {
  getFirebaseDataConnectContext,
  type FirebaseDataConnectContext,
} from "./data-connect";
import { toApiUuid, toDataConnectUuid } from "./subject-data";

type DataConnectNote = GetMyNotesData["notes"][number];

export type NoteApiRecord = Omit<DataConnectNote, "id" | "subjectId" | "topicId"> & {
  id: string;
  subjectId?: string | null;
  topicId?: string | null;
};

export type NotesApiBackend =
  | { kind: "firebase"; context: FirebaseDataConnectContext; userId: string }
  | { kind: "prisma"; context: null; userId: string }
  | { kind: "unauthorized"; context: null; userId: null };

export function isFirebaseSqlConnectNotesEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_NOTES_ENABLED === "true";
}

export async function resolveNotesApiBackend(
  request?: Request,
  options?: AuthHelperOptions
): Promise<NotesApiBackend> {
  if (isFirebaseSqlConnectNotesEnabled()) {
    const context = await getFirebaseDataConnectContext(request);
    return context
      ? { kind: "firebase", context, userId: context.user.id }
      : { kind: "unauthorized", context: null, userId: null };
  }
  const { user } = await getAuthenticatedUser(request, options);
  return user
    ? { kind: "prisma", context: null, userId: user.id }
    : { kind: "unauthorized", context: null, userId: null };
}

export function mapNoteDataConnectToApi(note: DataConnectNote): NoteApiRecord {
  return {
    ...note,
    id: toApiUuid(note.id),
    subjectId: note.subjectId == null ? note.subjectId : toApiUuid(note.subjectId),
    topicId: note.topicId == null ? note.topicId : toApiUuid(note.topicId),
  };
}

function toOptionalDataConnectUuid(value: string | null | undefined): string | null {
  if (value == null || value === "") return null;
  const normalized = toDataConnectUuid(value);
  if (!normalized) throw new Error("Invalid note relationship ID.");
  return normalized;
}

export async function getFirebaseNotesForApi(
  context: FirebaseDataConnectContext,
  subjectId?: string
): Promise<NoteApiRecord[]> {
  if (!subjectId) {
    const response = await getMyNotes(context.dataConnect, context.userOptions);
    return response.data.notes.map(mapNoteDataConnectToApi);
  }
  const normalizedSubjectId = toDataConnectUuid(subjectId);
  if (!normalizedSubjectId) return [];
  const response = await getMyNotesForSubject(
    context.dataConnect,
    { subjectId: normalizedSubjectId },
    context.userOptions
  );
  return response.data.notes.map(mapNoteDataConnectToApi);
}

export async function getFirebaseNoteForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<NoteApiRecord | null> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return null;
  const response = await getMyNotes(context.dataConnect, context.userOptions);
  const note = response.data.notes.find(
    (candidate) => toDataConnectUuid(candidate.id) === normalizedId
  );
  return note ? mapNoteDataConnectToApi(note) : null;
}

export async function createFirebaseNoteForApi(
  context: FirebaseDataConnectContext,
  values: {
    title: string;
    content: string;
    subjectId: string | null;
    topicId: string | null;
  }
): Promise<NoteApiRecord> {
  const created = await createMyNote(
    context.dataConnect,
    {
      title: values.title,
      content: values.content,
      subjectId: toOptionalDataConnectUuid(values.subjectId),
      topicId: toOptionalDataConnectUuid(values.topicId),
    },
    context.userOptions
  );
  const note = await getFirebaseNoteForApi(context, created.data.note_insert.id);
  if (!note) throw new Error("Created note could not be reloaded.");
  return note;
}

export async function updateFirebaseNoteForApi(
  context: FirebaseDataConnectContext,
  id: string,
  changes: {
    title?: string;
    content?: string;
    subjectId?: string | null;
    topicId?: string | null;
    summary?: string | null;
    keyConcepts?: string | null;
  }
): Promise<NoteApiRecord | null> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return null;
  const current = await getFirebaseNoteForApi(context, normalizedId);
  if (!current) return null;

  const updated = await updateMyNote(
    context.dataConnect,
    {
      id: normalizedId,
      subjectId: changes.subjectId === undefined
        ? toOptionalDataConnectUuid(current.subjectId)
        : toOptionalDataConnectUuid(changes.subjectId),
      topicId: changes.topicId === undefined
        ? toOptionalDataConnectUuid(current.topicId)
        : toOptionalDataConnectUuid(changes.topicId),
      title: changes.title ?? current.title,
      content: changes.content ?? current.content,
      summary: changes.summary === undefined ? current.summary ?? null : changes.summary,
      keyConcepts: changes.keyConcepts === undefined
        ? current.keyConcepts ?? null
        : changes.keyConcepts,
    },
    context.userOptions
  );
  if (!updated.data.note_update) return null;
  return getFirebaseNoteForApi(context, normalizedId);
}

export async function deleteFirebaseNoteForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<boolean> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return false;
  const deleted = await deleteMyNote(
    context.dataConnect,
    { id: normalizedId },
    context.userOptions
  );
  return Boolean(deleted.data.note_delete);
}