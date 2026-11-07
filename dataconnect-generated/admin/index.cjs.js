const { validateAdminArgs } = require('firebase-admin/data-connect');

const PaymentStatus = {
  PENDING: "PENDING",
  PAID: "PAID",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
}
exports.PaymentStatus = PaymentStatus;

const PaymentType = {
  SUBSCRIPTION: "SUBSCRIPTION",
  CREDIT_PACK: "CREDIT_PACK",
}
exports.PaymentType = PaymentType;

const PreferredStudyPeriod = {
  MORNING: "MORNING",
  AFTERNOON: "AFTERNOON",
  EVENING: "EVENING",
  NIGHT: "NIGHT",
  FLEXIBLE: "FLEXIBLE",
}
exports.PreferredStudyPeriod = PreferredStudyPeriod;

const PriorityLevel = {
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
  REVIEW: "REVIEW",
}
exports.PriorityLevel = PriorityLevel;

const ReservationStatus = {
  PENDING: "PENDING",
  STALE_UNKNOWN: "STALE_UNKNOWN",
  SETTLED: "SETTLED",
  RELEASED: "RELEASED",
  EXPIRED: "EXPIRED",
}
exports.ReservationStatus = ReservationStatus;

const SubscriptionTier = {
  FREE: "FREE",
  PRO: "PRO",
  ULTRA: "ULTRA",
}
exports.SubscriptionTier = SubscriptionTier;

const TopicStatus = {
  PENDING: "PENDING",
  WEAK: "WEAK",
  COMPLETED: "COMPLETED",
}
exports.TopicStatus = TopicStatus;

const connectorConfig = {
  connector: 'default',
  serviceId: 'smartstudy-migration',
  location: 'asia-southeast1'
};
exports.connectorConfig = connectorConfig;

function getMyProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyProfile', inputVars, inputOpts);
}
exports.getMyProfile = getMyProfile;

function createMyProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyProfile', inputVars, inputOpts);
}
exports.createMyProfile = createMyProfile;

function getMySubjects(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMySubjects', undefined, inputOpts);
}
exports.getMySubjects = getMySubjects;

function createMySubject(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMySubject', inputVars, inputOpts);
}
exports.createMySubject = createMySubject;

function updateMySubject(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMySubject', inputVars, inputOpts);
}
exports.updateMySubject = updateMySubject;

function deleteMySubject(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMySubject', inputVars, inputOpts);
}
exports.deleteMySubject = deleteMySubject;

function createMyTopic(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyTopic', inputVars, inputOpts);
}
exports.createMyTopic = createMyTopic;

function getMySubjectTopics(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMySubjectTopics', inputVars, inputOpts);
}
exports.getMySubjectTopics = getMySubjectTopics;

function updateMyTopic(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyTopic', inputVars, inputOpts);
}
exports.updateMyTopic = updateMyTopic;

function deleteMyTopic(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyTopic', inputVars, inputOpts);
}
exports.deleteMyTopic = deleteMyTopic;

function getMyNotes(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyNotes', undefined, inputOpts);
}
exports.getMyNotes = getMyNotes;

function getMyNotesForSubject(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyNotesForSubject', inputVars, inputOpts);
}
exports.getMyNotesForSubject = getMyNotesForSubject;

function createMyNote(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyNote', inputVars, inputOpts);
}
exports.createMyNote = createMyNote;

function updateMyNote(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyNote', inputVars, inputOpts);
}
exports.updateMyNote = updateMyNote;

function deleteMyNote(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyNote', inputVars, inputOpts);
}
exports.deleteMyNote = deleteMyNote;

function getMyStudyPreference(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyStudyPreference', undefined, inputOpts);
}
exports.getMyStudyPreference = getMyStudyPreference;

function createMyStudyPreference(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyStudyPreference', inputVars, inputOpts);
}
exports.createMyStudyPreference = createMyStudyPreference;

function updateMyStudyPreference(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyStudyPreference', inputVars, inputOpts);
}
exports.updateMyStudyPreference = updateMyStudyPreference;

function getMyStudyPlans(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyStudyPlans', inputVars, inputOpts);
}
exports.getMyStudyPlans = getMyStudyPlans;

function getMyActiveStudyPlanTasks(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyActiveStudyPlanTasks', inputVars, inputOpts);
}
exports.getMyActiveStudyPlanTasks = getMyActiveStudyPlanTasks;

function getMyQuizzes(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyQuizzes', inputVars, inputOpts);
}
exports.getMyQuizzes = getMyQuizzes;

function getMyFlashcardDecks(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyFlashcardDecks', inputVars, inputOpts);
}
exports.getMyFlashcardDecks = getMyFlashcardDecks;

function getMyGamificationProfile(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyGamificationProfile', undefined, inputOpts);
}
exports.getMyGamificationProfile = getMyGamificationProfile;

function getMyAchievements(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyAchievements', inputVars, inputOpts);
}
exports.getMyAchievements = getMyAchievements;

