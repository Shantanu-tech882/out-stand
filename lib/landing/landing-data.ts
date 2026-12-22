export type DemoDepth = "beginner" | "intermediate" | "advanced";

export interface LandingNavLink {
  label: string;
  href: string;
}

export interface DemoAudioClip {
  src: string;
  durationSeconds: number;
}

export interface TutorDemoSample {
  id: string;
  shortLabel: string;
  subject: string;
  topic: string;
  prompt: string;
  attachment: {
    name: string;
    sourceLabel: string;
    kind: "pdf" | "drive";
    detail: string;
    groundedNote: string;
  };
  generalNote: string;
  audioDurationSeconds: number;
  audioClips: Record<DemoDepth, DemoAudioClip>;
  responses: Record<
    DemoDepth,
    {
      headline: string;
      summary: string;
      bullets: string[];
      formula?: string;
      takeaway: string;
    }
  >;
}

export function buildDemoSpokenText(
  sample: TutorDemoSample,
  depth: DemoDepth
): string {
  const resp = sample.responses[depth];
  return [resp.headline, resp.summary, resp.takeaway]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(". ")
    .replace(/\.\s*\./g, ".")
    .replace(/n\s*−\s*1/g, "n minus 1")
    .replace(/x̄/g, "x bar")
    .replace(/σ²/g, "sigma squared")
    .replace(/μ/g, "mu")
    .replace(/ℝⁿ/g, "R to the n");
}

export interface FlashcardDemoCard {
  id: string;
  subject: string;
  prompt: string;
  answer: string;
  hint: string;
}

