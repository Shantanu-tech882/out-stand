import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;


export enum PaymentStatus {
  PENDING = "PENDING",
  PAID = "PAID",
  FAILED = "FAILED",
  REFUNDED = "REFUNDED",
};

export enum PaymentType {
  SUBSCRIPTION = "SUBSCRIPTION",
  CREDIT_PACK = "CREDIT_PACK",
};

export enum PreferredStudyPeriod {
  MORNING = "MORNING",
  AFTERNOON = "AFTERNOON",
  EVENING = "EVENING",
  NIGHT = "NIGHT",
  FLEXIBLE = "FLEXIBLE",
};

export enum PriorityLevel {
  HIGH = "HIGH",
  MEDIUM = "MEDIUM",
  REVIEW = "REVIEW",
};

export enum ReservationStatus {
  PENDING = "PENDING",
  STALE_UNKNOWN = "STALE_UNKNOWN",
  SETTLED = "SETTLED",
  RELEASED = "RELEASED",
  EXPIRED = "EXPIRED",
};

export enum SubscriptionTier {
  FREE = "FREE",
  PRO = "PRO",
  ULTRA = "ULTRA",
};

export enum TopicStatus {
  PENDING = "PENDING",
  WEAK = "WEAK",
  COMPLETED = "COMPLETED",
};



export interface AICreditReservation_Key {
  id: UUIDString;
  __typename?: 'AICreditReservation_Key';
}

export interface AIModelRegistry_Key {
  id: string;
  __typename?: 'AIModelRegistry_Key';
}

export interface AIUsageLog_Key {
  id: UUIDString;
  __typename?: 'AIUsageLog_Key';
}

export interface AdminCreateUserAchievementData {
  userAchievement_insert: UserAchievement_Key;
}

export interface AdminCreateUserAchievementVariables {
  userId: string;
  achievementKey: string;
}

export interface AdminCreateUserGamificationProfileData {
  gamificationProfile_insert: GamificationProfile_Key;
}

export interface AdminCreateUserGamificationProfileVariables {
  userId: string;
  xp: number;
  level: number;
  streakDays: number;
  lastStudyDate?: TimestampString | null;
}

export interface AdminDeleteUserAchievementData {
  userAchievement_delete?: UserAchievement_Key | null;
}

export interface AdminDeleteUserAchievementVariables {
  userId: string;
  achievementKey: string;
}

export interface AdminDeleteUserGamificationProfileData {
  gamificationProfile_delete?: GamificationProfile_Key | null;
}

export interface AdminDeleteUserGamificationProfileVariables {
  userId: string;
}

export interface AdminUpdateUserGamificationProfileData {
  gamificationProfile_update?: GamificationProfile_Key | null;
}

export interface AdminUpdateUserGamificationProfileVariables {
  userId: string;
  xp: number;
  level: number;
  streakDays: number;
  lastStudyDate?: TimestampString | null;
}

export interface CreateMyFlashcardData {
  flashcard_insert: Flashcard_Key;
}

export interface CreateMyFlashcardDeckData {
  flashcardDeck_insert: FlashcardDeck_Key;
}

export interface CreateMyFlashcardDeckVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
}

export interface CreateMyFlashcardVariables {
  deckId: UUIDString;
  topicId?: UUIDString | null;
  front: string;
  back: string;
}

export interface CreateMyNoteData {
  note_insert: Note_Key;
}

export interface CreateMyNoteVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  content: string;
}

export interface CreateMyProfileData {
  profile_insert: Profile_Key;
}

export interface CreateMyProfileVariables {
  userId: string;
  name: string;
  university: string;
}

export interface CreateMyQuizData {
  quiz_insert: Quiz_Key;
}

export interface CreateMyQuizQuestionData {
  quizQuestion_insert: QuizQuestion_Key;
}

export interface CreateMyQuizQuestionVariables {
  quizId: UUIDString;
  question: string;
  type: string;
  options: string;
  answer: string;
  explanation: string;
}

export interface CreateMyQuizVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  noteId?: UUIDString | null;
  title: string;
  difficulty: string;
}

export interface CreateMyStudyPlanData {
  studyPlan_update?: StudyPlan_Key | null;
  studyPlan_insert: StudyPlan_Key;
}

export interface CreateMyStudyPlanVariables {
  version: number;
  summary?: string | null;
}

export interface CreateMyStudyPreferenceData {
  studyPreference_insert: StudyPreference_Key;
}

export interface CreateMyStudyPreferenceVariables {
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: PreferredStudyPeriod;
}

export interface CreateMyStudyTaskData {
  studyTask_insert: StudyTask_Key;
}

export interface CreateMyStudyTaskVariables {
  planId: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  subjectName: string;
  date: TimestampString;
  durationMinutes: number;
  actualMinutes: number;
  priority: PriorityLevel;
  taskType: string;
  reason?: string | null;
  completed: boolean;
  completedAt?: TimestampString | null;
}

export interface CreateMySubjectData {
  subject_insert: Subject_Key;
}

export interface CreateMySubjectVariables {
  name: string;
  examDate: TimestampString;
}

export interface CreateMyTopicData {
  topic_insert: Topic_Key;
}

export interface CreateMyTopicVariables {
  subjectId: UUIDString;
  name: string;
  confidence: number;
  status: TopicStatus;
}

export interface DeleteMyFlashcardData {
  flashcard_delete?: Flashcard_Key | null;
}

export interface DeleteMyFlashcardDeckData {
  flashcardDeck_delete?: FlashcardDeck_Key | null;
}

export interface DeleteMyFlashcardDeckVariables {
  id: UUIDString;
}

export interface DeleteMyFlashcardVariables {
  id: UUIDString;
}

export interface DeleteMyNoteData {
  note_delete?: Note_Key | null;
}

export interface DeleteMyNoteVariables {
  id: UUIDString;
}

