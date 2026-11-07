import { ConnectorConfig, DataConnect, OperationOptions, ExecuteOperationResponse } from 'firebase-admin/data-connect';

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
}
export enum PaymentType {
  SUBSCRIPTION = "SUBSCRIPTION",
  CREDIT_PACK = "CREDIT_PACK",
}
export enum PreferredStudyPeriod {
  MORNING = "MORNING",
  AFTERNOON = "AFTERNOON",
  EVENING = "EVENING",
  NIGHT = "NIGHT",
  FLEXIBLE = "FLEXIBLE",
}
export enum PriorityLevel {
  HIGH = "HIGH",
  MEDIUM = "MEDIUM",
  REVIEW = "REVIEW",
}
export enum ReservationStatus {
  PENDING = "PENDING",
  STALE_UNKNOWN = "STALE_UNKNOWN",
  SETTLED = "SETTLED",
  RELEASED = "RELEASED",
  EXPIRED = "EXPIRED",
}
export enum SubscriptionTier {
  FREE = "FREE",
  PRO = "PRO",
  ULTRA = "ULTRA",
}
export enum TopicStatus {
  PENDING = "PENDING",
  WEAK = "WEAK",
  COMPLETED = "COMPLETED",
}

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

/** Generated Node Admin SDK operation action function for the 'GetMyProfile' Query. Allow users to execute without passing in DataConnect. */
export function getMyProfile(dc: DataConnect, vars: GetMyProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyProfileData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyProfile' Query. Allow users to pass in custom DataConnect instances. */
export function getMyProfile(vars: GetMyProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyProfileData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyProfile(dc: DataConnect, vars: CreateMyProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyProfileData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyProfile(vars: CreateMyProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyProfileData>>;

/** Generated Node Admin SDK operation action function for the 'GetMySubjects' Query. Allow users to execute without passing in DataConnect. */
export function getMySubjects(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMySubjectsData>>;
/** Generated Node Admin SDK operation action function for the 'GetMySubjects' Query. Allow users to pass in custom DataConnect instances. */
export function getMySubjects(options?: OperationOptions): Promise<ExecuteOperationResponse<GetMySubjectsData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMySubject' Mutation. Allow users to execute without passing in DataConnect. */
export function createMySubject(dc: DataConnect, vars: CreateMySubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMySubjectData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMySubject' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMySubject(vars: CreateMySubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMySubjectData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMySubject' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMySubject(dc: DataConnect, vars: UpdateMySubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMySubjectData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMySubject' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMySubject(vars: UpdateMySubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMySubjectData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMySubject' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMySubject(dc: DataConnect, vars: DeleteMySubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMySubjectData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMySubject' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMySubject(vars: DeleteMySubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMySubjectData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyTopic' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyTopic(dc: DataConnect, vars: CreateMyTopicVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyTopicData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyTopic' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyTopic(vars: CreateMyTopicVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyTopicData>>;

/** Generated Node Admin SDK operation action function for the 'GetMySubjectTopics' Query. Allow users to execute without passing in DataConnect. */
export function getMySubjectTopics(dc: DataConnect, vars: GetMySubjectTopicsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMySubjectTopicsData>>;
/** Generated Node Admin SDK operation action function for the 'GetMySubjectTopics' Query. Allow users to pass in custom DataConnect instances. */
export function getMySubjectTopics(vars: GetMySubjectTopicsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMySubjectTopicsData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyTopic' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyTopic(dc: DataConnect, vars: UpdateMyTopicVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyTopicData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyTopic' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyTopic(vars: UpdateMyTopicVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyTopicData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyTopic' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyTopic(dc: DataConnect, vars: DeleteMyTopicVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyTopicData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyTopic' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyTopic(vars: DeleteMyTopicVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyTopicData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyNotes' Query. Allow users to execute without passing in DataConnect. */
export function getMyNotes(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyNotesData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyNotes' Query. Allow users to pass in custom DataConnect instances. */
export function getMyNotes(options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyNotesData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyNotesForSubject' Query. Allow users to execute without passing in DataConnect. */
export function getMyNotesForSubject(dc: DataConnect, vars: GetMyNotesForSubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyNotesForSubjectData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyNotesForSubject' Query. Allow users to pass in custom DataConnect instances. */
export function getMyNotesForSubject(vars: GetMyNotesForSubjectVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyNotesForSubjectData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyNote' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyNote(dc: DataConnect, vars: CreateMyNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyNoteData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyNote' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyNote(vars: CreateMyNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyNoteData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyNote' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyNote(dc: DataConnect, vars: UpdateMyNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyNoteData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyNote' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyNote(vars: UpdateMyNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyNoteData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyNote' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyNote(dc: DataConnect, vars: DeleteMyNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyNoteData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyNote' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyNote(vars: DeleteMyNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyNoteData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyStudyPreference' Query. Allow users to execute without passing in DataConnect. */
export function getMyStudyPreference(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyStudyPreferenceData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyStudyPreference' Query. Allow users to pass in custom DataConnect instances. */
export function getMyStudyPreference(options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyStudyPreferenceData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyStudyPreference' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyStudyPreference(dc: DataConnect, vars: CreateMyStudyPreferenceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyStudyPreferenceData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyStudyPreference' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyStudyPreference(vars: CreateMyStudyPreferenceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyStudyPreferenceData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyStudyPreference' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyStudyPreference(dc: DataConnect, vars: UpdateMyStudyPreferenceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyStudyPreferenceData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyStudyPreference' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyStudyPreference(vars: UpdateMyStudyPreferenceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyStudyPreferenceData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyStudyPlans' Query. Allow users to execute without passing in DataConnect. */
export function getMyStudyPlans(dc: DataConnect, vars?: GetMyStudyPlansVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyStudyPlansData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyStudyPlans' Query. Allow users to pass in custom DataConnect instances. */
export function getMyStudyPlans(vars?: GetMyStudyPlansVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyStudyPlansData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyActiveStudyPlanTasks' Query. Allow users to execute without passing in DataConnect. */
export function getMyActiveStudyPlanTasks(dc: DataConnect, vars: GetMyActiveStudyPlanTasksVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyActiveStudyPlanTasksData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyActiveStudyPlanTasks' Query. Allow users to pass in custom DataConnect instances. */
export function getMyActiveStudyPlanTasks(vars: GetMyActiveStudyPlanTasksVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyActiveStudyPlanTasksData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyQuizzes' Query. Allow users to execute without passing in DataConnect. */
export function getMyQuizzes(dc: DataConnect, vars?: GetMyQuizzesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyQuizzesData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyQuizzes' Query. Allow users to pass in custom DataConnect instances. */
export function getMyQuizzes(vars?: GetMyQuizzesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyQuizzesData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyFlashcardDecks' Query. Allow users to execute without passing in DataConnect. */
export function getMyFlashcardDecks(dc: DataConnect, vars?: GetMyFlashcardDecksVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyFlashcardDecksData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyFlashcardDecks' Query. Allow users to pass in custom DataConnect instances. */
export function getMyFlashcardDecks(vars?: GetMyFlashcardDecksVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyFlashcardDecksData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyGamificationProfile' Query. Allow users to execute without passing in DataConnect. */
export function getMyGamificationProfile(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyGamificationProfileData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyGamificationProfile' Query. Allow users to pass in custom DataConnect instances. */
export function getMyGamificationProfile(options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyGamificationProfileData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyAchievements' Query. Allow users to execute without passing in DataConnect. */
export function getMyAchievements(dc: DataConnect, vars?: GetMyAchievementsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyAchievementsData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyAchievements' Query. Allow users to pass in custom DataConnect instances. */
export function getMyAchievements(vars?: GetMyAchievementsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyAchievementsData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyCreditReservations' Query. Allow users to execute without passing in DataConnect. */
export function getMyCreditReservations(dc: DataConnect, vars?: GetMyCreditReservationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyCreditReservationsData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyCreditReservations' Query. Allow users to pass in custom DataConnect instances. */
export function getMyCreditReservations(vars?: GetMyCreditReservationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyCreditReservationsData>>;

/** Generated Node Admin SDK operation action function for the 'GetMySubscription' Query. Allow users to execute without passing in DataConnect. */
export function getMySubscription(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMySubscriptionData>>;
/** Generated Node Admin SDK operation action function for the 'GetMySubscription' Query. Allow users to pass in custom DataConnect instances. */
export function getMySubscription(options?: OperationOptions): Promise<ExecuteOperationResponse<GetMySubscriptionData>>;

/** Generated Node Admin SDK operation action function for the 'GetAvailableAiModels' Query. Allow users to execute without passing in DataConnect. */
export function getAvailableAiModels(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<GetAvailableAiModelsData>>;
/** Generated Node Admin SDK operation action function for the 'GetAvailableAiModels' Query. Allow users to pass in custom DataConnect instances. */
export function getAvailableAiModels(options?: OperationOptions): Promise<ExecuteOperationResponse<GetAvailableAiModelsData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyAiUsageLogs' Query. Allow users to execute without passing in DataConnect. */
export function getMyAiUsageLogs(dc: DataConnect, vars?: GetMyAiUsageLogsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyAiUsageLogsData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyAiUsageLogs' Query. Allow users to pass in custom DataConnect instances. */
export function getMyAiUsageLogs(vars?: GetMyAiUsageLogsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyAiUsageLogsData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyPayments' Query. Allow users to execute without passing in DataConnect. */
export function getMyPayments(dc: DataConnect, vars?: GetMyPaymentsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyPaymentsData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyPayments' Query. Allow users to pass in custom DataConnect instances. */
export function getMyPayments(vars?: GetMyPaymentsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyPaymentsData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyProfile(dc: DataConnect, vars: UpdateMyProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyProfileData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyProfile(vars: UpdateMyProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyProfileData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyStudyPlan' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyStudyPlan(dc: DataConnect, vars: CreateMyStudyPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyStudyPlanData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyStudyPlan' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyStudyPlan(vars: CreateMyStudyPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyStudyPlanData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyStudyPlan' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyStudyPlan(dc: DataConnect, vars: UpdateMyStudyPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyStudyPlanData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyStudyPlan' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyStudyPlan(vars: UpdateMyStudyPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyStudyPlanData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyStudyPlan' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyStudyPlan(dc: DataConnect, vars: DeleteMyStudyPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyStudyPlanData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyStudyPlan' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyStudyPlan(vars: DeleteMyStudyPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyStudyPlanData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyStudyTask' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyStudyTask(dc: DataConnect, vars: CreateMyStudyTaskVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyStudyTaskData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyStudyTask' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyStudyTask(vars: CreateMyStudyTaskVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyStudyTaskData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyStudyTask' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyStudyTask(dc: DataConnect, vars: UpdateMyStudyTaskVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyStudyTaskData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyStudyTask' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyStudyTask(vars: UpdateMyStudyTaskVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyStudyTaskData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyStudyTask' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyStudyTask(dc: DataConnect, vars: DeleteMyStudyTaskVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyStudyTaskData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyStudyTask' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyStudyTask(vars: DeleteMyStudyTaskVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyStudyTaskData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyQuiz' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyQuiz(dc: DataConnect, vars: CreateMyQuizVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyQuizData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyQuiz' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyQuiz(vars: CreateMyQuizVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyQuizData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyQuiz' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyQuiz(dc: DataConnect, vars: UpdateMyQuizVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyQuizData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyQuiz' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyQuiz(vars: UpdateMyQuizVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyQuizData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyQuiz' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyQuiz(dc: DataConnect, vars: DeleteMyQuizVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyQuizData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyQuiz' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyQuiz(vars: DeleteMyQuizVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyQuizData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyQuizQuestion' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyQuizQuestion(dc: DataConnect, vars: CreateMyQuizQuestionVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyQuizQuestionData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyQuizQuestion' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyQuizQuestion(vars: CreateMyQuizQuestionVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyQuizQuestionData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyQuizQuestion' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyQuizQuestion(dc: DataConnect, vars: UpdateMyQuizQuestionVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyQuizQuestionData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyQuizQuestion' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyQuizQuestion(vars: UpdateMyQuizQuestionVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyQuizQuestionData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyQuizQuestion' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyQuizQuestion(dc: DataConnect, vars: DeleteMyQuizQuestionVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyQuizQuestionData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyQuizQuestion' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyQuizQuestion(vars: DeleteMyQuizQuestionVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyQuizQuestionData>>;

/** Generated Node Admin SDK operation action function for the 'RecordMyQuizAttempt' Mutation. Allow users to execute without passing in DataConnect. */
export function recordMyQuizAttempt(dc: DataConnect, vars: RecordMyQuizAttemptVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordMyQuizAttemptData>>;
/** Generated Node Admin SDK operation action function for the 'RecordMyQuizAttempt' Mutation. Allow users to pass in custom DataConnect instances. */
export function recordMyQuizAttempt(vars: RecordMyQuizAttemptVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordMyQuizAttemptData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyFlashcardDeck' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyFlashcardDeck(dc: DataConnect, vars: CreateMyFlashcardDeckVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyFlashcardDeckData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyFlashcardDeck' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyFlashcardDeck(vars: CreateMyFlashcardDeckVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyFlashcardDeckData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyFlashcardDeck' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyFlashcardDeck(dc: DataConnect, vars: UpdateMyFlashcardDeckVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyFlashcardDeckData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyFlashcardDeck' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyFlashcardDeck(vars: UpdateMyFlashcardDeckVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyFlashcardDeckData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyFlashcardDeck' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyFlashcardDeck(dc: DataConnect, vars: DeleteMyFlashcardDeckVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyFlashcardDeckData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyFlashcardDeck' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyFlashcardDeck(vars: DeleteMyFlashcardDeckVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyFlashcardDeckData>>;

/** Generated Node Admin SDK operation action function for the 'CreateMyFlashcard' Mutation. Allow users to execute without passing in DataConnect. */
export function createMyFlashcard(dc: DataConnect, vars: CreateMyFlashcardVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyFlashcardData>>;
/** Generated Node Admin SDK operation action function for the 'CreateMyFlashcard' Mutation. Allow users to pass in custom DataConnect instances. */
export function createMyFlashcard(vars: CreateMyFlashcardVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateMyFlashcardData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyFlashcard' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyFlashcard(dc: DataConnect, vars: UpdateMyFlashcardVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyFlashcardData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyFlashcard' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyFlashcard(vars: UpdateMyFlashcardVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyFlashcardData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteMyFlashcard' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteMyFlashcard(dc: DataConnect, vars: DeleteMyFlashcardVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyFlashcardData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteMyFlashcard' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteMyFlashcard(vars: DeleteMyFlashcardVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteMyFlashcardData>>;

/** Generated Node Admin SDK operation action function for the 'AdminCreateUserGamificationProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function adminCreateUserGamificationProfile(dc: DataConnect, vars: AdminCreateUserGamificationProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminCreateUserGamificationProfileData>>;
/** Generated Node Admin SDK operation action function for the 'AdminCreateUserGamificationProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function adminCreateUserGamificationProfile(vars: AdminCreateUserGamificationProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminCreateUserGamificationProfileData>>;

/** Generated Node Admin SDK operation action function for the 'AdminUpdateUserGamificationProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function adminUpdateUserGamificationProfile(dc: DataConnect, vars: AdminUpdateUserGamificationProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminUpdateUserGamificationProfileData>>;
/** Generated Node Admin SDK operation action function for the 'AdminUpdateUserGamificationProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function adminUpdateUserGamificationProfile(vars: AdminUpdateUserGamificationProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminUpdateUserGamificationProfileData>>;

/** Generated Node Admin SDK operation action function for the 'AdminDeleteUserGamificationProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function adminDeleteUserGamificationProfile(dc: DataConnect, vars: AdminDeleteUserGamificationProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminDeleteUserGamificationProfileData>>;
/** Generated Node Admin SDK operation action function for the 'AdminDeleteUserGamificationProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function adminDeleteUserGamificationProfile(vars: AdminDeleteUserGamificationProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminDeleteUserGamificationProfileData>>;

/** Generated Node Admin SDK operation action function for the 'AdminCreateUserAchievement' Mutation. Allow users to execute without passing in DataConnect. */
export function adminCreateUserAchievement(dc: DataConnect, vars: AdminCreateUserAchievementVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminCreateUserAchievementData>>;
/** Generated Node Admin SDK operation action function for the 'AdminCreateUserAchievement' Mutation. Allow users to pass in custom DataConnect instances. */
export function adminCreateUserAchievement(vars: AdminCreateUserAchievementVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminCreateUserAchievementData>>;

/** Generated Node Admin SDK operation action function for the 'AdminDeleteUserAchievement' Mutation. Allow users to execute without passing in DataConnect. */
export function adminDeleteUserAchievement(dc: DataConnect, vars: AdminDeleteUserAchievementVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminDeleteUserAchievementData>>;
/** Generated Node Admin SDK operation action function for the 'AdminDeleteUserAchievement' Mutation. Allow users to pass in custom DataConnect instances. */
export function adminDeleteUserAchievement(vars: AdminDeleteUserAchievementVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminDeleteUserAchievementData>>;

/** Generated Node Admin SDK operation action function for the 'GetMyReviewTopics' Query. Allow users to execute without passing in DataConnect. */
export function getMyReviewTopics(dc: DataConnect, vars?: GetMyReviewTopicsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyReviewTopicsData>>;
/** Generated Node Admin SDK operation action function for the 'GetMyReviewTopics' Query. Allow users to pass in custom DataConnect instances. */
export function getMyReviewTopics(vars?: GetMyReviewTopicsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMyReviewTopicsData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateMyTopicReview' Mutation. Allow users to execute without passing in DataConnect. */
export function updateMyTopicReview(dc: DataConnect, vars: UpdateMyTopicReviewVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyTopicReviewData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateMyTopicReview' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateMyTopicReview(vars: UpdateMyTopicReviewVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateMyTopicReviewData>>;

