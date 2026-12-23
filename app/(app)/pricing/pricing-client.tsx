"use client";

import { useState } from "react";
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
import { AppIcon } from "@/components/ui/app-icon";

interface PricingClientProps {
  subscription: UserEntitlementStatus | null;
  entitlements: typeof SUBSCRIPTION_ENTITLEMENTS;
  creditPacks: CreditPack[];
  paymentsEnabled?: boolean;
  userEmail?: string | null;
}

export function PricingClient({
  subscription,
  entitlements,
  creditPacks,
  paymentsEnabled: paymentsEnabledProp,
  userEmail,
}: PricingClientProps) {
  const paymentsEnabled = paymentsEnabledProp ?? isPaymentsEnabled();
  const router = useRouter();
  const { refreshSubscription, profile } = useUserData();
  const [currentSub, setCurrentSub] = useState<UserEntitlementStatus | null>(subscription);
  const [processingKey, setProcessingKey] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeTier = currentSub?.tier || "FREE";

  const isPaidActive = Boolean(
    currentSub &&
    currentSub.tier !== "FREE" &&
    currentSub.renewsAt &&
    new Date(currentSub.renewsAt).getTime() > Date.now()
  );

  const expirationDate = currentSub?.renewsAt
    ? new Date(currentSub.renewsAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const handleSubscribe = async (tier: SubscriptionTier) => {
    if (!paymentsEnabled || isPaidActive || tier === "FREE" || tier === activeTier) return;
    setProcessingKey(`tier-${tier}`);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      // 1. Create server-authoritative order
      const orderRes = await fetch("/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "SUBSCRIPTION", tier }),
      });

      const orderData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) {
        throw new BillingClientError(
          sanitizeBillingClientMessage(orderData.error, orderRes.status),
          orderRes.status
        );
      }

      // 2. Open Razorpay Checkout modal
      const checkoutResult = await openRazorpayCheckout({
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency,
        keyId: orderData.keyId,
        name: "OUT-STAND",
        description: `Subscribe to ${tier} Plan`,
        userEmail: userEmail || profile?.email || undefined,
        userName: profile?.name || undefined,
      });

      // 3. Server-side payment verification & fulfillment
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

      setCurrentSub(verifyData.subscription);
      await refreshSubscription();
      setSuccessMsg(`Successfully subscribed to ${tier} Plan! Your account has received ${entitlements[tier].monthlyCredits} credits.`);
      router.refresh();
    } catch (err: any) {
      if (err?.message !== "Payment cancelled by user.") {
        const status = err instanceof BillingClientError ? err.status : 500;
        setErrorMsg(sanitizeBillingClientMessage(err?.message, status));
      }
    } finally {
      setProcessingKey(null);
    }
  };

  const handleBuyCredits = async (pack: CreditPack) => {
    if (!paymentsEnabled) return;
    setProcessingKey(`pack-${pack.id}`);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      // 1. Create server-authoritative order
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

      // 2. Open Razorpay Checkout modal
      const checkoutResult = await openRazorpayCheckout({
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency,
        keyId: orderData.keyId,
        name: "OUT-STAND",
        description: `${pack.credits} Extra AI Credits Pack`,
        userEmail: userEmail || profile?.email || undefined,
        userName: profile?.name || undefined,
      });

      // 3. Server-side payment verification & fulfillment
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

      setCurrentSub(verifyData.subscription);
      await refreshSubscription();
      setSuccessMsg(`Successfully purchased ${pack.credits} extra AI credits! Extra credits will remain available across monthly resets.`);
      router.refresh();
    } catch (err: any) {
      if (err?.message !== "Payment cancelled by user.") {
        const status = err instanceof BillingClientError ? err.status : 500;
        setErrorMsg(sanitizeBillingClientMessage(err?.message, status) || SAFE_CHECKOUT_ERROR);
      }
    } finally {
      setProcessingKey(null);
    }
  };

  return (
    <div className="space-y-10 max-w-6xl mx-auto">
      <PageHeader
        title="Upgrade your Study with"
        description="Choose the ideal plan for your academic goals or top up AI credits anytime."
      />

      {!paymentsEnabled && <PaymentsUnavailableBanner />}

      {/* Notification Banners */}
      {successMsg && (
        <Card className="p-4 bg-success/10 border-success/30 text-success flex justify-between items-center">
          <div className="flex items-center gap-2">
            <AppIcon name="check_circle" />
            <span className="font-semibold text-body-sm">{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-xs underline hover:no-underline"
          >
            Dismiss
          </button>
        </Card>
      )}

      {errorMsg && (
        <Card className="p-4 bg-destructive/10 border-destructive/30 text-destructive flex justify-between items-center">
          <div className="flex items-center gap-2">
            <AppIcon name="error" />
            <span className="font-semibold text-body-sm">{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-xs underline hover:no-underline"
          >
            Dismiss
          </button>
        </Card>
      )}

      {/* Subscription Tiers Grid */}
      <div>
        <div className="text-center max-w-xl mx-auto mb-8">
          <h2 className="text-display font-bold text-foreground">Monthly Subscriptions</h2>
          <p className="text-body-sm text-muted-foreground mt-1">
            Predictable monthly credits with model tier access tailored to your coursework intensity.
          </p>
        </div>

        {/* Informational Policy Banners */}
        {isPaidActive && (
          <Card className="p-4 mb-6 bg-primary/10 border-primary/30 flex items-center gap-3">
            <AppIcon name="info" className="text-primary text-xl" />
            <div className="text-body-sm text-foreground">
              <span className="font-semibold">Active Plan: {activeTier}</span>
              <span suppressHydrationWarning className="text-muted-foreground ml-1.5">
                (Valid through {expirationDate}). Subscriptions cannot be renewed, stacked, upgraded, or downgraded until your current plan expires.
              </span>
            </div>
          </Card>
        )}

        {!isPaidActive && currentSub && currentSub.tier !== "FREE" && (
          <Card className="p-4 mb-6 bg-amber-500/10 border-amber-500/30 flex items-center gap-3">
            <AppIcon name="history" className="text-amber-500 text-xl" />
            <div className="text-body-sm text-foreground">
              <span className="font-semibold">Your previous {currentSub.tier} subscription has expired.</span>
              <span className="text-muted-foreground ml-1.5">
                You may now choose and subscribe to any plan below.
              </span>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-6 pt-3">
          {(["FREE", "PRO", "ULTRA"] as SubscriptionTier[]).map((tier) => {
            const plan = entitlements[tier];
            const isCurrent = activeTier === tier;
            const isFeatured = tier === "PRO";

            return (
              <Card
                key={tier}
                className={`p-6 flex flex-col justify-between relative transition-all duration-300 ${
                  isFeatured
                    ? "border-primary shadow-xl shadow-primary/10 bg-card"
                    : "border-border bg-card/70 hover:border-border/80"
                }`}
              >
                {isFeatured && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[10px] font-black uppercase px-3 py-1 rounded-full tracking-wider shadow">
                    Most Popular
                  </div>
                )}

                <div>
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-headline-sm font-bold text-foreground">{plan.name}</h3>
                    {isCurrent && (
                      <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded uppercase">
                        Current Plan
                      </span>
                    )}
                  </div>

                  <p className="text-body-sm text-muted-foreground mb-4 min-h-[40px]">
                    {plan.description}
                  </p>

                  <div className="flex items-baseline gap-1 mb-2">
                    <span className="text-[36px] font-bold text-foreground">
                      {plan.priceInr === 0 ? "₹0" : `₹${plan.priceInr}`}
                    </span>
                    <span className="text-label-sm text-muted-foreground">/ month</span>
                  </div>

                  {isCurrent && isPaidActive && expirationDate ? (
                    <p suppressHydrationWarning className="text-xs text-primary font-medium mb-4">
                      Expires on {expirationDate}
                    </p>
                  ) : (
                    <div className="mb-4" />
                  )}

                  {/* Feature Checklist */}
                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-body-sm text-foreground">
                        <AppIcon name="check" className="text-primary text-sm mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-border/50">
                  <Button
                    onClick={() => handleSubscribe(tier)}
                    disabled={
                      isCurrent ||
                      tier === "FREE" ||
                      !paymentsEnabled ||
                      isPaidActive ||
                      processingKey === `tier-${tier}`
                    }
                    variant={isCurrent ? "secondary" : isFeatured && paymentsEnabled && !isPaidActive ? "primary" : "secondary"}
                    className="w-full"
                  >
                    {isCurrent
                      ? "Current Plan"
                      : tier === "FREE"
                      ? "Default Plan"
                      : !paymentsEnabled
                      ? "Temporarily Unavailable"
                      : isPaidActive
                      ? "Plan Locked"
                      : processingKey === `tier-${tier}`
                      ? "Processing..."
                      : `Subscribe to ${tier}`}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Credit Store Section */}
      <div className="pt-6 border-t border-border">
        <div className="text-center max-w-xl mx-auto mb-8">
          <div className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-label-sm font-bold uppercase mb-2">
            <AppIcon name="bolt" className="text-base" />
            Instant Top-Up
          </div>
          <h2 className="text-display font-bold text-foreground">Extra AI Credit Packs</h2>
          <p className="text-body-sm text-muted-foreground mt-1">
            Need more capacity for exams? Top-up extra credits that never expire and roll over indefinitely.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {creditPacks.map((pack) => (
            <Card
              key={pack.id}
              className={`p-5 bg-card border flex flex-col justify-between ${
                pack.popular ? "border-primary/50 shadow-md shadow-primary/5" : "border-border"
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center gap-1.5 text-primary font-bold text-label-md">
                    <AppIcon name="bolt" className="text-lg" />
                    <span>{pack.credits} Credits</span>
                  </div>
                  {pack.popular && (
                    <span className="text-[9px] bg-primary text-primary-foreground font-black uppercase px-1.5 py-0.5 rounded">
                      Best Value
                    </span>
                  )}
                </div>

                <div className="text-[28px] font-bold text-foreground mb-1">
                  ₹{pack.priceInr}
                </div>
                <p className="text-[11px] text-muted-foreground mb-4">
                  {(pack.priceInr / pack.credits).toFixed(2)} ₹ / credit • Never expires
                </p>
              </div>

              <Button
                size="sm"
                variant={pack.popular && paymentsEnabled ? "primary" : "secondary"}
                onClick={() => handleBuyCredits(pack)}
                disabled={!paymentsEnabled || processingKey === `pack-${pack.id}`}
                className="w-full"
              >
                {!paymentsEnabled
                  ? "Temporarily Unavailable"
                  : processingKey === `pack-${pack.id}`
                  ? "Processing..."
                  : `Buy for ₹${pack.priceInr}`}
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