export interface QuizDemoQuestion {
  id: string;
  subject: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PlannerDemoTask {
  id: string;
  title: string;
  subject: string;
  durationMinutes: number;
  priority: "HIGH" | "MEDIUM" | "REVIEW";
}

export interface SubjectProgressDemo {
  id: string;
  name: string;
  examIn: string;
  completedTopics: number;
  totalTopics: number;
  noteTitle: string;
  noteSummary: string;
  topics: Array<{
    name: string;
    done: boolean;
  }>;
}

export interface HowItWorksStep {
  step: string;
  title: string;
  description: string;
}

export const LANDING_NAV_LINKS: readonly LandingNavLink[] = [
  { label: "Features", href: "#features" },
  { label: "Live Demo", href: "#demo" },
  { label: "Pricing", href: "#pricing" },
] as const;

export const LANDING_FOOTER_GROUPS: readonly {
  heading: string;
  links: readonly LandingNavLink[];
}[] = [
  {
    heading: "Explore",
    links: [
      { label: "Features", href: "#features" },
      { label: "Live Demo", href: "#demo" },
      { label: "Pricing", href: "#pricing" },
    ],
  },
  {
    heading: "Workspace",
    links: [
      { label: "Dashboard", href: "/dashboard" },
      { label: "AI Study Tutor", href: "/tutor" },
      { label: "Study Plan", href: "/plan" },
      { label: "Focus Timer", href: "/focus" },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Create account", href: "/signup" },
      { label: "Plans & credits", href: "/pricing" },
    ],
  },
] as const;

export const TUTOR_DEMO_SAMPLES: readonly TutorDemoSample[] = [
  {
    id: "semaphores",
    shortLabel: "Semaphores in OS",
    subject: "Operating Systems",
    topic: "Process Synchronization",
    prompt: "How do semaphores prevent race conditions when multiple threads share a buffer?",
    attachment: {
      name: "OS_Lecture_06_Sync.pdf",
      sourceLabel: "Google Drive",
      kind: "drive",
      detail: "18 pages · Imported from Drive",
      groundedNote:
        "Referenced from OS_Lecture_06_Sync.pdf (pp. 9–12): wait/signal semantics and bounded-buffer pseudocode.",
    },
    generalNote: "Standard Operating Systems explanation without an attached lecture file.",
    audioDurationSeconds: 26,
    audioClips: {
      beginner: { src: "/audio/landing/semaphores-beginner.wav", durationSeconds: 18 },
      intermediate: { src: "/audio/landing/semaphores-intermediate.wav", durationSeconds: 26 },
      advanced: { src: "/audio/landing/semaphores-advanced.wav", durationSeconds: 27 },
    },
    responses: {
      beginner: {
        headline: "Think of a semaphore like a counter of available keys",
        summary:
          "When several threads want to use the same buffer at once, a semaphore tracks how many slots or keys are free so threads wait their turn instead of overwriting each other.",
        bullets: [
          "wait() checks the counter: if a key is available, it takes one and enters; if zero, the thread sleeps.",
          "signal() returns the key when the thread finishes and wakes up one waiting thread.",
          "A binary semaphore (0 or 1) acts like a single bathroom lock for one critical section.",
        ],
        takeaway:
          "Only threads holding a permit touch the shared data, which stops overlapping edits.",
      },
      intermediate: {
        headline: "Atomic wait (P) and signal (V) serialize critical sections",
        summary:
          "A counting semaphore maintains an integer S manipulated exclusively through atomic wait() and signal() operations, preventing two threads from simultaneously reading and decrementing the counter.",
        bullets: [
          "In a bounded buffer, mutex (init = 1) protects buffer pointers, empty (init = N) counts free slots, and full (init = 0) counts items ready to consume.",
          "Producers run wait(empty) → wait(mutex) → insert → signal(mutex) → signal(full).",
          "Swapping wait(empty) and wait(mutex) risks deadlock if the buffer fills while mutex is held.",
        ],
        formula: "wait(S): while S <= 0 sleep(); S--   |   signal(S): S++; wake_one()",
        takeaway:
          "Always acquire resource-counting semaphores before the binary mutex to avoid hold-and-wait deadlock.",
      },
      advanced: {
        headline: "Linearizable atomic transitions, starvation, and priority inversion",
        summary:
          "Correct semaphore implementations rely on hardware atomics (e.g., CAS/LL-SC) plus an OS spinlock protecting the wait queue so state inspection and blocking occur indivisibly with respect to other CPUs.",
        bullets: [
          "POSIX vs. Mesa semantics: waking a blocked thread moves it to the runnable queue without guaranteeing immediate execution, so conditions should survive interleaving.",
          "A FIFO wait queue prevents unbounded starvation (bounded waiting), whereas an unfair wakeup policy can starve low-priority tasks under contention.",
          "Unlike mutexes, semaphores lack ownership—any thread can call signal()—which enables producer–consumer signaling but prevents priority inheritance.",
        ],
        formula: "Invariant: |signals| + S₀ >= |completed waits|   (S = S₀ + V − P)",
        takeaway:
          "Use ownership-aware mutexes with priority inheritance for mutual exclusion; reserve counting semaphores for cross-thread event/resource signaling.",
      },
    },
  },
  {
    id: "variance",
    shortLabel: "Variance (n−1)",
    subject: "Probability & Statistics",
    topic: "Estimation Theory",
    prompt: "Why does sample variance divide by n − 1 instead of n?",
    attachment: {
      name: "Stats_Week4_Estimators.pdf",
      sourceLabel: "PDF Upload",
      kind: "pdf",
      detail: "11 pages · Local PDF",
      groundedNote:
        "Referenced from Stats_Week4_Estimators.pdf (p. 6): Bessel's correction derivation and sample mean bias.",
    },
    generalNote: "Standard Statistics explanation without an attached lecture file.",
    audioDurationSeconds: 28,
    audioClips: {
      beginner: { src: "/audio/landing/variance-beginner.wav", durationSeconds: 22 },
      intermediate: { src: "/audio/landing/variance-intermediate.wav", durationSeconds: 28 },
      advanced: { src: "/audio/landing/variance-advanced.wav", durationSeconds: 31 },
    },
    responses: {
      beginner: {
        headline: "The sample average sits closer to your data than the real average does",
        summary:
          "When you measure spread using your own sample mean, every data point looks slightly closer to the center than it really is relative to the true population mean.",
        bullets: [
          "Dividing by n consistently underestimates how spread out the full population is.",
          "Dividing by n − 1 makes the fraction slightly larger to correct that underestimate.",
          "With big samples (say n = 1,000), dividing by 999 vs. 1,000 barely changes the answer.",
        ],
        takeaway:
          "Think of n − 1 as a gentle upward adjustment when you do not know the true population mean.",
      },
      intermediate: {
        headline: "Bessel's correction removes the downward bias from estimating μ with x̄",
        summary:
          "Because the sample mean x̄ minimizes the sum of squared deviations for that sample, Σ(xᵢ − x̄)² is strictly smaller on average than Σ(xᵢ − μ)² by exactly σ².",
        bullets: [
          "By linearity of expectation, E[Σ(xᵢ − x̄)²] = (n − 1)σ² for i.i.d. observations.",
          "Once you know x̄ and n − 1 data points, the final value is fixed—leaving only n − 1 degrees of freedom.",
          "Therefore dividing by n − 1 yields an unbiased estimator: E[s²] = σ².",
        ],
        formula: "s² = (1 / (n − 1)) · Σ(xᵢ − x̄)²   ⇒   E[s²] = σ²",
        takeaway:
          "Note that while s² is unbiased for σ², taking the square root s is still slightly biased downward by Jensen's inequality.",
      },
      advanced: {
        headline: "Degrees-of-freedom loss via orthogonal projection onto the residual subspace",
        summary:
          "Centering a vector x ∈ ℝⁿ with H = I − (1/n)11ᵀ projects the noise vector onto an (n − 1)-dimensional subspace orthogonal to the constant vector 1, reducing the expected squared norm by σ².",
        bullets: [
          "Using Σ(xᵢ − x̄)² = Σ(xᵢ − μ)² − n(x̄ − μ)² and Var(x̄) = σ²/n directly gives E[RSS] = nσ² − σ² = (n − 1)σ².",
          "Under normality, (n − 1)s² / σ² ~ χ²_{n−1}, making s² both UMVUE and orthogonal to x̄ (Basu's theorem).",
          "In MSE terms, the MLE (dividing by n) can achieve lower variance and lower MSE than s² (for Gaussian data, dividing by n + 1 minimizes MSE).",
        ],
        formula: "E[‖Hx‖²] = σ² · tr(H) = (n − 1)σ²   |   MSE(c·RSS) min at c = 1/(n+1)",
        takeaway:
          "Unbiasedness (n − 1) is desirable for pooling and inference, not automatically optimal under MSE or likelihood criteria.",
      },
    },
  },
  {
    id: "backprop",
    shortLabel: "Backpropagation",
    subject: "Machine Learning",
    topic: "Neural Network Optimization",
    prompt: "How does backpropagation compute gradients efficiently across deep layers?",
    attachment: {
      name: "ML_Notes_Backprop.pdf",
      sourceLabel: "PDF Upload",
      kind: "pdf",
      detail: "14 pages · Local PDF",
      groundedNote:
        "Referenced from ML_Notes_Backprop.pdf (pp. 4–8): computational graph reverse-mode AD and cached activations.",
    },
    generalNote: "Standard Machine Learning explanation without an attached lecture file.",
    audioDurationSeconds: 25,
    audioClips: {
      beginner: { src: "/audio/landing/backprop-beginner.wav", durationSeconds: 23 },
      intermediate: { src: "/audio/landing/backprop-intermediate.wav", durationSeconds: 25 },
      advanced: { src: "/audio/landing/backprop-advanced.wav", durationSeconds: 25 },
    },
    responses: {
      beginner: {
        headline: "Pass the blame backward from the output error one layer at a time",
        summary:
          "After the network makes a prediction and checks how wrong it is, backpropagation walks backward from the last layer to the first to measure how much each weight nudged the error.",
        bullets: [
          "Forward pass: compute the prediction and save each layer's output.",
          "Backward pass: reuse the error signal from the next layer instead of recalculating everything from scratch.",
          "Update step: nudge every weight slightly in the direction that lowers the loss.",
        ],
        takeaway:
          "Backprop calculates the gradients efficiently—then an optimizer like gradient descent updates the weights.",
      },
      intermediate: {
        headline: "Reverse-mode chain rule caches forward activations to avoid redundant work",
        summary:
          "Rather than differentiating loss L with respect to each weight independently, backprop propagates an error term δˡ = ∂L/∂zˡ backward using cached activations aˡ⁻¹ from the forward pass.",
        bullets: [
          "Layer error recursion: δˡ = ((Wˡ⁺¹)ᵀ δˡ⁺¹) ⊙ σ'(zˡ).",
          "Parameter gradients follow locally: ∂L/∂Wˡ = δˡ (aˡ⁻¹)ᵀ and ∂L/∂bˡ = δˡ.",
          "Computing all weight gradients costs roughly the same order of operations as one forward pass.",
        ],
        formula: "δˡ = ((Wˡ⁺¹)ᵀ δˡ⁺¹) ⊙ σ'(zˡ)   |   ∇_{Wˡ} L = δˡ (aˡ⁻¹)ᵀ",
        takeaway:
          "Caching intermediate activations trades memory for speed—which is why large batch sizes hit GPU memory limits first.",
      },
      advanced: {
        headline: "Vector–Jacobian products (VJPs) over a DAG in O(1) graph traversals",
        summary:
          "Backpropagation is reverse-mode automatic differentiation for a scalar output L: each node stores only the local primitive needed to evaluate the VJP vᵀJ without materializing full Jacobian matrices.",
        bullets: [
          "For f: ℝᵐ → ℝ¹, reverse-mode computes ∇f in a single backward sweep (cost ~2–3× forward), unlike forward-mode which requires O(m) passes.",
          "Repeated products of layer Jacobians Jˡ cause vanishing or exploding norms when singular values deviate from 1; residual paths and normalization stabilize conditioning.",
          "Activation checkpointing recomputes selected forward segments during the backward pass to lower peak memory from O(depth) to O(√depth).",
        ],
        formula: "vᵀ (J_L ⋯ J_2 J_1) = (((vᵀ J_L) ⋯ ) J_2) J_1",
        takeaway:
          "Associativity from left to right turns matrix–matrix products into cheap vector–Jacobian products.",
      },
    },
  },
] as const;

export const FLASHCARD_DEMO_CARDS: readonly FlashcardDemoCard[] = [
  {
    id: "fc-1",
    subject: "Operating Systems",
    prompt: "What are the four Coffman conditions required for deadlock?",
    answer:
      "Mutual exclusion, hold and wait, no preemption, and circular wait.",
    hint: "Break any single condition to prevent deadlock.",
  },
  {
    id: "fc-2",
    subject: "Algorithms",
    prompt: "What is the worst-case time complexity of Dijkstra's algorithm with a binary heap?",
    answer: "O((V + E) log V) for graphs with non-negative edge weights.",
    hint: "Each extract-min and decrease-key takes logarithmic time.",
  },
  {
    id: "fc-3",
    subject: "Linear Algebra",
    prompt: "When is an n × n matrix invertible?",
    answer:
      "When its determinant is non-zero (equivalently full rank n, linearly independent columns, and trivial null space).",
    hint: "Check if 0 is an eigenvalue.",
  },
] as const;

export const QUIZ_DEMO_QUESTIONS: readonly QuizDemoQuestion[] = [
  {
    id: "q-1",
    subject: "Operating Systems",
    question: "Which condition prevents deadlock if processes must request all needed resources upfront?",
    options: [
      "Mutual exclusion",
      "Hold and wait",
      "Circular wait",
      "No preemption",
    ],
    correctIndex: 1,
    explanation:
      "Acquiring all resources atomically before running ensures a process never holds one resource while waiting for another.",
  },
  {
    id: "q-2",
    subject: "Statistics",
    question: "Increasing sample size n by 4× scales the standard error of the sample mean by:",
    options: ["2×", "1/2", "1/4", "1/16"],
    correctIndex: 1,
    explanation:
      "Standard error is σ / √n, so replacing n with 4n divides the standard error by √4 = 2.",
  },
] as const;

export const PLANNER_DEMO_TASKS: readonly PlannerDemoTask[] = [
  {
    id: "t-1",
    title: "Review Semaphore & Mutex notes",
    subject: "Operating Systems",
    durationMinutes: 45,
    priority: "HIGH",
  },
  {
    id: "t-2",
    title: "Practice 12 spaced-repetition flashcards",
    subject: "Algorithms",
    durationMinutes: 20,
    priority: "REVIEW",
  },
  {
    id: "t-3",
    title: "Solve Bessel's correction problem set",
    subject: "Statistics",
    durationMinutes: 40,
    priority: "MEDIUM",
  },
  {
    id: "t-4",
    title: "Run 5-question Backprop quiz check",
    subject: "Machine Learning",
    durationMinutes: 15,
    priority: "REVIEW",
  },
] as const;

export const SUBJECT_PROGRESS_DEMO: readonly SubjectProgressDemo[] = [
  {
    id: "sub-os",
    name: "Operating Systems",
    examIn: "12 days",
    completedTopics: 9,
    totalTopics: 12,
    noteTitle: "Deadlock & Synchronization Summary",
    noteSummary:
      "Covers Coffman conditions, banker's algorithm safety checks, and lock ordering rules for lab exams.",
    topics: [
      { name: "Processes & Threads", done: true },
      { name: "CPU Scheduling", done: true },
      { name: "Semaphores & Mutexes", done: true },
      { name: "Virtual Memory & Paging", done: false },
    ],
  },
  {
    id: "sub-stats",
    name: "Probability & Stats",
    examIn: "18 days",
    completedTopics: 7,
    totalTopics: 10,
    noteTitle: "Point Estimators Key Takeaways",
    noteSummary:
      "Highlights unbiasedness, Bessel's correction (n−1), and confidence interval assumptions.",
    topics: [
      { name: "Random Variables", done: true },
      { name: "Central Limit Theorem", done: true },
      { name: "Bias & Variance", done: true },
      { name: "Hypothesis Testing", done: false },
    ],
  },
  {
    id: "sub-ml",
    name: "Machine Learning",
    examIn: "24 days",
    completedTopics: 5,
    totalTopics: 11,
    noteTitle: "Backpropagation & Regularization",
    noteSummary:
      "Concise breakdown of chain-rule gradient flow, activation caching, and L2 weight decay.",
    topics: [
      { name: "Linear & Logistic Regression", done: true },
      { name: "Gradient Descent", done: true },
      { name: "Backpropagation", done: false },
      { name: "Bias–Variance Tradeoff", done: false },
    ],
  },
] as const;

export const HOW_IT_WORKS_STEPS: readonly HowItWorksStep[] = [
  {
    step: "01",
    title: "Add subjects, notes & Drive files",
    description:
      "Organize your syllabus by subject and exam date, then pull in PDFs, Word (.docx) files, images, or Google Drive docs.",
  },
  {
    step: "02",
    title: "Understand at your depth",
    description:
      "Switch AI Tutor explanations between Beginner, Intermediate, and Advanced—and press Listen for read-aloud narration.",
  },
  {
    step: "03",
    title: "Lock it in before exam day",
    description:
      "Turn weak topics into spaced-repetition Flashcards, instant Quizzes, adaptive daily schedules, and Focus timer blocks.",
  },
] as const;

export const TUTOR_SOURCE_CHIPS = [
  { id: "pdf", label: "PDF", detail: "Parse lecture slides & handouts inline." },
  { id: "docx", label: "DOCX", detail: "Attach Word (.docx) study guides and lab manuals." },
  { id: "image", label: "Image", detail: "Upload PNG, JPG, or WebP whiteboard photos & diagrams." },
  { id: "drive", label: "Google Drive", detail: "Pick Docs, Slides, PDFs, or images from Drive." },
  { id: "notes", label: "Notes", detail: "Keep coursework summaries organized by subject." },
] as const;