export interface DeleteMyQuizData {
  quiz_delete?: Quiz_Key | null;
}

export interface DeleteMyQuizQuestionData {
  quizQuestion_delete?: QuizQuestion_Key | null;
}

export interface DeleteMyQuizQuestionVariables {
  id: UUIDString;
}

export interface DeleteMyQuizVariables {
  id: UUIDString;
}

export interface DeleteMyStudyPlanData {
  studyPlan_delete?: StudyPlan_Key | null;
}

export interface DeleteMyStudyPlanVariables {
  id: UUIDString;
}

export interface DeleteMyStudyTaskData {
  studyTask_delete?: StudyTask_Key | null;
}

export interface DeleteMyStudyTaskVariables {
  id: UUIDString;
}

export interface DeleteMySubjectData {
  subject_delete?: Subject_Key | null;
}

export interface DeleteMySubjectVariables {
  id: UUIDString;
}

export interface DeleteMyTopicData {
  topic_delete?: Topic_Key | null;
}

export interface DeleteMyTopicVariables {
  id: UUIDString;
}

export interface FlashcardDeck_Key {
  id: UUIDString;
  __typename?: 'FlashcardDeck_Key';
}

export interface Flashcard_Key {
  id: UUIDString;
  __typename?: 'Flashcard_Key';
}

export interface GamificationProfile_Key {
  id: UUIDString;
  __typename?: 'GamificationProfile_Key';
}

