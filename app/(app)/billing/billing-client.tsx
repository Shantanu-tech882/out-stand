"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type {
  SubscriptionTier,
  SUBSCRIPTION_ENTITLEMENTS,
  CreditPack,
} from "@smartstudy/shared";
import type { UserEntitlementStatus } from "@/components/providers/user-data-provider";

import { openRazorpayCheckout } from "@/lib/billing/razorpay-checkout";
import {
  BillingClientError,
  SAFE_CHECKOUT_ERROR,
  sanitizeBillingClientMessage,
} from "@/lib/billing/client-error";
import { isPaymentsEnabled } from "@/lib/billing/payments-config";
import { PaymentsUnavailableBanner } from "@/components/billing/payments-unavailable-banner";
import { useUserData } from "@/components/providers/user-data-provider";

interface BillingClientProps {
  subscription: UserEntitlementStatus;
  paymentHistory: any[];
  totalRequests: number;
  totalCreditsConsumed: number;
  entitlements: typeof SUBSCRIPTION_ENTITLEMENTS;
  creditPacks: CreditPack[];
  paymentsEnabled?: boolean;
}

export function BillingClient({
  subscription: initialSubscription,
  paymentHistory,
  totalRequests,
  totalCreditsConsumed,
  entitlements,
  creditPacks,
  paymentsEnabled: paymentsEnabledProp,
}: BillingClientProps) {
  const paymentsEnabled = paymentsEnabledProp ?? isPaymentsEnabled();
  const router = useRouter();
  const { refreshSubscription, profile } = useUserData();
  const [sub, setSub] = useState<UserEntitlementStatus>(initialSubscription);
  const [processingPackId, setProcessingPackId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const planInfo = entitlements[sub.tier];
  const totalAllowedCredits = sub.monthlyCredits + sub.extraCredits;
  const percentRemaining = totalAllowedCredits > 0
    ? Math.round((sub.creditsRemaining / totalAllowedCredits) * 100)
    : 0;

  const handleQuickBuy = async (pack: CreditPack) => {
    if (!paymentsEnabled) return;
    setProcessingPackId(pack.id);
    setMsg(null);

    try {
      const orderRes = await fetch("/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "CREDIT_PACK", creditPackId: pack.id }),
      });
      const orderData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) {
        throw new BillingClientError(
          sanitizeBillingClientMessage(orderData.error, orderRes.status),
          orderRes.status
        );
      }

      const checkoutResult = await openRazorpayCheckout({
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency,
        keyId: orderData.keyId,
        name: "OUT-STAND",
        description: `${pack.credits} Extra AI Credits Pack`,
        userName: profile?.name || undefined,
      });

      const verifyRes = await fetch("/api/billing/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: checkoutResult.orderId,
          paymentId: checkoutResult.paymentId,
          signature: checkoutResult.signature,
        }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok) {
        throw new BillingClientError(
          sanitizeBillingClientMessage(verifyData.error, verifyRes.status),
          verifyRes.status
        );
      }

      setSub(verifyData.subscription);
      await refreshSubscription();
      setMsg({ type: "success", text: `Added +${pack.credits} credits to your account!` });
      router.refresh();
    } catch (err: any) {
      if (err?.message !== "Payment cancelled by user.") {
        const status = err instanceof BillingClientError ? err.status : 500;
        setMsg({
          type: "error",
          text: sanitizeBillingClientMessage(err?.message, status) || SAFE_CHECKOUT_ERROR,
        });
      }
    } finally {
      setProcessingPackId(null);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <PageHeader
        title="Billing & Subscription"
        description="Monitor your active AI credits allowance, manage subscription plan, and view invoices."
      >
        {paymentsEnabled ? (
          <Link href="/pricing">
            <Button variant="primary" className="gap-2">
              <span className="material-symbols-outlined text-sm">upgrade</span>
              Change Plan
            </Button>
          </Link>
        ) : (
          <Button variant="secondary" disabled className="gap-2">
            <span className="material-symbols-outlined text-sm">upgrade</span>
            Temporarily Unavailable
          </Button>
        )}
      </PageHeader>

      {!paymentsEnabled && <PaymentsUnavailableBanner />}

      {/* Alert Banner */}
      {msg && (
        <Card
          className={`p-4 flex justify-between items-center ${
            msg.type === "success"
              ? "bg-success/10 border-success/30 text-success"
              : "bg-destructive/10 border-destructive/30 text-destructive"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold text-body-sm">
            <span className="material-symbols-outlined">
              {msg.type === "success" ? "check_circle" : "error"}
            </span>
            <span>{msg.text}</span>
          </div>
          <button onClick={() => setMsg(null)} className="text-xs underline">
            Dismiss
          </button>
        </Card>
      )}

      {/* Main Billing Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Plan Card */}
        <Card className="p-6 bg-card border-border flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-label-sm text-muted-foreground uppercase font-bold tracking-wider">
                Current Plan
              </span>
              <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded uppercase">
                Active
              </span>
            </div>

            <div className="text-headline-md font-bold text-foreground mb-1">
              {planInfo.name}
            </div>
            <div className="text-body-sm text-muted-foreground mb-4">
              {planInfo.priceInr === 0 ? "Free Forever" : `₹${planInfo.priceInr} / month`}
            </div>

            <div className="space-y-1.5 text-xs text-muted-foreground pt-3 border-t border-border">
              <div className="flex justify-between">
                <span>Billing Period:</span>
                <span className="text-foreground font-medium">Monthly</span>
              </div>
              <div className="flex justify-between">
                <span>Renews On:</span>
                <span suppressHydrationWarning className="text-foreground font-medium">
                  {new Date(sub.renewsAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-border">
            {paymentsEnabled ? (
              <Link href="/pricing" className="w-full block">
                <Button variant="secondary" size="sm" className="w-full">
                  {sub.tier === "FREE" ? "Upgrade to Pro" : "Change Subscription"}
                </Button>
              </Link>
            ) : (
              <Button variant="secondary" size="sm" disabled className="w-full">
                Temporarily Unavailable
              </Button>
            )}
          </div>
        </Card>

        {/* AI Credit Balance Meter */}
        <Card className="p-6 bg-card border-border flex flex-col justify-between md:col-span-2">
          <div>
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-label-md font-bold text-foreground">AI Credit Balance</h3>
                <p className="text-xs text-muted-foreground">
                  Credits consumed by AI Tutor, Quizzes, Flashcards & Summaries
                </p>
              </div>
              <div className="text-right">
                <span className="text-display font-bold text-primary">
                  {sub.creditsRemaining}
                </span>
                <span className="text-body-sm text-muted-foreground">
                  {" "}/ {totalAllowedCredits}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-surface-2 h-3 rounded-full overflow-hidden border border-border/50 mb-3">
              <div
                className={`h-full transition-all duration-500 rounded-full ${
                  percentRemaining < 15
                    ? "bg-destructive"
                    : percentRemaining < 40
                    ? "bg-warning"
                    : "bg-primary"
                }`}
                style={{ width: `${percentRemaining}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-border text-xs">
              <div>
                <span className="text-muted-foreground block">Monthly Allowance:</span>
                <span className="font-bold text-foreground">{sub.monthlyCredits} Credits</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Extra Rollover Credits:</span>
                <span className="font-bold text-foreground">+{sub.extraCredits} Credits</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Credits Used This Cycle:</span>
                <span className="font-bold text-foreground">{sub.creditsUsed} Credits</span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-border flex flex-wrap justify-between items-center gap-3">
            <Link href="/settings/ai-usage" className="text-primary text-xs font-bold hover:underline flex items-center gap-1">
              <span>View detailed usage breakdown</span>
              <span className="material-symbols-outlined text-xs">arrow_forward</span>
            </Link>
            {paymentsEnabled ? (
              <Link href="/pricing">
                <Button size="sm" variant="secondary" className="gap-1.5 text-xs">
                  <span className="material-symbols-outlined text-sm">bolt</span>
                  Top Up Credits
                </Button>
              </Link>
            ) : (
              <Button size="sm" variant="secondary" disabled className="gap-1.5 text-xs">
                <span className="material-symbols-outlined text-sm">bolt</span>
                Temporarily Unavailable
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Quick Top-Up Banner */}
      <Card className="p-6 bg-card border-border">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
          <div>
            <h3 className="text-label-lg font-bold text-foreground">Quick Credit Top-Up</h3>
            <p className="text-body-sm text-muted-foreground">
              Add non-expiring extra credits instantly to your account.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {creditPacks.map((pack) => (
            <div
              key={pack.id}
              className="p-3 bg-surface-1 border border-border rounded-xl flex flex-col justify-between gap-3"
            >
              <div>
                <div className="text-label-sm font-bold text-foreground">{pack.title}</div>
                <div className="text-xs text-muted-foreground font-semibold">₹{pack.priceInr}</div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={!paymentsEnabled || processingPackId === pack.id}
                onClick={() => handleQuickBuy(pack)}
                className="w-full text-xs font-semibold whitespace-nowrap"
              >
                {!paymentsEnabled
                  ? "Temporarily Unavailable"
                  : processingPackId === pack.id
                  ? "Processing..."
                  : `+${pack.credits} AI Credits — ₹${pack.priceInr}`}
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Invoices & Payment History */}
      <Card className="p-6 bg-card border-border">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-label-lg font-bold text-foreground">Payment History & Invoices</h3>
          <span className="text-xs text-muted-foreground">{paymentHistory.length} Transactions</span>
        </div>

        {paymentHistory.length === 0 ? (
          <div className="py-8 text-center text-body-sm text-muted-foreground">
            <span className="material-symbols-outlined text-3xl mb-1 text-muted-foreground/60">
              receipt_long
            </span>
            <p>No transactions recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-body-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-label-sm">
                  <th className="pb-3 pr-4 font-semibold whitespace-nowrap">Date</th>
                  <th className="pb-3 pr-4 font-semibold whitespace-nowrap">Description</th>
                  <th className="pb-3 pr-4 font-semibold whitespace-nowrap">Amount</th>
                  <th className="pb-3 pr-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="pb-3 font-semibold whitespace-nowrap">Order ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {paymentHistory.map((p) => (
                  <tr key={p.id} className="text-foreground">
                    <td suppressHydrationWarning className="py-3 pr-4 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 pr-4 font-medium whitespace-nowrap">
                      {p.type === "SUBSCRIPTION"
                        ? `${p.tier} Plan Subscription`
                        : `${p.creditsPurchased} AI Credits Pack`}
                    </td>
                    <td className="py-3 pr-4 font-bold whitespace-nowrap">₹{p.amount}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase whitespace-nowrap ${
                          p.status === "PAID"
                            ? "bg-success/10 text-success"
                            : p.status === "PENDING"
                            ? "bg-warning/10 text-warning"
                            : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 text-xs font-mono text-muted-foreground whitespace-nowrap">
                      {p.providerOrderId || p.id.slice(0, 8)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
