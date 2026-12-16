/**
 * lib/billing/client-error.ts
 *
 * Client-side error sanitizer ensuring 5xx errors and internal/backend strings
 * from billing/checkout flows always display a clean product message.
 */

import { PAYMENTS_UNAVAILABLE_MESSAGE } from "./payments-config";

export const SAFE_CHECKOUT_ERROR =
  "Unable to start checkout right now. Please try again in a moment.";

const INTERNAL_BILLING_TERM_REGEX =
  /(?:prisma|postgres|postgresql|supabase|upstash|redis|firebase|rate\s*limit|razorpay|webhook|configured|placeholder|\.env|env\s+var|http\s*5\d\d|http\s*40[13]|timeout|econn|network|fetch|internal\s+error|database|sql)/i;

export class BillingClientError extends Error {
  readonly status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "BillingClientError";
    this.status = status;
  }
}

export function sanitizeBillingClientMessage(
  rawMessage: unknown,
  status = 500
): string {
  const text = typeof rawMessage === "string" ? rawMessage.trim() : "";
  if (text === PAYMENTS_UNAVAILABLE_MESSAGE) {
    return PAYMENTS_UNAVAILABLE_MESSAGE;
  }
  if (status >= 500) {
    return SAFE_CHECKOUT_ERROR;
  }
  if (!text || INTERNAL_BILLING_TERM_REGEX.test(text)) {
    return SAFE_CHECKOUT_ERROR;
  }
  return text;
}