export interface GetAvailableAiModelsData {
  aIModelRegistries: ({
    id: string;
    provider: string;
    displayName: string;
    description: string;
    capability: string;
    creditCost: number;
    available: boolean;
    requiredTier: SubscriptionTier;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & AIModelRegistry_Key)[];
}

export interface GetMyAchievementsData {
  userAchievements: ({
    id: UUIDString;
    userId: string;
    achievementKey: string;
    unlockedAt: TimestampString;
  } & UserAchievement_Key)[];
}

export interface GetMyAchievementsVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyActiveStudyPlanTasksData {
  studyPlans: ({
    id: UUIDString;
    version: number;
    summary?: string | null;
    tasks: ({
      id: UUIDString;
      planId: UUIDString;
      subjectId?: UUIDString | null;
      topicId?: UUIDString | null;
      title: string;
      subjectName: string;
      date: TimestampString;
      durationMinutes: number;
      actualMinutes: number;
      priority: PriorityLevel;
      taskType: string;
      reason?: string | null;
      completed: boolean;
      completedAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & StudyTask_Key)[];
  } & StudyPlan_Key)[];
}

export interface GetMyActiveStudyPlanTasksVariables {
  startDate: TimestampString;
  endDate: TimestampString;
}

export interface GetMyAiUsageLogsData {
  aIUsageLogs: ({
    id: UUIDString;
    userId: string;
    modelId: string;
    feature: string;
    creditsUsed: number;
    status: string;
    createdAt: TimestampString;
  } & AIUsageLog_Key)[];
}

export interface GetMyAiUsageLogsVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyCreditReservationsData {
  aICreditReservations: ({
    id: UUIDString;
    userId: string;
    modelId: string;
    feature: string;
    creditsReserved: number;
    status: ReservationStatus;
    billingCycleStart: TimestampString;
    billingCycleEnd: TimestampString;
    settledAt?: TimestampString | null;
    releasedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & AICreditReservation_Key)[];
}

export interface GetMyCreditReservationsVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyFlashcardDecksData {
  flashcardDecks: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    createdAt: TimestampString;
    cards: ({
      id: UUIDString;
      deckId: UUIDString;
      topicId?: UUIDString | null;
      front: string;
      back: string;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Flashcard_Key)[];
  } & FlashcardDeck_Key)[];
}

export interface GetMyFlashcardDecksVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyGamificationProfileData {
  gamificationProfiles: ({
    id: UUIDString;
    userId: string;
    xp: number;
    level: number;
    streakDays: number;
    lastStudyDate?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & GamificationProfile_Key)[];
}

export interface GetMyNotesData {
  notes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    content: string;
    summary?: string | null;
    keyConcepts?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Note_Key)[];
}

export interface GetMyNotesForSubjectData {
  notes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    content: string;
    summary?: string | null;
    keyConcepts?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Note_Key)[];
}

export interface GetMyNotesForSubjectVariables {
  subjectId: UUIDString;
}

export interface GetMyPaymentsData {
  payments: ({
    id: UUIDString;
    userId: string;
    amount: number;
    currency: string;
    type: PaymentType;
    tier?: SubscriptionTier | null;
    creditsPurchased?: number | null;
    status: PaymentStatus;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Payment_Key)[];
}

export interface GetMyPaymentsVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyProfileData {
  profiles: ({
    id: UUIDString;
    userId: string;
    name: string;
    university: string;
    onboardingCompleted: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Profile_Key)[];
}

export interface GetMyProfileVariables {
  userId: string;
}

export interface GetMyQuizzesData {
  quizzes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    noteId?: UUIDString | null;
    title: string;
    difficulty: string;
    createdAt: TimestampString;
    questions: ({
      id: UUIDString;
      quizId: UUIDString;
      question: string;
      type: string;
      options: string;
      answer: string;
      explanation: string;
    } & QuizQuestion_Key)[];
    attempts: ({
      id: UUIDString;
      userId: string;
      quizId: UUIDString;
      score: number;
      totalQuestions: number;
      createdAt: TimestampString;
    } & QuizAttempt_Key)[];
  } & Quiz_Key)[];
}

export interface GetMyQuizzesVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyReviewTopicsData {
  topics: ({
    id: UUIDString;
    subjectId: UUIDString;
    name: string;
    confidence: number;
    status: TopicStatus;
    reviewStage: number;
    lastReviewedAt?: TimestampString | null;
    nextReviewAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    subject: {
      name: string;
    };
  } & Topic_Key)[];
}

export interface GetMyReviewTopicsVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyStudyPlansData {
  studyPlans: ({
    id: UUIDString;
    userId: string;
    version: number;
    isActive: boolean;
    summary?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    tasks: ({
      id: UUIDString;
      planId: UUIDString;
      subjectId?: UUIDString | null;
      topicId?: UUIDString | null;
      title: string;
      subjectName: string;
      date: TimestampString;
      durationMinutes: number;
      actualMinutes: number;
      priority: PriorityLevel;
      taskType: string;
      reason?: string | null;
      completed: boolean;
      completedAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & StudyTask_Key)[];
  } & StudyPlan_Key)[];
}

export interface GetMyStudyPlansVariables {
  limit?: number | null;
  offset?: number | null;
}

export interface GetMyStudyPreferenceData {
  studyPreferences: ({
    id: UUIDString;
    userId: string;
    weekdayMinutes: number;
    weekendMinutes: number;
    preferredPeriod: PreferredStudyPeriod;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & StudyPreference_Key)[];
}

export interface GetMySubjectTopicsData {
  subjects: ({
    id: UUIDString;
    topics: ({
      id: UUIDString;
      subjectId: UUIDString;
      name: string;
      confidence: number;
      status: TopicStatus;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Topic_Key)[];
  } & Subject_Key)[];
}

export interface GetMySubjectTopicsVariables {
  subjectId: UUIDString;
}

export interface GetMySubjectsData {
  subjects: ({
    id: UUIDString;
    userId: string;
    name: string;
    examDate: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    topics: ({
      id: UUIDString;
      subjectId: UUIDString;
      name: string;
      confidence: number;
      status: TopicStatus;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Topic_Key)[];
  } & Subject_Key)[];
}

export interface GetMySubscriptionData {
  userSubscriptions: ({
    id: UUIDString;
    userId: string;
    tier: SubscriptionTier;
    monthlyCredits: number;
    extraCredits: number;
    renewsAt: TimestampString;
    version: number;
    pendingCredits: number;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserSubscription_Key)[];
}

export interface Note_Key {
  id: UUIDString;
  __typename?: 'Note_Key';
}

export interface Payment_Key {
  id: UUIDString;
  __typename?: 'Payment_Key';
}

export interface Profile_Key {
  id: UUIDString;
  __typename?: 'Profile_Key';
}

export interface QuizAttempt_Key {
  id: UUIDString;
  __typename?: 'QuizAttempt_Key';
}

export interface QuizQuestion_Key {
  id: UUIDString;
  __typename?: 'QuizQuestion_Key';
}

export interface Quiz_Key {
  id: UUIDString;
  __typename?: 'Quiz_Key';
}

export interface RecordMyQuizAttemptData {
  quizAttempt_insert: QuizAttempt_Key;
}

export interface RecordMyQuizAttemptVariables {
  quizId: UUIDString;
  score: number;
  totalQuestions: number;
}

export interface StudyPlan_Key {
  id: UUIDString;
  __typename?: 'StudyPlan_Key';
}

export interface StudyPreference_Key {
  id: UUIDString;
  __typename?: 'StudyPreference_Key';
}

export interface StudyTask_Key {
  id: UUIDString;
  __typename?: 'StudyTask_Key';
}

export interface Subject_Key {
  id: UUIDString;
  __typename?: 'Subject_Key';
}

export interface Topic_Key {
  id: UUIDString;
  __typename?: 'Topic_Key';
}

export interface UpdateMyFlashcardData {
  flashcard_update?: Flashcard_Key | null;
}

export interface UpdateMyFlashcardDeckData {
  flashcardDeck_update?: FlashcardDeck_Key | null;
}

export interface UpdateMyFlashcardDeckVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
}

export interface UpdateMyFlashcardVariables {
  id: UUIDString;
  topicId?: UUIDString | null;
  front: string;
  back: string;
  reviewStage: number;
  lastReviewedAt?: TimestampString | null;
  nextReviewAt?: TimestampString | null;
}

export interface UpdateMyNoteData {
  note_update?: Note_Key | null;
}

export interface UpdateMyNoteVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  content: string;
  summary?: string | null;
  keyConcepts?: string | null;
}

export interface UpdateMyProfileData {
  profile_update?: Profile_Key | null;
}

export interface UpdateMyProfileVariables {
  name: string;
  university: string;
  onboardingCompleted: boolean;
}

export interface UpdateMyQuizData {
  quiz_update?: Quiz_Key | null;
}

export interface UpdateMyQuizQuestionData {
  quizQuestion_update?: QuizQuestion_Key | null;
}

export interface UpdateMyQuizQuestionVariables {
  id: UUIDString;
  question: string;
  type: string;
  options: string;
  answer: string;
  explanation: string;
}

export interface UpdateMyQuizVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  noteId?: UUIDString | null;
  title: string;
  difficulty: string;
}

export interface UpdateMyStudyPlanData {
  studyPlan_update?: StudyPlan_Key | null;
}

export interface UpdateMyStudyPlanVariables {
  id: UUIDString;
  summary?: string | null;
}

export interface UpdateMyStudyPreferenceData {
  studyPreference_update?: StudyPreference_Key | null;
}

export interface UpdateMyStudyPreferenceVariables {
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: PreferredStudyPeriod;
}

export interface UpdateMyStudyTaskData {
  studyTask_update?: StudyTask_Key | null;
}

export interface UpdateMyStudyTaskVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  subjectName: string;
  date: TimestampString;
  durationMinutes: number;
  actualMinutes: number;
  priority: PriorityLevel;
  taskType: string;
  reason?: string | null;
  completed: boolean;
  completedAt?: TimestampString | null;
}

export interface UpdateMySubjectData {
  subject_update?: Subject_Key | null;
}

export interface UpdateMySubjectVariables {
  id: UUIDString;
  name: string;
  examDate: TimestampString;
}

export interface UpdateMyTopicData {
  topic_update?: Topic_Key | null;
}

export interface UpdateMyTopicReviewData {
  topic_update?: Topic_Key | null;
}

export interface UpdateMyTopicReviewVariables {
  id: UUIDString;
  reviewStage: number;
  lastReviewedAt: TimestampString;
  nextReviewAt?: TimestampString | null;
  status: TopicStatus;
}

export interface UpdateMyTopicVariables {
  id: UUIDString;
  confidence: number;
  status: TopicStatus;
}

export interface UserAchievement_Key {
  id: UUIDString;
  __typename?: 'UserAchievement_Key';
}

export interface UserSubscription_Key {
  id: UUIDString;
  __typename?: 'UserSubscription_Key';
}

interface GetMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyProfileVariables): QueryRef<GetMyProfileData, GetMyProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMyProfileVariables): QueryRef<GetMyProfileData, GetMyProfileVariables>;
  operationName: string;
}
export const getMyProfileRef: GetMyProfileRef;

