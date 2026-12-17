/**
 * lib/billing/payments-config.ts
 *
 * Shared feature flag controlling paid checkout flows (subscriptions & credit packs).
 * Fails closed when either NEXT_PUBLIC_PAYMENTS_ENABLED or PAYMENTS_ENABLED is "false",
 * while defaulting to true when unset so Free-tier and test suites continue working.
 */

export const PAYMENTS_UNAVAILABLE_MESSAGE =
  "Payments are temporarily unavailable. You can continue using all AI features included in the Free plan.";

export const PAYMENTS_UNAVAILABLE_CODE = "PAYMENTS_TEMPORARILY_UNAVAILABLE";

export function isPaymentsEnabled(): boolean {
  const publicFlag = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED?.trim().toLowerCase();
  const serverFlag = process.env.PAYMENTS_ENABLED?.trim().toLowerCase();

  if (publicFlag === "false" || serverFlag === "false") {
    return false;
  }

  return true;
}
