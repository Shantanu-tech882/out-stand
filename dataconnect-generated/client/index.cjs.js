const { queryRef, executeQuery, validateArgsWithOptions, mutationRef, executeMutation, validateArgs } = require('firebase/data-connect');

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
  service: 'smartstudy-migration',
  location: 'asia-southeast1'
};
exports.connectorConfig = connectorConfig;

const getMyProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyProfile', inputVars);
}
getMyProfileRef.operationName = 'GetMyProfile';
exports.getMyProfileRef = getMyProfileRef;

exports.getMyProfile = function getMyProfile(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMyProfileRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const createMyProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyProfile', inputVars);
}
createMyProfileRef.operationName = 'CreateMyProfile';
exports.createMyProfileRef = createMyProfileRef;

exports.createMyProfile = function createMyProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyProfileRef(dcInstance, inputVars));
}
;

const getMySubjectsRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMySubjects');
}
getMySubjectsRef.operationName = 'GetMySubjects';
exports.getMySubjectsRef = getMySubjectsRef;

exports.getMySubjects = function getMySubjects(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMySubjectsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const createMySubjectRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMySubject', inputVars);
}
createMySubjectRef.operationName = 'CreateMySubject';
exports.createMySubjectRef = createMySubjectRef;

exports.createMySubject = function createMySubject(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMySubjectRef(dcInstance, inputVars));
}
;

const updateMySubjectRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMySubject', inputVars);
}
updateMySubjectRef.operationName = 'UpdateMySubject';
exports.updateMySubjectRef = updateMySubjectRef;

exports.updateMySubject = function updateMySubject(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMySubjectRef(dcInstance, inputVars));
}
;

const deleteMySubjectRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMySubject', inputVars);
}
deleteMySubjectRef.operationName = 'DeleteMySubject';
exports.deleteMySubjectRef = deleteMySubjectRef;

exports.deleteMySubject = function deleteMySubject(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMySubjectRef(dcInstance, inputVars));
}
;

const createMyTopicRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyTopic', inputVars);
}
createMyTopicRef.operationName = 'CreateMyTopic';
exports.createMyTopicRef = createMyTopicRef;

exports.createMyTopic = function createMyTopic(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyTopicRef(dcInstance, inputVars));
}
;

const getMySubjectTopicsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMySubjectTopics', inputVars);
}
getMySubjectTopicsRef.operationName = 'GetMySubjectTopics';
exports.getMySubjectTopicsRef = getMySubjectTopicsRef;

exports.getMySubjectTopics = function getMySubjectTopics(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMySubjectTopicsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const updateMyTopicRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyTopic', inputVars);
}
updateMyTopicRef.operationName = 'UpdateMyTopic';
exports.updateMyTopicRef = updateMyTopicRef;

exports.updateMyTopic = function updateMyTopic(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyTopicRef(dcInstance, inputVars));
}
;

const deleteMyTopicRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyTopic', inputVars);
}
deleteMyTopicRef.operationName = 'DeleteMyTopic';
exports.deleteMyTopicRef = deleteMyTopicRef;

exports.deleteMyTopic = function deleteMyTopic(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyTopicRef(dcInstance, inputVars));
}
;

const getMyNotesRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyNotes');
}
getMyNotesRef.operationName = 'GetMyNotes';
exports.getMyNotesRef = getMyNotesRef;

exports.getMyNotes = function getMyNotes(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyNotesRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyNotesForSubjectRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyNotesForSubject', inputVars);
}
getMyNotesForSubjectRef.operationName = 'GetMyNotesForSubject';
exports.getMyNotesForSubjectRef = getMyNotesForSubjectRef;

exports.getMyNotesForSubject = function getMyNotesForSubject(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMyNotesForSubjectRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const createMyNoteRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyNote', inputVars);
}
createMyNoteRef.operationName = 'CreateMyNote';
exports.createMyNoteRef = createMyNoteRef;

exports.createMyNote = function createMyNote(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyNoteRef(dcInstance, inputVars));
}
;

const updateMyNoteRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyNote', inputVars);
}
updateMyNoteRef.operationName = 'UpdateMyNote';
exports.updateMyNoteRef = updateMyNoteRef;

exports.updateMyNote = function updateMyNote(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyNoteRef(dcInstance, inputVars));
}
;

const deleteMyNoteRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyNote', inputVars);
}
deleteMyNoteRef.operationName = 'DeleteMyNote';
exports.deleteMyNoteRef = deleteMyNoteRef;

exports.deleteMyNote = function deleteMyNote(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyNoteRef(dcInstance, inputVars));
}
;

const getMyStudyPreferenceRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyStudyPreference');
}
getMyStudyPreferenceRef.operationName = 'GetMyStudyPreference';
exports.getMyStudyPreferenceRef = getMyStudyPreferenceRef;