export function getMyProfile(vars: GetMyProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, GetMyProfileVariables>;
export function getMyProfile(dc: DataConnect, vars: GetMyProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, GetMyProfileVariables>;

interface CreateMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyProfileVariables): MutationRef<CreateMyProfileData, CreateMyProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyProfileVariables): MutationRef<CreateMyProfileData, CreateMyProfileVariables>;
  operationName: string;
}
export const createMyProfileRef: CreateMyProfileRef;

export function createMyProfile(vars: CreateMyProfileVariables): MutationPromise<CreateMyProfileData, CreateMyProfileVariables>;
export function createMyProfile(dc: DataConnect, vars: CreateMyProfileVariables): MutationPromise<CreateMyProfileData, CreateMyProfileVariables>;

interface GetMySubjectsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMySubjectsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMySubjectsData, undefined>;
  operationName: string;
}
export const getMySubjectsRef: GetMySubjectsRef;

export function getMySubjects(options?: ExecuteQueryOptions): QueryPromise<GetMySubjectsData, undefined>;
export function getMySubjects(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMySubjectsData, undefined>;

interface CreateMySubjectRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMySubjectVariables): MutationRef<CreateMySubjectData, CreateMySubjectVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMySubjectVariables): MutationRef<CreateMySubjectData, CreateMySubjectVariables>;
  operationName: string;
}
export const createMySubjectRef: CreateMySubjectRef;

export function createMySubject(vars: CreateMySubjectVariables): MutationPromise<CreateMySubjectData, CreateMySubjectVariables>;
export function createMySubject(dc: DataConnect, vars: CreateMySubjectVariables): MutationPromise<CreateMySubjectData, CreateMySubjectVariables>;

interface UpdateMySubjectRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMySubjectVariables): MutationRef<UpdateMySubjectData, UpdateMySubjectVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMySubjectVariables): MutationRef<UpdateMySubjectData, UpdateMySubjectVariables>;
  operationName: string;
}
export const updateMySubjectRef: UpdateMySubjectRef;

export function updateMySubject(vars: UpdateMySubjectVariables): MutationPromise<UpdateMySubjectData, UpdateMySubjectVariables>;
export function updateMySubject(dc: DataConnect, vars: UpdateMySubjectVariables): MutationPromise<UpdateMySubjectData, UpdateMySubjectVariables>;

interface DeleteMySubjectRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMySubjectVariables): MutationRef<DeleteMySubjectData, DeleteMySubjectVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMySubjectVariables): MutationRef<DeleteMySubjectData, DeleteMySubjectVariables>;
  operationName: string;
}
export const deleteMySubjectRef: DeleteMySubjectRef;

export function deleteMySubject(vars: DeleteMySubjectVariables): MutationPromise<DeleteMySubjectData, DeleteMySubjectVariables>;
export function deleteMySubject(dc: DataConnect, vars: DeleteMySubjectVariables): MutationPromise<DeleteMySubjectData, DeleteMySubjectVariables>;

interface CreateMyTopicRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyTopicVariables): MutationRef<CreateMyTopicData, CreateMyTopicVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyTopicVariables): MutationRef<CreateMyTopicData, CreateMyTopicVariables>;
  operationName: string;
}
export const createMyTopicRef: CreateMyTopicRef;

export function createMyTopic(vars: CreateMyTopicVariables): MutationPromise<CreateMyTopicData, CreateMyTopicVariables>;
export function createMyTopic(dc: DataConnect, vars: CreateMyTopicVariables): MutationPromise<CreateMyTopicData, CreateMyTopicVariables>;

interface GetMySubjectTopicsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMySubjectTopicsVariables): QueryRef<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMySubjectTopicsVariables): QueryRef<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;
  operationName: string;
}
export const getMySubjectTopicsRef: GetMySubjectTopicsRef;

export function getMySubjectTopics(vars: GetMySubjectTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;
export function getMySubjectTopics(dc: DataConnect, vars: GetMySubjectTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;

interface UpdateMyTopicRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyTopicVariables): MutationRef<UpdateMyTopicData, UpdateMyTopicVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyTopicVariables): MutationRef<UpdateMyTopicData, UpdateMyTopicVariables>;
  operationName: string;
}
export const updateMyTopicRef: UpdateMyTopicRef;

export function updateMyTopic(vars: UpdateMyTopicVariables): MutationPromise<UpdateMyTopicData, UpdateMyTopicVariables>;
export function updateMyTopic(dc: DataConnect, vars: UpdateMyTopicVariables): MutationPromise<UpdateMyTopicData, UpdateMyTopicVariables>;

interface DeleteMyTopicRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyTopicVariables): MutationRef<DeleteMyTopicData, DeleteMyTopicVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyTopicVariables): MutationRef<DeleteMyTopicData, DeleteMyTopicVariables>;
  operationName: string;
}
export const deleteMyTopicRef: DeleteMyTopicRef;