function getMyCreditReservations(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyCreditReservations', inputVars, inputOpts);
}
exports.getMyCreditReservations = getMyCreditReservations;

function getMySubscription(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMySubscription', undefined, inputOpts);
}
exports.getMySubscription = getMySubscription;

function getAvailableAiModels(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetAvailableAIModels', undefined, inputOpts);
}
exports.getAvailableAiModels = getAvailableAiModels;

function getMyAiUsageLogs(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyAIUsageLogs', inputVars, inputOpts);
}
exports.getMyAiUsageLogs = getMyAiUsageLogs;

function getMyPayments(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyPayments', inputVars, inputOpts);
}
exports.getMyPayments = getMyPayments;

function updateMyProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyProfile', inputVars, inputOpts);
}
exports.updateMyProfile = updateMyProfile;

function createMyStudyPlan(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyStudyPlan', inputVars, inputOpts);
}
exports.createMyStudyPlan = createMyStudyPlan;

function updateMyStudyPlan(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyStudyPlan', inputVars, inputOpts);
}
exports.updateMyStudyPlan = updateMyStudyPlan;

function deleteMyStudyPlan(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyStudyPlan', inputVars, inputOpts);
}
exports.deleteMyStudyPlan = deleteMyStudyPlan;

function createMyStudyTask(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyStudyTask', inputVars, inputOpts);
}
exports.createMyStudyTask = createMyStudyTask;

function updateMyStudyTask(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyStudyTask', inputVars, inputOpts);
}
exports.updateMyStudyTask = updateMyStudyTask;

function deleteMyStudyTask(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyStudyTask', inputVars, inputOpts);
}
exports.deleteMyStudyTask = deleteMyStudyTask;

function createMyQuiz(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyQuiz', inputVars, inputOpts);
}
exports.createMyQuiz = createMyQuiz;

function updateMyQuiz(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyQuiz', inputVars, inputOpts);
}
exports.updateMyQuiz = updateMyQuiz;

function deleteMyQuiz(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyQuiz', inputVars, inputOpts);
}
exports.deleteMyQuiz = deleteMyQuiz;

function createMyQuizQuestion(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyQuizQuestion', inputVars, inputOpts);
}
exports.createMyQuizQuestion = createMyQuizQuestion;

function updateMyQuizQuestion(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyQuizQuestion', inputVars, inputOpts);
}
exports.updateMyQuizQuestion = updateMyQuizQuestion;

function deleteMyQuizQuestion(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyQuizQuestion', inputVars, inputOpts);
}
exports.deleteMyQuizQuestion = deleteMyQuizQuestion;

function recordMyQuizAttempt(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('RecordMyQuizAttempt', inputVars, inputOpts);
}
exports.recordMyQuizAttempt = recordMyQuizAttempt;

function createMyFlashcardDeck(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyFlashcardDeck', inputVars, inputOpts);
}
exports.createMyFlashcardDeck = createMyFlashcardDeck;

function updateMyFlashcardDeck(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyFlashcardDeck', inputVars, inputOpts);
}
exports.updateMyFlashcardDeck = updateMyFlashcardDeck;

function deleteMyFlashcardDeck(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyFlashcardDeck', inputVars, inputOpts);
}
exports.deleteMyFlashcardDeck = deleteMyFlashcardDeck;

function createMyFlashcard(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateMyFlashcard', inputVars, inputOpts);
}
exports.createMyFlashcard = createMyFlashcard;

function updateMyFlashcard(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyFlashcard', inputVars, inputOpts);
}
exports.updateMyFlashcard = updateMyFlashcard;

function deleteMyFlashcard(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteMyFlashcard', inputVars, inputOpts);
}
exports.deleteMyFlashcard = deleteMyFlashcard;

function adminCreateUserGamificationProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AdminCreateUserGamificationProfile', inputVars, inputOpts);
}
exports.adminCreateUserGamificationProfile = adminCreateUserGamificationProfile;

function adminUpdateUserGamificationProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AdminUpdateUserGamificationProfile', inputVars, inputOpts);
}
exports.adminUpdateUserGamificationProfile = adminUpdateUserGamificationProfile;

function adminDeleteUserGamificationProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AdminDeleteUserGamificationProfile', inputVars, inputOpts);
}
exports.adminDeleteUserGamificationProfile = adminDeleteUserGamificationProfile;

function adminCreateUserAchievement(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AdminCreateUserAchievement', inputVars, inputOpts);
}
exports.adminCreateUserAchievement = adminCreateUserAchievement;

function adminDeleteUserAchievement(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AdminDeleteUserAchievement', inputVars, inputOpts);
}
exports.adminDeleteUserAchievement = adminDeleteUserAchievement;

function getMyReviewTopics(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMyReviewTopics', inputVars, inputOpts);
}
exports.getMyReviewTopics = getMyReviewTopics;

function updateMyTopicReview(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateMyTopicReview', inputVars, inputOpts);
}
exports.updateMyTopicReview = updateMyTopicReview;