exports.getMyStudyPreference = function getMyStudyPreference(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyStudyPreferenceRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const createMyStudyPreferenceRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyStudyPreference', inputVars);
}
createMyStudyPreferenceRef.operationName = 'CreateMyStudyPreference';
exports.createMyStudyPreferenceRef = createMyStudyPreferenceRef;

exports.createMyStudyPreference = function createMyStudyPreference(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyStudyPreferenceRef(dcInstance, inputVars));
}
;

const updateMyStudyPreferenceRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyStudyPreference', inputVars);
}
updateMyStudyPreferenceRef.operationName = 'UpdateMyStudyPreference';
exports.updateMyStudyPreferenceRef = updateMyStudyPreferenceRef;

exports.updateMyStudyPreference = function updateMyStudyPreference(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyStudyPreferenceRef(dcInstance, inputVars));
}
;

const getMyStudyPlansRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyStudyPlans', inputVars);
}
getMyStudyPlansRef.operationName = 'GetMyStudyPlans';
exports.getMyStudyPlansRef = getMyStudyPlansRef;

exports.getMyStudyPlans = function getMyStudyPlans(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyStudyPlansRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyActiveStudyPlanTasksRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyActiveStudyPlanTasks', inputVars);
}
getMyActiveStudyPlanTasksRef.operationName = 'GetMyActiveStudyPlanTasks';
exports.getMyActiveStudyPlanTasksRef = getMyActiveStudyPlanTasksRef;

exports.getMyActiveStudyPlanTasks = function getMyActiveStudyPlanTasks(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMyActiveStudyPlanTasksRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyQuizzesRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyQuizzes', inputVars);
}
getMyQuizzesRef.operationName = 'GetMyQuizzes';
exports.getMyQuizzesRef = getMyQuizzesRef;

exports.getMyQuizzes = function getMyQuizzes(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyQuizzesRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyFlashcardDecksRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyFlashcardDecks', inputVars);
}
getMyFlashcardDecksRef.operationName = 'GetMyFlashcardDecks';
exports.getMyFlashcardDecksRef = getMyFlashcardDecksRef;

exports.getMyFlashcardDecks = function getMyFlashcardDecks(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyFlashcardDecksRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyGamificationProfileRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyGamificationProfile');
}
getMyGamificationProfileRef.operationName = 'GetMyGamificationProfile';
exports.getMyGamificationProfileRef = getMyGamificationProfileRef;

exports.getMyGamificationProfile = function getMyGamificationProfile(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyGamificationProfileRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyAchievementsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyAchievements', inputVars);
}
getMyAchievementsRef.operationName = 'GetMyAchievements';
exports.getMyAchievementsRef = getMyAchievementsRef;

exports.getMyAchievements = function getMyAchievements(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyAchievementsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyCreditReservationsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyCreditReservations', inputVars);
}
getMyCreditReservationsRef.operationName = 'GetMyCreditReservations';
exports.getMyCreditReservationsRef = getMyCreditReservationsRef;

exports.getMyCreditReservations = function getMyCreditReservations(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyCreditReservationsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMySubscriptionRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMySubscription');
}
getMySubscriptionRef.operationName = 'GetMySubscription';
exports.getMySubscriptionRef = getMySubscriptionRef;

exports.getMySubscription = function getMySubscription(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMySubscriptionRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getAvailableAiModelsRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetAvailableAIModels');
}
getAvailableAiModelsRef.operationName = 'GetAvailableAIModels';
exports.getAvailableAiModelsRef = getAvailableAiModelsRef;

exports.getAvailableAiModels = function getAvailableAiModels(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getAvailableAiModelsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyAiUsageLogsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyAIUsageLogs', inputVars);
}
getMyAiUsageLogsRef.operationName = 'GetMyAIUsageLogs';
exports.getMyAiUsageLogsRef = getMyAiUsageLogsRef;

exports.getMyAiUsageLogs = function getMyAiUsageLogs(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyAiUsageLogsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyPaymentsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyPayments', inputVars);
}
getMyPaymentsRef.operationName = 'GetMyPayments';
exports.getMyPaymentsRef = getMyPaymentsRef;

exports.getMyPayments = function getMyPayments(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyPaymentsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const updateMyProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyProfile', inputVars);
}
updateMyProfileRef.operationName = 'UpdateMyProfile';
exports.updateMyProfileRef = updateMyProfileRef;

exports.updateMyProfile = function updateMyProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyProfileRef(dcInstance, inputVars));
}
;

const createMyStudyPlanRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyStudyPlan', inputVars);
}
createMyStudyPlanRef.operationName = 'CreateMyStudyPlan';
exports.createMyStudyPlanRef = createMyStudyPlanRef;