export function deleteMyTopic(vars: DeleteMyTopicVariables): MutationPromise<DeleteMyTopicData, DeleteMyTopicVariables>;
export function deleteMyTopic(dc: DataConnect, vars: DeleteMyTopicVariables): MutationPromise<DeleteMyTopicData, DeleteMyTopicVariables>;

interface GetMyNotesRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyNotesData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyNotesData, undefined>;
  operationName: string;
}
export const getMyNotesRef: GetMyNotesRef;

export function getMyNotes(options?: ExecuteQueryOptions): QueryPromise<GetMyNotesData, undefined>;
export function getMyNotes(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyNotesData, undefined>;

interface GetMyNotesForSubjectRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyNotesForSubjectVariables): QueryRef<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMyNotesForSubjectVariables): QueryRef<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;
  operationName: string;
}
export const getMyNotesForSubjectRef: GetMyNotesForSubjectRef;

export function getMyNotesForSubject(vars: GetMyNotesForSubjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;
export function getMyNotesForSubject(dc: DataConnect, vars: GetMyNotesForSubjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;

interface CreateMyNoteRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyNoteVariables): MutationRef<CreateMyNoteData, CreateMyNoteVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyNoteVariables): MutationRef<CreateMyNoteData, CreateMyNoteVariables>;
  operationName: string;
}
export const createMyNoteRef: CreateMyNoteRef;

export function createMyNote(vars: CreateMyNoteVariables): MutationPromise<CreateMyNoteData, CreateMyNoteVariables>;
export function createMyNote(dc: DataConnect, vars: CreateMyNoteVariables): MutationPromise<CreateMyNoteData, CreateMyNoteVariables>;

interface UpdateMyNoteRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyNoteVariables): MutationRef<UpdateMyNoteData, UpdateMyNoteVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyNoteVariables): MutationRef<UpdateMyNoteData, UpdateMyNoteVariables>;
  operationName: string;
}
export const updateMyNoteRef: UpdateMyNoteRef;

export function updateMyNote(vars: UpdateMyNoteVariables): MutationPromise<UpdateMyNoteData, UpdateMyNoteVariables>;
export function updateMyNote(dc: DataConnect, vars: UpdateMyNoteVariables): MutationPromise<UpdateMyNoteData, UpdateMyNoteVariables>;

interface DeleteMyNoteRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyNoteVariables): MutationRef<DeleteMyNoteData, DeleteMyNoteVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyNoteVariables): MutationRef<DeleteMyNoteData, DeleteMyNoteVariables>;
  operationName: string;
}
export const deleteMyNoteRef: DeleteMyNoteRef;

export function deleteMyNote(vars: DeleteMyNoteVariables): MutationPromise<DeleteMyNoteData, DeleteMyNoteVariables>;
export function deleteMyNote(dc: DataConnect, vars: DeleteMyNoteVariables): MutationPromise<DeleteMyNoteData, DeleteMyNoteVariables>;

interface GetMyStudyPreferenceRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyStudyPreferenceData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyStudyPreferenceData, undefined>;
  operationName: string;
}
export const getMyStudyPreferenceRef: GetMyStudyPreferenceRef;

export function getMyStudyPreference(options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPreferenceData, undefined>;
export function getMyStudyPreference(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPreferenceData, undefined>;

interface CreateMyStudyPreferenceRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyStudyPreferenceVariables): MutationRef<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyStudyPreferenceVariables): MutationRef<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;
  operationName: string;
}
export const createMyStudyPreferenceRef: CreateMyStudyPreferenceRef;

export function createMyStudyPreference(vars: CreateMyStudyPreferenceVariables): MutationPromise<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;
export function createMyStudyPreference(dc: DataConnect, vars: CreateMyStudyPreferenceVariables): MutationPromise<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;

interface UpdateMyStudyPreferenceRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyStudyPreferenceVariables): MutationRef<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyStudyPreferenceVariables): MutationRef<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;
  operationName: string;
}
export const updateMyStudyPreferenceRef: UpdateMyStudyPreferenceRef;

export function updateMyStudyPreference(vars: UpdateMyStudyPreferenceVariables): MutationPromise<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;
export function updateMyStudyPreference(dc: DataConnect, vars: UpdateMyStudyPreferenceVariables): MutationPromise<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;

interface GetMyStudyPlansRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyStudyPlansVariables): QueryRef<GetMyStudyPlansData, GetMyStudyPlansVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyStudyPlansVariables): QueryRef<GetMyStudyPlansData, GetMyStudyPlansVariables>;
  operationName: string;
}
export const getMyStudyPlansRef: GetMyStudyPlansRef;

export function getMyStudyPlans(vars?: GetMyStudyPlansVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPlansData, GetMyStudyPlansVariables>;
export function getMyStudyPlans(dc: DataConnect, vars?: GetMyStudyPlansVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPlansData, GetMyStudyPlansVariables>;

interface GetMyActiveStudyPlanTasksRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyActiveStudyPlanTasksVariables): QueryRef<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMyActiveStudyPlanTasksVariables): QueryRef<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;
  operationName: string;
}
export const getMyActiveStudyPlanTasksRef: GetMyActiveStudyPlanTasksRef;

export function getMyActiveStudyPlanTasks(vars: GetMyActiveStudyPlanTasksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;
export function getMyActiveStudyPlanTasks(dc: DataConnect, vars: GetMyActiveStudyPlanTasksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;

interface GetMyQuizzesRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyQuizzesVariables): QueryRef<GetMyQuizzesData, GetMyQuizzesVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyQuizzesVariables): QueryRef<GetMyQuizzesData, GetMyQuizzesVariables>;
  operationName: string;
}
export const getMyQuizzesRef: GetMyQuizzesRef;

