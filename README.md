<div align="center">

# OUT-STAND

**AI-Powered Personalized Study Planner & Exam Preparation Workspace**

Unifying syllabus-aware AI tutoring, structured study notes, custom practice quizzes, SuperMemo-2 spaced-repetition flashcards, and deep-work focus timers in a single dark-native web application.

[![Live App](https://img.shields.io/badge/Live_Demo-out--stand.vercel.app-4F6BFF?style=for-the-badge&logo=vercel&logoColor=white)](https://out-stand.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Razorpay](https://img.shields.io/badge/Payments-Razorpay_UPI-0C2451?style=for-the-badge&logo=razorpay&logoColor=white)](https://razorpay.com/)

</div>

---

## Overview

Students preparing for exams typically juggle disconnected tools—separate note apps, flashcard decks, Pomodoro timers, and generic AI chats that lack syllabus context—while facing recurring USD subscriptions.

**OUT-STAND** consolidates the entire exam-prep loop into one workspace backed by a free starter tier and non-expiring INR credit top-ups via UPI and Razorpay.

---

## Core Features

- **Personalized Study Dashboard** — Exam countdown tracker, daily completion metrics, consistency percentage, study streaks, curriculum readiness overview, and **Smart Recommendations** that automatically flag low-confidence topics for targeted review.
- **Context-Aware AI Study Tutor** — Interactive academic assistant scoped by **Subject** and **Topic**, with configurable AI model speed, selectable **Explanation Depth** (`Beginner`, `Intermediate`, `Advanced`), chat history, file attachments, and audio playback (`Listen`).
- **Study Notes** — Subject-organized coursework notes with full-text search, AI-generated summaries, and key exam concept extraction.
- **Quiz Generator & Practice Engine** — Custom AI practice tests generated directly from subjects, topics, or notes to evaluate mastery, stored in a searchable Quiz Repository.
- **AI Flashcards & Spaced Repetition** — Automated revision decks powered by **SuperMemo-2 (SM-2)** exponential memory scheduling.
- **Focus Mode** — Dedicated `Focus` and `Relax` sessions with deep-study presets (`30 min`, `60 min`, `2 hrs`, `3 hrs`), custom timers (`5–240 min`), distraction guard, and direct linking to scheduled study tasks.
- **Subjects, Weekly Plan & Progress** — Active course tracking, curriculum progress monitoring, and adjustable daily study-time commitments.
- **Flexible Billing & Usage Analytics** — Real-time AI credit balance, usage breakdown, invoice history, Pro upgrades, and instant non-expiring credit top-ups via Razorpay.
- **Community Ratings & Private Feedback** — One-time verified student star ratings (aggregated into a 24-hour community rollup) alongside categorized private feedback (`General`, `AI Tutor`, `Focus & Planner`, `Bug Report`, `Feature Request`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router), React, TypeScript |
| **Styling** | Tailwind CSS (dark-native design system with semantic RGB opacity tokens) |
| **Database & ORM** | Supabase PostgreSQL with Prisma ORM |
| **Authentication** | Firebase Auth (via custom reverse proxy) + Firebase Admin SDK |
| **Payments & Billing** | Razorpay Standard Web Checkout (native `fetch` + Node `crypto` REST API) |
| **Hosting & Jobs** | Vercel Serverless Functions & Scheduled Cron Jobs |

---

## Architecture & Security Highlights

- **Zero-SDK Server-Authoritative Billing:** Integrates directly with the Razorpay REST API using native `fetch` and Node's `crypto` module—eliminating heavy third-party SDK bloat while enforcing server-side order amount validation and active-subscription conflict guards (`409`).
- **Fail-Closed Webhook Verification:** `/api/billing/webhook` validates raw request bodies against `RAZORPAY_WEBHOOK_SECRET` using constant-time HMAC-SHA256 verification, ensuring idempotent credit fulfillment, refund rollbacks, and dispute handling.
- **Automated Billing Reconciliation:** A daily Vercel Cron job reconciles pending or out-of-sync orders against Razorpay so missed webhooks never drop paid credits.
- **Hardened Auth & CSP:** Firebase Authentication runs through a first-party reverse proxy, paired with strict Content Security Policy headers scoped to verified origins and checkout assets.

---

## Pricing & Credit Model

| Tier / Pack | Credits | Price | Notes |
| :--- | :--- | :--- | :--- |
| **Free Starter** | 10 / month | ₹0 | Free forever monthly allowance |
| **Pro Plan** | Expanded monthly allowance | Subscription | Full access via `/pricing` |
| **Quick Top-Up (Small)** | +50 AI Credits | ₹100 | Non-expiring rollover credits |
| **Quick Top-Up (Medium)** | +100 AI Credits | ₹200 | Non-expiring rollover credits |
| **Quick Top-Up (Large)** | +200 AI Credits | ₹350 | Non-expiring rollover credits |
| **Quick Top-Up (Max)** | +500 AI Credits | ₹800 | Non-expiring rollover credits |

---

## Screenshots

> Add screenshots to `docs/screenshots/` and update the filenames below.

| Dashboard | AI Study Tutor |
| :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![AI Study Tutor](docs/screenshots/tutor.png) |

| Focus Mode | Billing & Credits |
| :---: | :---: |
| ![Focus Mode](docs/screenshots/focus.png) | ![Billing](docs/screenshots/billing.png) |

---

## Local Development

### Prerequisites

- Node.js `>= 20.x`
- npm / pnpm
- PostgreSQL database ([Supabase](https://supabase.com/))
- [Firebase](https://console.firebase.google.com/) project (Authentication enabled)
- [Razorpay](https://dashboard.razorpay.com/) account (Test Mode keys for local development)

### 1. Clone & Install

```bash
git clone [https://github.com/](https://github.com/)<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the project root:

```env
# Database (Supabase PostgreSQL)
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."

# Firebase Client & Admin Auth
NEXT_PUBLIC_FIREBASE_API_KEY="..."
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="..."
NEXT_PUBLIC_FIREBASE_PROJECT_ID="..."
FIREBASE_ADMIN_PROJECT_ID="..."
FIREBASE_ADMIN_CLIENT_EMAIL="..."
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# AI Provider
# Add your LLM provider API key(s) here (e.g., GEMINI_API_KEY / GROQ_API_KEY / OPENAI_API_KEY)

# Razorpay Billing (Use rzp_test_... locally)
PAYMENTS_ENABLED="true"
NEXT_PUBLIC_PAYMENTS_ENABLED="true"
RAZORPAY_KEY_ID="rzp_test_..."
RAZORPAY_KEY_SECRET="..."
RAZORPAY_WEBHOOK_SECRET="..."

# Cron Security
CRON_SECRET="..."
```

### 3. Push Database Schema & Run

```bash
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Production Deployment (Vercel)

1. Connect the repository to **Vercel** and add all Production environment variables (scope Live `RAZORPAY_*` secrets to **Production** only).
2. Configure your **Razorpay Live Webhook** pointing to:
   ```text
   [https://out-stand.vercel.app/api/billing/webhook](https://out-stand.vercel.app/api/billing/webhook)
   ```
   Enable the following 11 events:
   - `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`
   - `refund.created`, `refund.processed`, `refund.failed`
   - `payment.dispute.created`, `payment.dispute.won`, `payment.dispute.lost`, `payment.dispute.closed`
3. Verify the daily reconciliation cron route is active under **Vercel → Project Settings → Cron Jobs**.

---

## Author

Built and maintained by **Shantanu Shaw**.

- Live App: [out-stand.vercel.app](https://out-stand.vercel.app)
- GitHub: [@your-github-handle](https://github.com/your-github-handle)
- LinkedIn: [Shantanu Shaw](https://linkedin.com/in/your-linkedin-handle)

---

## License

This project is licensed under the [MIT License](LICENSE). <!-- Or change to: All rights reserved. Proprietary software. -->
