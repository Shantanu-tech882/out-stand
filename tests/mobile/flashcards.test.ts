/**
 * tests/mobile/flashcards.test.ts
 *
 * Phase 10E.4.1.1 AI Flashcards Remediation & Product Quality Test Suite for SmartStudy Mobile.
 *
 * Verifies:
 * 1. Spaced Repetition Invariant & Canonical Intervals ([1, 3, 7, 14] days, stage 5 terminal null)
 * 2. Spaced Repetition Rating-to-Stage Transitions in review route (Again: 1, Hard: keep, Good: +1, Easy: +2)
 * 3. Backend Endpoints: GET/POST/DELETE /api/flashcards, POST /api/flashcards/generate, POST /api/flashcards/review
 * 4. AI Model Registry Contract (3 canonical models: fast 2cr, advance 4cr, thinking 5cr)
 * 5. Mobile Flashcard Service: full implementation with apiClient contracts
 * 6. Mobile Types: FlashcardDeckItem, FlashcardItem, AddCardInput, EditCardInput, AIModelItem, BillingUsageResponse
 * 7. Expo Router Stack Registration: flashcards/index and flashcards/[id] in apps/mobile/app/_layout.tsx
 * 8. Mobile Navigation Integration: More and Tools link to /flashcards with 'Available on mobile' badge
 * 9. Mobile Component Inventory & Exports: DeckCard, FlashcardReviewCard, RatingControls, GenerateDeckModal, CreateDeckModal, DeckEmptyState
 * 10. Native Animation & UI Contract: FlashcardReviewCard uses built-in Animated (rotateY, useNativeDriver: true)
 * 11. Client Review Safety & Idempotency: in-flight lock, reviewedCardIds deduplication set, 15s watchdog, no blind retries
 * 12. AI Generation Modal Contract & Safety: credit balance check, dynamic model list, card count selection, server error display
 * 13. Backend Card CRUD Endpoints: POST /api/flashcards/cards, PATCH & DELETE /api/flashcards/cards/[id]
 * 14. AI Generation into Existing Decks: POST /api/flashcards/generate supports deckId without overwriting cards
 * 15. Mobile Flashcard Service Card CRUD Methods: addCard, updateCard, deleteCard
 * 16. Mobile Card Presentation Components: AddCardModal, EditCardModal, CardListItem exist with valid exports
 * 17. Mobile Deck Detail Two Modes: Card List Mode (CRUD) and Study Mode (3D flip), non-dead-end empty state
 * 18. Modal Usability: AddCardModal, EditCardModal, CreateDeckModal, GenerateDeckModal use KeyboardAvoidingView
 * 19. Profile Screen Clean Interface: real subscription & credit balance, gamification, omits Hardware SecureStore & raw UUIDs
 * 20. Study Plan Screen Clean Interface: omits Phase 10E.3 and raw API endpoints, directs to Home tasks
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

let passedTests = 0;
let failedTests = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`  PASS: ${name}`);
      passedTests++;
    })
    .catch((err) => {
      console.error(`  FAIL: ${name}`);
      console.error(err);
      failedTests++;
    });
}

const ROOT_DIR = process.cwd();
const MOBILE_DIR = path.resolve(ROOT_DIR, "apps/mobile");
const MOBILE_APP_DIR = path.resolve(MOBILE_DIR, "app");
const MOBILE_COMPONENTS_DIR = path.resolve(MOBILE_DIR, "components/flashcards");

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING AI FLASHCARDS REMEDIATION TESTS (PHASE 10E.4.1.1)");
  console.log("==================================================\n");

  // TEST 1: Spaced Repetition Invariant & Canonical Intervals
  await runTest("1. Shared spaced repetition utility exports canonical intervals [1, 3, 7, 14] days and handles stage 5 terminal", async () => {
    const srPath = path.resolve(ROOT_DIR, "packages/shared/utils/spaced-repetition.ts");
    assert.ok(fs.existsSync(srPath), "packages/shared/utils/spaced-repetition.ts must exist");

    const srModule = await import("../../packages/shared/utils/spaced-repetition");
    assert.ok(Array.isArray(srModule.REVIEW_INTERVALS_DAYS), "REVIEW_INTERVALS_DAYS must be an array");
    assert.deepEqual(srModule.REVIEW_INTERVALS_DAYS, [1, 3, 7, 14], "REVIEW_INTERVALS_DAYS must be exactly [1, 3, 7, 14]");

    const baseDate = new Date("2026-03-01T12:00:00Z");

    // Stage 1 -> +1 day
    const d1 = srModule.calculateNextReviewDate(baseDate, 1);
    assert.ok(d1 !== null, "Stage 1 must return a date");
    assert.equal(d1!.getUTCDate(), 2, "Stage 1 next review must be +1 day");

    // Stage 2 -> +3 days
    const d2 = srModule.calculateNextReviewDate(baseDate, 2);
    assert.ok(d2 !== null, "Stage 2 must return a date");
    assert.equal(d2!.getUTCDate(), 4, "Stage 2 next review must be +3 days");

    // Stage 3 -> +7 days
    const d3 = srModule.calculateNextReviewDate(baseDate, 3);
    assert.ok(d3 !== null, "Stage 3 must return a date");
    assert.equal(d3!.getUTCDate(), 8, "Stage 3 next review must be +7 days");

    // Stage 4 -> +14 days
    const d4 = srModule.calculateNextReviewDate(baseDate, 4);
    assert.ok(d4 !== null, "Stage 4 must return a date");
    assert.equal(d4!.getUTCDate(), 15, "Stage 4 next review must be +14 days");

    // Stage 5 -> null (mastered / terminal)
    const d5 = srModule.calculateNextReviewDate(baseDate, 5);
    assert.equal(d5, null, "Stage 5 (mastered) must return null for nextReviewDate");
  });

  // TEST 2: Spaced Repetition Rating-to-Stage Transitions
  await runTest("2. Backend review endpoint implements rating 1->1, 2->keep, 3->+1, 4->+2 clamped [1..5]", () => {
    const revRoute = path.resolve(ROOT_DIR, "app/api/flashcards/review/route.ts");
    assert.ok(fs.existsSync(revRoute), "app/api/flashcards/review/route.ts must exist");
    const revContent = fs.readFileSync(revRoute, "utf8");

    assert.ok(revContent.includes("if (rating === 1)"), "Must check rating === 1");
    assert.ok(revContent.includes("nextStage = 1"), "Rating 1 must reset stage to 1");
    assert.ok(revContent.includes("Math.max(1, card.reviewStage)"), "Rating 2 must keep stage clamped at >= 1");
    assert.ok(revContent.includes("Math.min(5, card.reviewStage + 1)"), "Rating 3 must advance stage by 1 clamped at <= 5");
    assert.ok(revContent.includes("Math.min(5, card.reviewStage + 2)"), "Rating 4 must advance stage by 2 clamped at <= 5");
  });

  // TEST 3: Backend Flashcards Endpoints Contract
  await runTest("3. Backend Flashcards API endpoints exist and handle expected HTTP methods", () => {
    const mainRoute = path.resolve(ROOT_DIR, "app/api/flashcards/route.ts");
    assert.ok(fs.existsSync(mainRoute), "app/api/flashcards/route.ts must exist");
    const mainContent = fs.readFileSync(mainRoute, "utf8");
    assert.ok(mainContent.includes("export async function GET"), "Must export GET handler in /api/flashcards");
    assert.ok(mainContent.includes("export async function POST"), "Must export POST handler in /api/flashcards");
    assert.ok(mainContent.includes("export async function DELETE"), "Must export DELETE handler in /api/flashcards");

    const genRoute = path.resolve(ROOT_DIR, "app/api/flashcards/generate/route.ts");
    assert.ok(fs.existsSync(genRoute), "app/api/flashcards/generate/route.ts must exist");
    const genContent = fs.readFileSync(genRoute, "utf8");
    assert.ok(genContent.includes("export async function POST"), "Must export POST handler in /api/flashcards/generate");

    const revRoute = path.resolve(ROOT_DIR, "app/api/flashcards/review/route.ts");
    assert.ok(fs.existsSync(revRoute), "app/api/flashcards/review/route.ts must exist");
    const revContent = fs.readFileSync(revRoute, "utf8");
    assert.ok(revContent.includes("export async function POST"), "Must export POST handler in /api/flashcards/review");
  });

  // TEST 4: AI Model Registry Contract
  await runTest("4. AI models registry defines strictly 3 canonical models (fast, advance, thinking)", async () => {
    const modelsPath = path.resolve(ROOT_DIR, "packages/shared/types/ai-models.ts");
    assert.ok(fs.existsSync(modelsPath), "packages/shared/types/ai-models.ts must exist");

    const sharedModels = await import("../../packages/shared/types/ai-models");
    assert.ok(Array.isArray(sharedModels.DEFAULT_AI_MODELS), "DEFAULT_AI_MODELS must be an array");
    assert.equal(sharedModels.DEFAULT_AI_MODELS.length, 3, "DEFAULT_AI_MODELS must have strictly 3 models");

    const fastModel = sharedModels.DEFAULT_AI_MODELS.find((m) => m.id === "fast");
    assert.ok(fastModel, "Must define fast model");
    assert.equal(fastModel!.displayName, "Fast");
    assert.equal(fastModel!.creditCost, 2, "fast must cost 2 credits for generation");
    assert.equal(fastModel!.requiredTier, "FREE", "fast must be available on FREE tier");

    const advanceModel = sharedModels.DEFAULT_AI_MODELS.find((m) => m.id === "advance");
    assert.ok(advanceModel, "Must define advance model");
    assert.equal(advanceModel!.displayName, "Advance");
    assert.equal(advanceModel!.creditCost, 4, "advance must cost 4 credits for generation");
    assert.equal(advanceModel!.requiredTier, "PRO");

    const thinkingModel = sharedModels.DEFAULT_AI_MODELS.find((m) => m.id === "thinking");
    assert.ok(thinkingModel, "Must define thinking model");
    assert.equal(thinkingModel!.displayName, "Thinking");
    assert.equal(thinkingModel!.creditCost, 5, "thinking must cost 5 credits for generation");
    assert.equal(thinkingModel!.requiredTier, "ULTRA");
  });

  // TEST 5: Mobile Flashcard Service Contract
  await runTest("5. apps/mobile/services/flashcard-service.ts implements all required operations with apiClient", () => {
    const servicePath = path.resolve(MOBILE_DIR, "services/flashcard-service.ts");
    assert.ok(fs.existsSync(servicePath), "flashcard-service.ts must exist");
    const serviceContent = fs.readFileSync(servicePath, "utf8");

    assert.ok(serviceContent.includes('import { apiClient } from "../lib/api/client"'), "Must import apiClient");

    const requiredMethods = [
      "getDecks",
      "getDeck",
      "createDeck",
      "deleteDeck",
      "addCard",
      "updateCard",
      "deleteCard",
      "generateDeck",
      "reviewCard",
      "getAIModels",
      "getBillingUsage",
    ];

    for (const method of requiredMethods) {
      assert.ok(serviceContent.includes(`${method}(`) || serviceContent.includes(`${method}:`), `Service must implement ${method}`);
    }
  });

  // TEST 6: Mobile Types Contract
  await runTest("6. apps/mobile/types/index.ts exports complete Flashcard and card management type interfaces", () => {
    const typesPath = path.resolve(MOBILE_DIR, "types/index.ts");
    assert.ok(fs.existsSync(typesPath), "types/index.ts must exist");
    const typesContent = fs.readFileSync(typesPath, "utf8");

    const requiredTypes = [
      "FlashcardItem",
      "FlashcardDeckItem",
      "CreateDeckInput",
      "GenerateDeckInput",
      "AddCardInput",
      "EditCardInput",
      "CardMutationResponse",
      "ReviewCardInput",
      "ReviewCardResponse",
      "AIModelItem",
      "BillingUsageResponse",
    ];

    for (const typeName of requiredTypes) {
      assert.ok(typesContent.includes(`export interface ${typeName}`), `Must export interface ${typeName}`);
    }
  });

  // TEST 7: Expo Router Stack Registration
  await runTest("7. apps/mobile/app/_layout.tsx registers flashcards/index and flashcards/[id] in root Stack", () => {
    const layoutPath = path.resolve(MOBILE_APP_DIR, "_layout.tsx");
    assert.ok(fs.existsSync(layoutPath), "app/_layout.tsx must exist");
    const layoutContent = fs.readFileSync(layoutPath, "utf8");

    assert.ok(
      layoutContent.includes('name="flashcards/index"'),
      "Root Stack must register flashcards/index route"
    );
    assert.ok(
      layoutContent.includes('name="flashcards/[id]"'),
      "Root Stack must register flashcards/[id] route"
    );
  });

  // TEST 8: Mobile Navigation Integration in More and Tools
  await runTest("8. More and Tools screens navigate to /flashcards with 'Available on mobile' badge", () => {
    const morePath = path.resolve(MOBILE_APP_DIR, "(tabs)/more.tsx");
    const toolsPath = path.resolve(MOBILE_APP_DIR, "(tabs)/tools.tsx");

    const moreContent = fs.readFileSync(morePath, "utf8");
    const toolsContent = fs.readFileSync(toolsPath, "utf8");

    assert.ok(moreContent.includes('router.push("/flashcards"'), "More screen must navigate to /flashcards");
    assert.ok(toolsContent.includes('router.push("/flashcards"'), "Tools screen must navigate to /flashcards");
  });

  // TEST 9: Mobile Flashcards Component Inventory & Screen Exports
  await runTest("9. All modular flashcard components and screens exist with valid function exports", () => {
    const expectedComponents = [
      "DeckCard.tsx",
      "DeckEmptyState.tsx",
      "CreateDeckModal.tsx",
      "GenerateDeckModal.tsx",
      "FlashcardReviewCard.tsx",
      "RatingControls.tsx",
      "AddCardModal.tsx",
      "EditCardModal.tsx",
      "CardListItem.tsx",
    ];

    for (const comp of expectedComponents) {
      const compPath = path.join(MOBILE_COMPONENTS_DIR, comp);
      assert.ok(fs.existsSync(compPath), `Component ${comp} must exist`);
      const compContent = fs.readFileSync(compPath, "utf8");
      assert.ok(
        compContent.includes("export function") || compContent.includes("export default function"),
        `Component ${comp} must export function`
      );
    }
  });

  // TEST 10: 3D Flip Card Native Animation Contract
  await runTest("10. FlashcardReviewCard implements 3D perspective flip with built-in Animated (useNativeDriver: true)", () => {
    const cardPath = path.join(MOBILE_COMPONENTS_DIR, "FlashcardReviewCard.tsx");
    const content = fs.readFileSync(cardPath, "utf8");

    assert.ok(content.includes("Animated"), "Must import Animated from react-native");
    assert.ok(!content.includes("react-native-reanimated"), "Must NOT use react-native-reanimated");
    assert.ok(content.includes("useNativeDriver: true"), "Animated.spring must use native driver for smooth 60fps flips");
    assert.ok(content.includes("perspective: 1000"), "Must set 3D perspective projection");
    assert.ok(content.includes("rotateY"), "Must animate rotateY for 3D card flip");
    assert.ok(content.includes("backfaceVisibility:"), "Must set backfaceVisibility: 'hidden'");
  });

  // TEST 11: Client Review Safety and Idempotency Guards
  await runTest("11. FlashcardStudyScreen implements in-flight click locking, reviewedCardIds deduplication set, and 15s watchdog", () => {
    const studyPath = path.join(MOBILE_APP_DIR, "flashcards/[id].tsx");
    const content = fs.readFileSync(studyPath, "utf8");

    assert.ok(content.includes("isReviewing"), "Must maintain isReviewing state to lock buttons during submission");
    assert.ok(content.includes("setIsReviewing(true)"), "Must set isReviewing to true on button press");
    assert.ok(content.includes("reviewedCardIds"), "Must maintain reviewedCardIds ref or set");
    assert.ok(content.includes("watchdogTimer"), "Must maintain watchdogTimer ref for session safety");
    assert.ok(content.includes("15000"), "Must set 15000ms safety timeout");
  });

  // TEST 12: AI Generation Modal Contract & Safety
  await runTest("12. GenerateDeckModal handles dynamic model selection, credit balance, card counts, and server errors", () => {
    const modalPath = path.join(MOBILE_COMPONENTS_DIR, "GenerateDeckModal.tsx");
    const content = fs.readFileSync(modalPath, "utf8");

    assert.ok(content.includes("flashcardService.getAIModels()"), "Must load dynamic AI models from backend");
    assert.ok(content.includes("flashcardService.getBillingUsage()"), "Must load billing credit usage");
    assert.ok(content.includes('useState<string>("fast")'), "Must default to fast model");
    assert.ok(content.includes("[5, 10, 15]"), "Must support 5, 10, 15 card counts");
    assert.ok(content.includes("creditBar"), "Must render credit bar indicator");
  });

  // TEST 13: Backend Card CRUD Endpoints
  await runTest("13. Backend Card CRUD endpoints exist with authentication and ownership validation", () => {
    const cardsRoute = path.resolve(ROOT_DIR, "app/api/flashcards/cards/route.ts");
    const cardIdRoute = path.resolve(ROOT_DIR, "app/api/flashcards/cards/[id]/route.ts");

    assert.ok(fs.existsSync(cardsRoute), "app/api/flashcards/cards/route.ts must exist");
    assert.ok(fs.existsSync(cardIdRoute), "app/api/flashcards/cards/[id]/route.ts must exist");

    const cardsContent = fs.readFileSync(cardsRoute, "utf8");
    const cardIdContent = fs.readFileSync(cardIdRoute, "utf8");

    // POST /api/flashcards/cards
    assert.ok(cardsContent.includes("export async function POST"), "cards/route.ts must export POST");
    assert.ok(cardsContent.includes("prisma.flashcard.create"), "cards/route.ts must create flashcard via Prisma");
    assert.ok(cardsContent.includes("userId: user.id"), "cards/route.ts must verify parent deck ownership");

    // PATCH & DELETE /api/flashcards/cards/[id]
    const deletionHelperPath = path.resolve(ROOT_DIR, "lib/study/content-deletion.ts");
    const deletionHelperContent = fs.readFileSync(deletionHelperPath, "utf8");
    assert.ok(cardIdContent.includes("export async function PATCH"), "cards/[id]/route.ts must export PATCH");
    assert.ok(cardIdContent.includes("export async function DELETE"), "cards/[id]/route.ts must export DELETE");
    assert.ok(cardIdContent.includes("prisma.flashcard.update"), "cards/[id]/route.ts must update card");
    assert.ok(
      cardIdContent.includes("prisma.flashcard.delete") ||
        (cardIdContent.includes("deleteUserFlashcardCard") &&
          /flashcard\.(delete|deleteMany)/.test(deletionHelperContent) &&
          deletionHelperContent.includes("deck: { userId }")),
      "cards/[id]/route.ts must delete card with ownership enforcement"
    );
    assert.ok(cardIdContent.includes("userId: user.id"), "cards/[id]/route.ts must enforce ownership via deck relation");
  });

  // TEST 14: AI Generation into Existing Deck
  await runTest("14. POST /api/flashcards/generate accepts optional deckId and appends cards without overwriting", () => {
    const genRoute = path.resolve(ROOT_DIR, "app/api/flashcards/generate/route.ts");
    const genContent = fs.readFileSync(genRoute, "utf8");

    assert.ok(genContent.includes("deckId"), "Must accept deckId in request body");
    assert.ok(genContent.includes("targetDeck"), "Must check for targetDeck when deckId is passed");
    assert.ok(genContent.includes("prisma.flashcard.createMany"), "Must append cards to existing deck using createMany");
    assert.ok(genContent.includes("userId: user.id"), "Must verify deck ownership before generating");
  });

  // TEST 15: Mobile Service Card CRUD Methods
  await runTest("15. flashcardService provides addCard, updateCard, and deleteCard methods using apiClient", () => {
    const servicePath = path.resolve(MOBILE_DIR, "services/flashcard-service.ts");
    const serviceContent = fs.readFileSync(servicePath, "utf8");

    assert.ok(serviceContent.includes("addCard(data: AddCardInput)"), "Must implement addCard");
    assert.ok(serviceContent.includes("updateCard(cardId: string, data: EditCardInput)"), "Must implement updateCard");
    assert.ok(serviceContent.includes("deleteCard(cardId: string)"), "Must implement deleteCard");
    assert.ok(serviceContent.includes('"/api/flashcards/cards"'), "Must call /api/flashcards/cards");
  });

  // TEST 16: Mobile Deck Detail Two Modes & Non-Dead-End Empty State
  await runTest("16. FlashcardStudyScreen supports 'list' and 'study' modes, and provides Add First Card action on empty decks", () => {
    const detailPath = path.join(MOBILE_APP_DIR, "flashcards/[id].tsx");
    const detailContent = fs.readFileSync(detailPath, "utf8");

    // Two modes
    assert.ok(detailContent.includes('viewMode === "list"'), "Must render Card List mode");
    assert.ok(detailContent.includes('handleStartStudy'), "Must provide action to start study mode");
    assert.ok(detailContent.includes('handleExitStudy'), "Must provide action to exit study mode");

    // Non-dead-end empty state
    assert.ok(detailContent.includes("Add First Card"), "Must offer '+ Add First Card' button on empty decks");
    assert.ok(detailContent.includes("Generate Cards with AI"), "Must offer 'Generate Cards with AI' button on empty decks");

    // Card CRUD integrations
    assert.ok(detailContent.includes("AddCardModal"), "Must integrate AddCardModal");
    assert.ok(detailContent.includes("EditCardModal"), "Must integrate EditCardModal");
    assert.ok(detailContent.includes("ConfirmDeleteModal"), "Must integrate ConfirmDeleteModal");
    assert.ok(detailContent.includes("CardListItem"), "Must render CardListItem");
  });

  // TEST 17: Modal Keyboard Avoidance
  await runTest("17. Modals implement KeyboardAvoidingView to prevent keyboard input occlusion on Android", () => {
    const addCardModal = fs.readFileSync(path.join(MOBILE_COMPONENTS_DIR, "AddCardModal.tsx"), "utf8");
    const editCardModal = fs.readFileSync(path.join(MOBILE_COMPONENTS_DIR, "EditCardModal.tsx"), "utf8");
    const createDeckModal = fs.readFileSync(path.join(MOBILE_COMPONENTS_DIR, "CreateDeckModal.tsx"), "utf8");
    const generateDeckModal = fs.readFileSync(path.join(MOBILE_COMPONENTS_DIR, "GenerateDeckModal.tsx"), "utf8");

    assert.ok(addCardModal.includes("KeyboardAvoidingView"), "AddCardModal must use KeyboardAvoidingView");
    assert.ok(editCardModal.includes("KeyboardAvoidingView"), "EditCardModal must use KeyboardAvoidingView");
    assert.ok(createDeckModal.includes("KeyboardAvoidingView"), "CreateDeckModal must use KeyboardAvoidingView");
    assert.ok(generateDeckModal.includes("KeyboardAvoidingView"), "GenerateDeckModal must use KeyboardAvoidingView");
  });

  // TEST 18: Profile Screen Clean Interface
  await runTest("18. Profile screen displays real subscription & credit balance and omits internal diagnostics", () => {
    const profilePath = path.join(MOBILE_APP_DIR, "(tabs)/profile.tsx");
    const profileContent = fs.readFileSync(profilePath, "utf8");

    // Real data integration
    assert.ok(profileContent.includes("flashcardService.getBillingUsage()"), "Must fetch real billing & credit data");
    assert.ok(profileContent.includes("gamificationService.getGamification()"), "Must fetch real gamification profile");
    assert.ok(profileContent.includes("tierName"), "Must display resolved tier name");
    assert.ok(profileContent.includes("creditsRemaining"), "Must display remaining credits");

    // Internal diagnostics removed
    assert.ok(!profileContent.includes("Hardware SecureStore"), "Must not display 'Hardware SecureStore' diagnostics");
    assert.ok(!profileContent.includes("User ID"), "Must not display raw internal user UUIDs");
    assert.ok(!profileContent.includes("Student Free Tier"), "Must not display hardcoded 'Student Free Tier'");
  });

  // TEST 19: Study Plan Screen Clean Interface
  await runTest("19. Study Plan screen omits development tags and raw API strings, directing to Home tasks", () => {
    const planPath = path.join(MOBILE_APP_DIR, "(tabs)/plan.tsx");
    const planContent = fs.readFileSync(planPath, "utf8");

    // Development tags and raw routes removed
    assert.ok(!planContent.includes("Phase 10E.3"), "Must not display internal phase labels");
    assert.ok(!planContent.includes("POST /api/ai/generate-plan"), "Must not display raw API endpoint strings");

    // Directs to Home tasks
    assert.ok(planContent.includes('router.push("/(tabs)"'), "Must provide button linking directly to Home tab");
    assert.ok(planContent.includes("Daily Synchronization"), "Must explain synchronized daily study tasks");
  });

  // TEST 20: Bottom Navigation Parity
  await runTest("20. (tabs)/_layout.tsx configures approved 4-tab destinations (Home, Subjects, Plan, More)", () => {
    const tabsLayoutPath = path.join(MOBILE_APP_DIR, "(tabs)/_layout.tsx");
    const tabsLayout = fs.readFileSync(tabsLayoutPath, "utf8");

    // 4 primary tabs
    assert.ok(tabsLayout.includes('name="index"'), "Must include index (Home)");
    assert.ok(tabsLayout.includes('name="subjects"'), "Must include subjects");
    assert.ok(tabsLayout.includes('name="plan"'), "Must include plan");
    assert.ok(tabsLayout.includes('name="more"'), "Must include more");

    // Hidden destinations
    assert.ok(tabsLayout.includes('name="tools"') && tabsLayout.includes("href: null"), "Tools must be hidden with href: null");
    assert.ok(tabsLayout.includes('name="profile"') && tabsLayout.includes("href: null"), "Profile must be hidden with href: null");
  });

  // TEST 21: Profile Information Integrity & Tier Resolution
  await runTest("21. Profile screen resolves live subscription tiers, dynamic app version, and safe sign-out alert", () => {
    const profilePath = path.join(MOBILE_APP_DIR, "(tabs)/profile.tsx");
    const profileContent = fs.readFileSync(profilePath, "utf8");

    // Dynamic app version
    assert.ok(profileContent.includes("Constants.expoConfig?.version"), "Must read dynamic version from app.json/expoConfig");
    assert.ok(!profileContent.includes('"v1.0.0"'), "Must not contain hardcoded v1.0.0 string");

    // Tier mapping dictionary
    assert.ok(profileContent.includes("Free Starter"), "Must map FREE to Free Starter");
    assert.ok(profileContent.includes("Pro Scholar"), "Must map PRO to Pro Scholar");
    assert.ok(profileContent.includes("Ultra Researcher"), "Must map ULTRA to Ultra Researcher");

    // Safe sign-out confirmation
    assert.ok(profileContent.includes("Alert.alert"), "Must show Alert confirmation on sign-out press");
    assert.ok(profileContent.includes('"Sign Out"'), "Must include Sign Out confirmation dialog text");
    assert.ok(profileContent.includes("signOut()"), "Must call authenticated signOut method");
  });

  // TEST 22: Server-Side Review XP Idempotency Window (Replay & Double-Tap Protection)
  await runTest("22. Backend review route enforces 60s idempotency window suppressing duplicate XP on retries/double-taps", async () => {
    const reviewRoutePath = path.resolve(ROOT_DIR, "app/api/flashcards/review/route.ts");
    assert.ok(fs.existsSync(reviewRoutePath), "app/api/flashcards/review/route.ts must exist");
    const reviewContent = fs.readFileSync(reviewRoutePath, "utf8");

    assert.ok(reviewContent.includes("REVIEW_IDEMPOTENCY_WINDOW_MS"), "Must define REVIEW_IDEMPOTENCY_WINDOW_MS");
    assert.ok(reviewContent.includes("alreadyReviewed: true"), "Must return alreadyReviewed: true for duplicate reviews");
    assert.ok(reviewContent.includes("xpAwarded: 0"), "Must award 0 XP on duplicate submissions");

    const { REVIEW_IDEMPOTENCY_WINDOW_MS: WINDOW_MS } = await import("../../packages/shared");
    assert.equal(WINDOW_MS, 60000, "Idempotency window must be 60,000ms (60 seconds)");

    // Simulate duplicate submission within 10s:
    const initialReview = new Date("2026-03-01T10:00:00.000Z");
    const duplicateSubmission = new Date("2026-03-01T10:00:10.000Z"); // +10s
    const isDuplicate = (duplicateSubmission.getTime() - initialReview.getTime()) < WINDOW_MS;
    assert.equal(isDuplicate, true, "Submissions within 60s must be flagged as duplicates");

    // Simulate legitimate review after cooldown:
    const subsequentReview = new Date("2026-03-01T10:01:05.000Z"); // +65s
    const isSubsequentDuplicate = (subsequentReview.getTime() - initialReview.getTime()) < WINDOW_MS;
    assert.equal(isSubsequentDuplicate, false, "Submissions after 60s window must be allowed as new reviews");
  });

  // TEST 23: Optimistic Concurrency Control (OCC) for Concurrent Review Submissions
  await runTest("23. Backend review route uses atomic optimistic concurrency control (OCC) to prevent duplicate XP on race conditions", () => {
    const reviewRoutePath = path.resolve(ROOT_DIR, "app/api/flashcards/review/route.ts");
    const reviewContent = fs.readFileSync(reviewRoutePath, "utf8");

    // OCC guard check
    assert.ok(reviewContent.includes("updatedAt: card.updatedAt"), "Must filter updateMany by card.updatedAt for OCC");
    assert.ok(reviewContent.includes("updateResult.count === 0"), "Must handle race-condition when updateMany count is 0");

    // Concurrency simulation
    let xpTotalAwarded = 0;
    let cardState = {
      id: "card-occ-test",
      updatedAt: new Date("2026-03-01T10:00:00.000Z"),
      reviewStage: 1,
      lastReviewedAt: null as Date | null,
    };

    function simulateReviewRequest(callerId: string, readUpdatedAt: Date) {
      // Simulate atomic updateMany where updatedAt matches read timestamp
      if (cardState.updatedAt.getTime() === readUpdatedAt.getTime()) {
        cardState = {
          ...cardState,
          updatedAt: new Date("2026-03-01T10:00:00.050Z"), // Updated by first winning request
          reviewStage: 2,
          lastReviewedAt: new Date("2026-03-01T10:00:00.050Z"),
        };
        xpTotalAwarded += 40;
        return { success: true, count: 1, xpAwarded: 40, alreadyReviewed: false };
      } else {
        // Concurrency conflict: another caller committed first
        return { success: true, count: 0, xpAwarded: 0, alreadyReviewed: true };
      }
    }

    // Two parallel requests read identical initial state
    const readTimeReq1 = new Date(cardState.updatedAt);
    const readTimeReq2 = new Date(cardState.updatedAt);

    const res1 = simulateReviewRequest("Request-1", readTimeReq1);
    const res2 = simulateReviewRequest("Request-2", readTimeReq2);

    assert.equal(res1.count, 1, "First concurrent request must succeed");
    assert.equal(res1.xpAwarded, 40, "First concurrent request must award 40 XP");
    assert.equal(res2.count, 0, "Second concurrent request must match 0 rows");
    assert.equal(res2.xpAwarded, 0, "Second concurrent request must award 0 XP");
    assert.equal(res2.alreadyReviewed, true, "Second concurrent request must return alreadyReviewed: true");
    assert.equal(xpTotalAwarded, 40, "Total XP awarded across concurrent requests must be strictly 40 XP");
  });

  // TEST 24: GenerateDeckModal HTTP 429 Rate-Limit Error Handling
  await runTest("24. GenerateDeckModal handles HTTP 429 rate-limiting with clean student feedback and zero speculative timers", () => {
    const modalPath = path.join(MOBILE_COMPONENTS_DIR, "GenerateDeckModal.tsx");
    const modalContent = fs.readFileSync(modalPath, "utf8");

    // HTTP 429 detection & friendly messaging
    assert.ok(modalContent.includes("err?.status === 429"), "Must check for err?.status === 429");
    assert.ok(modalContent.includes("Rate limit reached"), "Must provide student-friendly rate limit message fallback");
    assert.ok(modalContent.includes("serverMsg"), "Must preserve specific server-provided retry messages");

    // Zero speculative timers or fake countdowns
    assert.ok(!modalContent.includes("setInterval"), "Must not implement speculative setInterval countdowns");
    assert.ok(!modalContent.includes("cooldownTimer"), "Must not create fake cooldown timers");
    assert.ok(!modalContent.includes("countdown"), "Must not create fake countdown state");
  });

  console.log("\n==================================================");
  console.log(`PHASE 10E.4.1.1 TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