export function getMyQuizzes(vars?: GetMyQuizzesVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyQuizzesData, GetMyQuizzesVariables>;
export function getMyQuizzes(dc: DataConnect, vars?: GetMyQuizzesVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyQuizzesData, GetMyQuizzesVariables>;

interface GetMyFlashcardDecksRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyFlashcardDecksVariables): QueryRef<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyFlashcardDecksVariables): QueryRef<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;
  operationName: string;
}
export const getMyFlashcardDecksRef: GetMyFlashcardDecksRef;

export function getMyFlashcardDecks(vars?: GetMyFlashcardDecksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;
export function getMyFlashcardDecks(dc: DataConnect, vars?: GetMyFlashcardDecksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;

interface GetMyGamificationProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyGamificationProfileData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyGamificationProfileData, undefined>;
  operationName: string;
}
export const getMyGamificationProfileRef: GetMyGamificationProfileRef;

export function getMyGamificationProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyGamificationProfileData, undefined>;
export function getMyGamificationProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyGamificationProfileData, undefined>;

interface GetMyAchievementsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyAchievementsVariables): QueryRef<GetMyAchievementsData, GetMyAchievementsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyAchievementsVariables): QueryRef<GetMyAchievementsData, GetMyAchievementsVariables>;
  operationName: string;
}
export const getMyAchievementsRef: GetMyAchievementsRef;

export function getMyAchievements(vars?: GetMyAchievementsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAchievementsData, GetMyAchievementsVariables>;
export function getMyAchievements(dc: DataConnect, vars?: GetMyAchievementsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAchievementsData, GetMyAchievementsVariables>;

interface GetMyCreditReservationsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyCreditReservationsVariables): QueryRef<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyCreditReservationsVariables): QueryRef<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;
  operationName: string;
}
export const getMyCreditReservationsRef: GetMyCreditReservationsRef;

export function getMyCreditReservations(vars?: GetMyCreditReservationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;
export function getMyCreditReservations(dc: DataConnect, vars?: GetMyCreditReservationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;

interface GetMySubscriptionRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMySubscriptionData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMySubscriptionData, undefined>;
  operationName: string;
}
export const getMySubscriptionRef: GetMySubscriptionRef;

export function getMySubscription(options?: ExecuteQueryOptions): QueryPromise<GetMySubscriptionData, undefined>;
export function getMySubscription(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMySubscriptionData, undefined>;

interface GetAvailableAiModelsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetAvailableAiModelsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetAvailableAiModelsData, undefined>;
  operationName: string;
}
export const getAvailableAiModelsRef: GetAvailableAiModelsRef;

export function getAvailableAiModels(options?: ExecuteQueryOptions): QueryPromise<GetAvailableAiModelsData, undefined>;
export function getAvailableAiModels(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetAvailableAiModelsData, undefined>;

interface GetMyAiUsageLogsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyAiUsageLogsVariables): QueryRef<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyAiUsageLogsVariables): QueryRef<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;
  operationName: string;
}
export const getMyAiUsageLogsRef: GetMyAiUsageLogsRef;

export function getMyAiUsageLogs(vars?: GetMyAiUsageLogsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;
export function getMyAiUsageLogs(dc: DataConnect, vars?: GetMyAiUsageLogsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;

interface GetMyPaymentsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyPaymentsVariables): QueryRef<GetMyPaymentsData, GetMyPaymentsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyPaymentsVariables): QueryRef<GetMyPaymentsData, GetMyPaymentsVariables>;
  operationName: string;
}
export const getMyPaymentsRef: GetMyPaymentsRef;

export function getMyPayments(vars?: GetMyPaymentsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyPaymentsData, GetMyPaymentsVariables>;
export function getMyPayments(dc: DataConnect, vars?: GetMyPaymentsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyPaymentsData, GetMyPaymentsVariables>;

interface UpdateMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyProfileVariables): MutationRef<UpdateMyProfileData, UpdateMyProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyProfileVariables): MutationRef<UpdateMyProfileData, UpdateMyProfileVariables>;
  operationName: string;
}
export const updateMyProfileRef: UpdateMyProfileRef;

export function updateMyProfile(vars: UpdateMyProfileVariables): MutationPromise<UpdateMyProfileData, UpdateMyProfileVariables>;
export function updateMyProfile(dc: DataConnect, vars: UpdateMyProfileVariables): MutationPromise<UpdateMyProfileData, UpdateMyProfileVariables>;

interface CreateMyStudyPlanRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyStudyPlanVariables): MutationRef<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyStudyPlanVariables): MutationRef<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;
  operationName: string;
}
export const createMyStudyPlanRef: CreateMyStudyPlanRef;

export function createMyStudyPlan(vars: CreateMyStudyPlanVariables): MutationPromise<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;
export function createMyStudyPlan(dc: DataConnect, vars: CreateMyStudyPlanVariables): MutationPromise<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;

interface UpdateMyStudyPlanRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyStudyPlanVariables): MutationRef<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyStudyPlanVariables): MutationRef<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;
  operationName: string;
}
export const updateMyStudyPlanRef: UpdateMyStudyPlanRef;

export function updateMyStudyPlan(vars: UpdateMyStudyPlanVariables): MutationPromise<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;
export function updateMyStudyPlan(dc: DataConnect, vars: UpdateMyStudyPlanVariables): MutationPromise<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;

interface DeleteMyStudyPlanRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyStudyPlanVariables): MutationRef<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyStudyPlanVariables): MutationRef<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;
  operationName: string;
}
export const deleteMyStudyPlanRef: DeleteMyStudyPlanRef;

export function deleteMyStudyPlan(vars: DeleteMyStudyPlanVariables): MutationPromise<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;
export function deleteMyStudyPlan(dc: DataConnect, vars: DeleteMyStudyPlanVariables): MutationPromise<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;

interface CreateMyStudyTaskRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyStudyTaskVariables): MutationRef<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyStudyTaskVariables): MutationRef<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;
  operationName: string;
}
export const createMyStudyTaskRef: CreateMyStudyTaskRef;