exports.createMyStudyPlan = function createMyStudyPlan(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyStudyPlanRef(dcInstance, inputVars));
}
;

const updateMyStudyPlanRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyStudyPlan', inputVars);
}
updateMyStudyPlanRef.operationName = 'UpdateMyStudyPlan';
exports.updateMyStudyPlanRef = updateMyStudyPlanRef;

exports.updateMyStudyPlan = function updateMyStudyPlan(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyStudyPlanRef(dcInstance, inputVars));
}
;

const deleteMyStudyPlanRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyStudyPlan', inputVars);
}
deleteMyStudyPlanRef.operationName = 'DeleteMyStudyPlan';
exports.deleteMyStudyPlanRef = deleteMyStudyPlanRef;

exports.deleteMyStudyPlan = function deleteMyStudyPlan(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyStudyPlanRef(dcInstance, inputVars));
}
;

const createMyStudyTaskRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyStudyTask', inputVars);
}
createMyStudyTaskRef.operationName = 'CreateMyStudyTask';
exports.createMyStudyTaskRef = createMyStudyTaskRef;

exports.createMyStudyTask = function createMyStudyTask(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyStudyTaskRef(dcInstance, inputVars));
}
;

const updateMyStudyTaskRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyStudyTask', inputVars);
}
updateMyStudyTaskRef.operationName = 'UpdateMyStudyTask';
exports.updateMyStudyTaskRef = updateMyStudyTaskRef;

exports.updateMyStudyTask = function updateMyStudyTask(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyStudyTaskRef(dcInstance, inputVars));
}
;

const deleteMyStudyTaskRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyStudyTask', inputVars);
}
deleteMyStudyTaskRef.operationName = 'DeleteMyStudyTask';
exports.deleteMyStudyTaskRef = deleteMyStudyTaskRef;

exports.deleteMyStudyTask = function deleteMyStudyTask(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyStudyTaskRef(dcInstance, inputVars));
}
;

const createMyQuizRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyQuiz', inputVars);
}
createMyQuizRef.operationName = 'CreateMyQuiz';
exports.createMyQuizRef = createMyQuizRef;

exports.createMyQuiz = function createMyQuiz(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyQuizRef(dcInstance, inputVars));
}
;

const updateMyQuizRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyQuiz', inputVars);
}
updateMyQuizRef.operationName = 'UpdateMyQuiz';
exports.updateMyQuizRef = updateMyQuizRef;

exports.updateMyQuiz = function updateMyQuiz(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyQuizRef(dcInstance, inputVars));
}
;

const deleteMyQuizRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyQuiz', inputVars);
}
deleteMyQuizRef.operationName = 'DeleteMyQuiz';
exports.deleteMyQuizRef = deleteMyQuizRef;

exports.deleteMyQuiz = function deleteMyQuiz(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyQuizRef(dcInstance, inputVars));
}
;

const createMyQuizQuestionRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyQuizQuestion', inputVars);
}
createMyQuizQuestionRef.operationName = 'CreateMyQuizQuestion';
exports.createMyQuizQuestionRef = createMyQuizQuestionRef;

exports.createMyQuizQuestion = function createMyQuizQuestion(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyQuizQuestionRef(dcInstance, inputVars));
}
;

const updateMyQuizQuestionRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyQuizQuestion', inputVars);
}
updateMyQuizQuestionRef.operationName = 'UpdateMyQuizQuestion';
exports.updateMyQuizQuestionRef = updateMyQuizQuestionRef;

exports.updateMyQuizQuestion = function updateMyQuizQuestion(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyQuizQuestionRef(dcInstance, inputVars));
}
;

const deleteMyQuizQuestionRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyQuizQuestion', inputVars);
}
deleteMyQuizQuestionRef.operationName = 'DeleteMyQuizQuestion';
exports.deleteMyQuizQuestionRef = deleteMyQuizQuestionRef;

exports.deleteMyQuizQuestion = function deleteMyQuizQuestion(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyQuizQuestionRef(dcInstance, inputVars));
}
;

const recordMyQuizAttemptRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'RecordMyQuizAttempt', inputVars);
}
recordMyQuizAttemptRef.operationName = 'RecordMyQuizAttempt';
exports.recordMyQuizAttemptRef = recordMyQuizAttemptRef;

exports.recordMyQuizAttempt = function recordMyQuizAttempt(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(recordMyQuizAttemptRef(dcInstance, inputVars));
}
;

const createMyFlashcardDeckRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyFlashcardDeck', inputVars);
}
createMyFlashcardDeckRef.operationName = 'CreateMyFlashcardDeck';
exports.createMyFlashcardDeckRef = createMyFlashcardDeckRef;

exports.createMyFlashcardDeck = function createMyFlashcardDeck(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyFlashcardDeckRef(dcInstance, inputVars));
}
;

const updateMyFlashcardDeckRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyFlashcardDeck', inputVars);
}
updateMyFlashcardDeckRef.operationName = 'UpdateMyFlashcardDeck';
exports.updateMyFlashcardDeckRef = updateMyFlashcardDeckRef;

exports.updateMyFlashcardDeck = function updateMyFlashcardDeck(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyFlashcardDeckRef(dcInstance, inputVars));
}
;

const deleteMyFlashcardDeckRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyFlashcardDeck', inputVars);
}
deleteMyFlashcardDeckRef.operationName = 'DeleteMyFlashcardDeck';
exports.deleteMyFlashcardDeckRef = deleteMyFlashcardDeckRef;

exports.deleteMyFlashcardDeck = function deleteMyFlashcardDeck(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyFlashcardDeckRef(dcInstance, inputVars));
}
;

const createMyFlashcardRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyFlashcard', inputVars);
}
createMyFlashcardRef.operationName = 'CreateMyFlashcard';
exports.createMyFlashcardRef = createMyFlashcardRef;

exports.createMyFlashcard = function createMyFlashcard(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyFlashcardRef(dcInstance, inputVars));
}
;

const updateMyFlashcardRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyFlashcard', inputVars);
}
updateMyFlashcardRef.operationName = 'UpdateMyFlashcard';
exports.updateMyFlashcardRef = updateMyFlashcardRef;

exports.updateMyFlashcard = function updateMyFlashcard(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyFlashcardRef(dcInstance, inputVars));
}
;

const deleteMyFlashcardRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteMyFlashcard', inputVars);
}
deleteMyFlashcardRef.operationName = 'DeleteMyFlashcard';
exports.deleteMyFlashcardRef = deleteMyFlashcardRef;

exports.deleteMyFlashcard = function deleteMyFlashcard(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteMyFlashcardRef(dcInstance, inputVars));
}
;

const adminCreateUserGamificationProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminCreateUserGamificationProfile', inputVars);
}
adminCreateUserGamificationProfileRef.operationName = 'AdminCreateUserGamificationProfile';
exports.adminCreateUserGamificationProfileRef = adminCreateUserGamificationProfileRef;

exports.adminCreateUserGamificationProfile = function adminCreateUserGamificationProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminCreateUserGamificationProfileRef(dcInstance, inputVars));
}
;

const adminUpdateUserGamificationProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminUpdateUserGamificationProfile', inputVars);
}
adminUpdateUserGamificationProfileRef.operationName = 'AdminUpdateUserGamificationProfile';
exports.adminUpdateUserGamificationProfileRef = adminUpdateUserGamificationProfileRef;

exports.adminUpdateUserGamificationProfile = function adminUpdateUserGamificationProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminUpdateUserGamificationProfileRef(dcInstance, inputVars));
}
;

const adminDeleteUserGamificationProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminDeleteUserGamificationProfile', inputVars);
}
adminDeleteUserGamificationProfileRef.operationName = 'AdminDeleteUserGamificationProfile';
exports.adminDeleteUserGamificationProfileRef = adminDeleteUserGamificationProfileRef;

exports.adminDeleteUserGamificationProfile = function adminDeleteUserGamificationProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminDeleteUserGamificationProfileRef(dcInstance, inputVars));
}
;

const adminCreateUserAchievementRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminCreateUserAchievement', inputVars);
}
adminCreateUserAchievementRef.operationName = 'AdminCreateUserAchievement';
exports.adminCreateUserAchievementRef = adminCreateUserAchievementRef;

exports.adminCreateUserAchievement = function adminCreateUserAchievement(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminCreateUserAchievementRef(dcInstance, inputVars));
}
;

const adminDeleteUserAchievementRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminDeleteUserAchievement', inputVars);
}
adminDeleteUserAchievementRef.operationName = 'AdminDeleteUserAchievement';
exports.adminDeleteUserAchievementRef = adminDeleteUserAchievementRef;

exports.adminDeleteUserAchievement = function adminDeleteUserAchievement(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminDeleteUserAchievementRef(dcInstance, inputVars));
}
;

const getMyReviewTopicsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyReviewTopics', inputVars);
}
getMyReviewTopicsRef.operationName = 'GetMyReviewTopics';
exports.getMyReviewTopicsRef = getMyReviewTopicsRef;

exports.getMyReviewTopics = function getMyReviewTopics(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, false);
  return executeQuery(getMyReviewTopicsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const updateMyTopicReviewRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyTopicReview', inputVars);
}
updateMyTopicReviewRef.operationName = 'UpdateMyTopicReview';
exports.updateMyTopicReviewRef = updateMyTopicReviewRef;

exports.updateMyTopicReview = function updateMyTopicReview(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyTopicReviewRef(dcInstance, inputVars));
}
;