export function createMyStudyTask(vars: CreateMyStudyTaskVariables): MutationPromise<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;
export function createMyStudyTask(dc: DataConnect, vars: CreateMyStudyTaskVariables): MutationPromise<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;

interface UpdateMyStudyTaskRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyStudyTaskVariables): MutationRef<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyStudyTaskVariables): MutationRef<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;
  operationName: string;
}
export const updateMyStudyTaskRef: UpdateMyStudyTaskRef;

export function updateMyStudyTask(vars: UpdateMyStudyTaskVariables): MutationPromise<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;
export function updateMyStudyTask(dc: DataConnect, vars: UpdateMyStudyTaskVariables): MutationPromise<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;

interface DeleteMyStudyTaskRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyStudyTaskVariables): MutationRef<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyStudyTaskVariables): MutationRef<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;
  operationName: string;
}
export const deleteMyStudyTaskRef: DeleteMyStudyTaskRef;

export function deleteMyStudyTask(vars: DeleteMyStudyTaskVariables): MutationPromise<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;
export function deleteMyStudyTask(dc: DataConnect, vars: DeleteMyStudyTaskVariables): MutationPromise<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;

interface CreateMyQuizRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyQuizVariables): MutationRef<CreateMyQuizData, CreateMyQuizVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyQuizVariables): MutationRef<CreateMyQuizData, CreateMyQuizVariables>;
  operationName: string;
}
export const createMyQuizRef: CreateMyQuizRef;

export function createMyQuiz(vars: CreateMyQuizVariables): MutationPromise<CreateMyQuizData, CreateMyQuizVariables>;
export function createMyQuiz(dc: DataConnect, vars: CreateMyQuizVariables): MutationPromise<CreateMyQuizData, CreateMyQuizVariables>;

interface UpdateMyQuizRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyQuizVariables): MutationRef<UpdateMyQuizData, UpdateMyQuizVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyQuizVariables): MutationRef<UpdateMyQuizData, UpdateMyQuizVariables>;
  operationName: string;
}
export const updateMyQuizRef: UpdateMyQuizRef;

export function updateMyQuiz(vars: UpdateMyQuizVariables): MutationPromise<UpdateMyQuizData, UpdateMyQuizVariables>;
export function updateMyQuiz(dc: DataConnect, vars: UpdateMyQuizVariables): MutationPromise<UpdateMyQuizData, UpdateMyQuizVariables>;

interface DeleteMyQuizRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyQuizVariables): MutationRef<DeleteMyQuizData, DeleteMyQuizVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyQuizVariables): MutationRef<DeleteMyQuizData, DeleteMyQuizVariables>;
  operationName: string;
}
export const deleteMyQuizRef: DeleteMyQuizRef;

export function deleteMyQuiz(vars: DeleteMyQuizVariables): MutationPromise<DeleteMyQuizData, DeleteMyQuizVariables>;
export function deleteMyQuiz(dc: DataConnect, vars: DeleteMyQuizVariables): MutationPromise<DeleteMyQuizData, DeleteMyQuizVariables>;

interface CreateMyQuizQuestionRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyQuizQuestionVariables): MutationRef<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyQuizQuestionVariables): MutationRef<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;
  operationName: string;
}
export const createMyQuizQuestionRef: CreateMyQuizQuestionRef;

export function createMyQuizQuestion(vars: CreateMyQuizQuestionVariables): MutationPromise<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;
export function createMyQuizQuestion(dc: DataConnect, vars: CreateMyQuizQuestionVariables): MutationPromise<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;

interface UpdateMyQuizQuestionRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyQuizQuestionVariables): MutationRef<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyQuizQuestionVariables): MutationRef<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;
  operationName: string;
}
export const updateMyQuizQuestionRef: UpdateMyQuizQuestionRef;

export function updateMyQuizQuestion(vars: UpdateMyQuizQuestionVariables): MutationPromise<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;
export function updateMyQuizQuestion(dc: DataConnect, vars: UpdateMyQuizQuestionVariables): MutationPromise<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;

interface DeleteMyQuizQuestionRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyQuizQuestionVariables): MutationRef<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyQuizQuestionVariables): MutationRef<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;
  operationName: string;
}
export const deleteMyQuizQuestionRef: DeleteMyQuizQuestionRef;

export function deleteMyQuizQuestion(vars: DeleteMyQuizQuestionVariables): MutationPromise<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;
export function deleteMyQuizQuestion(dc: DataConnect, vars: DeleteMyQuizQuestionVariables): MutationPromise<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;

interface RecordMyQuizAttemptRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: RecordMyQuizAttemptVariables): MutationRef<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: RecordMyQuizAttemptVariables): MutationRef<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;
  operationName: string;
}
export const recordMyQuizAttemptRef: RecordMyQuizAttemptRef;

export function recordMyQuizAttempt(vars: RecordMyQuizAttemptVariables): MutationPromise<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;
export function recordMyQuizAttempt(dc: DataConnect, vars: RecordMyQuizAttemptVariables): MutationPromise<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;

interface CreateMyFlashcardDeckRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyFlashcardDeckVariables): MutationRef<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyFlashcardDeckVariables): MutationRef<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;
  operationName: string;
}
export const createMyFlashcardDeckRef: CreateMyFlashcardDeckRef;

export function createMyFlashcardDeck(vars: CreateMyFlashcardDeckVariables): MutationPromise<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;
export function createMyFlashcardDeck(dc: DataConnect, vars: CreateMyFlashcardDeckVariables): MutationPromise<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;

interface UpdateMyFlashcardDeckRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyFlashcardDeckVariables): MutationRef<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyFlashcardDeckVariables): MutationRef<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;
  operationName: string;
}
export const updateMyFlashcardDeckRef: UpdateMyFlashcardDeckRef;

export function updateMyFlashcardDeck(vars: UpdateMyFlashcardDeckVariables): MutationPromise<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;
export function updateMyFlashcardDeck(dc: DataConnect, vars: UpdateMyFlashcardDeckVariables): MutationPromise<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;

interface DeleteMyFlashcardDeckRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyFlashcardDeckVariables): MutationRef<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyFlashcardDeckVariables): MutationRef<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;
  operationName: string;
}
export const deleteMyFlashcardDeckRef: DeleteMyFlashcardDeckRef;

export function deleteMyFlashcardDeck(vars: DeleteMyFlashcardDeckVariables): MutationPromise<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;
export function deleteMyFlashcardDeck(dc: DataConnect, vars: DeleteMyFlashcardDeckVariables): MutationPromise<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;

interface CreateMyFlashcardRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyFlashcardVariables): MutationRef<CreateMyFlashcardData, CreateMyFlashcardVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyFlashcardVariables): MutationRef<CreateMyFlashcardData, CreateMyFlashcardVariables>;
  operationName: string;
}
export const createMyFlashcardRef: CreateMyFlashcardRef;

export function createMyFlashcard(vars: CreateMyFlashcardVariables): MutationPromise<CreateMyFlashcardData, CreateMyFlashcardVariables>;
export function createMyFlashcard(dc: DataConnect, vars: CreateMyFlashcardVariables): MutationPromise<CreateMyFlashcardData, CreateMyFlashcardVariables>;

interface UpdateMyFlashcardRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyFlashcardVariables): MutationRef<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyFlashcardVariables): MutationRef<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;
  operationName: string;
}
export const updateMyFlashcardRef: UpdateMyFlashcardRef;

export function updateMyFlashcard(vars: UpdateMyFlashcardVariables): MutationPromise<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;
export function updateMyFlashcard(dc: DataConnect, vars: UpdateMyFlashcardVariables): MutationPromise<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;

interface DeleteMyFlashcardRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyFlashcardVariables): MutationRef<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMyFlashcardVariables): MutationRef<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;
  operationName: string;
}
export const deleteMyFlashcardRef: DeleteMyFlashcardRef;

export function deleteMyFlashcard(vars: DeleteMyFlashcardVariables): MutationPromise<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;
export function deleteMyFlashcard(dc: DataConnect, vars: DeleteMyFlashcardVariables): MutationPromise<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;

interface AdminCreateUserGamificationProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminCreateUserGamificationProfileVariables): MutationRef<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminCreateUserGamificationProfileVariables): MutationRef<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;
  operationName: string;
}
export const adminCreateUserGamificationProfileRef: AdminCreateUserGamificationProfileRef;

export function adminCreateUserGamificationProfile(vars: AdminCreateUserGamificationProfileVariables): MutationPromise<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;
export function adminCreateUserGamificationProfile(dc: DataConnect, vars: AdminCreateUserGamificationProfileVariables): MutationPromise<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;

interface AdminUpdateUserGamificationProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateUserGamificationProfileVariables): MutationRef<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpdateUserGamificationProfileVariables): MutationRef<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;
  operationName: string;
}
export const adminUpdateUserGamificationProfileRef: AdminUpdateUserGamificationProfileRef;

export function adminUpdateUserGamificationProfile(vars: AdminUpdateUserGamificationProfileVariables): MutationPromise<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;
export function adminUpdateUserGamificationProfile(dc: DataConnect, vars: AdminUpdateUserGamificationProfileVariables): MutationPromise<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;

interface AdminDeleteUserGamificationProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteUserGamificationProfileVariables): MutationRef<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminDeleteUserGamificationProfileVariables): MutationRef<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;
  operationName: string;
}
export const adminDeleteUserGamificationProfileRef: AdminDeleteUserGamificationProfileRef;

export function adminDeleteUserGamificationProfile(vars: AdminDeleteUserGamificationProfileVariables): MutationPromise<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;
export function adminDeleteUserGamificationProfile(dc: DataConnect, vars: AdminDeleteUserGamificationProfileVariables): MutationPromise<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;

interface AdminCreateUserAchievementRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminCreateUserAchievementVariables): MutationRef<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminCreateUserAchievementVariables): MutationRef<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;
  operationName: string;
}
export const adminCreateUserAchievementRef: AdminCreateUserAchievementRef;

export function adminCreateUserAchievement(vars: AdminCreateUserAchievementVariables): MutationPromise<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;
export function adminCreateUserAchievement(dc: DataConnect, vars: AdminCreateUserAchievementVariables): MutationPromise<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;

interface AdminDeleteUserAchievementRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteUserAchievementVariables): MutationRef<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminDeleteUserAchievementVariables): MutationRef<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;
  operationName: string;
}
export const adminDeleteUserAchievementRef: AdminDeleteUserAchievementRef;

export function adminDeleteUserAchievement(vars: AdminDeleteUserAchievementVariables): MutationPromise<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;
export function adminDeleteUserAchievement(dc: DataConnect, vars: AdminDeleteUserAchievementVariables): MutationPromise<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;

interface GetMyReviewTopicsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyReviewTopicsVariables): QueryRef<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: GetMyReviewTopicsVariables): QueryRef<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;
  operationName: string;
}
export const getMyReviewTopicsRef: GetMyReviewTopicsRef;

export function getMyReviewTopics(vars?: GetMyReviewTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;
export function getMyReviewTopics(dc: DataConnect, vars?: GetMyReviewTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;

interface UpdateMyTopicReviewRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyTopicReviewVariables): MutationRef<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyTopicReviewVariables): MutationRef<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;
  operationName: string;
}
export const updateMyTopicReviewRef: UpdateMyTopicReviewRef;

export function updateMyTopicReview(vars: UpdateMyTopicReviewVariables): MutationPromise<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;
export function updateMyTopicReview(dc: DataConnect, vars: UpdateMyTopicReviewVariables): MutationPromise<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;

