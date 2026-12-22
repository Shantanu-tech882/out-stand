"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { CheckCircle2, MessageSquare, ShieldCheck, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_MAX_LENGTH,
  FEEDBACK_MIN_LENGTH,
  type FeedbackCategoryKey,
  type PublicRatingSummary,
} from "@/lib/ratings/validation";
import { cn } from "@/lib/utils";

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

interface UserRatingState {
  rating: number;
  updatedAt: string;
}

interface RatingsPayload {
  userRating: UserRatingState | null;
  community: PublicRatingSummary;
}

function formatTimeAgo(iso: string, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - new Date(iso).getTime());
  const totalMinutes = Math.floor(diffMs / 60_000);
  if (totalMinutes < 1) return "just now";
  const hours = Math.floor(totalMinutes / 60);
  if (hours < 1) return `${totalMinutes}m ago`;
  return `${hours}h ago`;
}

function formatCountdown(iso: string, nowMs: number): string {
  const diffMs = Math.max(0, new Date(iso).getTime() - nowMs);
  const totalMinutes = Math.ceil(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m`;
}

function StarVisual({ rating, sizeClass = "w-4 h-4" }: { rating: number; sizeClass?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {STAR_VALUES.map((star) => {
        const fillPct = Math.max(0, Math.min(1, rating - (star - 1))) * 100;
        return (
          <span key={star} className={cn("relative inline-block", sizeClass)}>
            <Star className={cn(sizeClass, "text-border-hover")} />
            {fillPct > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fillPct}%` }}
              >
                <Star className={cn(sizeClass, "fill-amber-400 text-amber-400")} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

export function FeedbackRatingSection() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedAtMs, setLoadedAtMs] = useState<number>(0);

  // User rating state
  const [savedRating, setSavedRating] = useState<UserRatingState | null>(null);
  const [selectedStar, setSelectedStar] = useState<number>(0);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [savingRating, setSavingRating] = useState(false);
  const [justSubmittedRating, setJustSubmittedRating] = useState(false);
  const [ratingNotice, setRatingNotice] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);

  // Community rollup state
  const [community, setCommunity] = useState<PublicRatingSummary | null>(null);

  // Private feedback state
  const [category, setCategory] = useState<FeedbackCategoryKey>("GENERAL");
  const [message, setMessage] = useState("");
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadRatings() {
      try {
        const res = await fetch("/api/ratings", { cache: "no-store" });
        const data = (await res.json().catch(() => null)) as
          | (RatingsPayload & { error?: string })
          | null;

        if (cancelled) return;
        if (!res.ok || !data?.community) {
          setLoadError(data?.error || "Unable to load rating status right now.");
          setLoading(false);
          return;
        }

        setSavedRating(data.userRating);
        setSelectedStar(data.userRating?.rating ?? 0);
        setCommunity(data.community);
        setLoadedAtMs(Date.now());
        setLoading(false);
      } catch {
        if (!cancelled) {
          setLoadError("Unable to load rating status right now.");
          setLoading(false);
        }
      }
    }

    void loadRatings();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStarKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentStar: number) => {
    let nextStar: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      nextStar = Math.min(5, currentStar + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      nextStar = Math.max(1, currentStar - 1);
    } else if (event.key === "Home") {
      nextStar = 1;
    } else if (event.key === "End") {
      nextStar = 5;
    }
    if (nextStar === null) return;
    event.preventDefault();
    setSelectedStar(nextStar);
    setRatingNotice(null);
    setRatingError(null);
    const radios =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    radios?.[nextStar - 1]?.focus();
  };

  const handleSaveRating = async () => {
    if (selectedStar < 1 || selectedStar > 5) {
      setRatingError("Please select between 1 and 5 stars before saving.");
      return;
    }

    setSavingRating(true);
    setRatingNotice(null);
    setRatingError(null);

    try {
      const res = await fetch("/api/ratings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: selectedStar }),
      });
      const data = (await res.json().catch(() => null)) as
        | { userRating?: UserRatingState; message?: string; error?: string }
        | null;

      if (!res.ok || !data?.userRating) {
        setRatingError(data?.error || "Unable to submit your rating right now.");
        if (res.status === 409) {
          // Sync existing rating from server so one-time UI hides cleanly
          const refreshRes = await fetch("/api/ratings", { cache: "no-store" }).catch(() => null);
          const refreshed = refreshRes?.ok
            ? ((await refreshRes.json().catch(() => null)) as RatingsPayload | null)
            : null;
          if (refreshed?.userRating) {
            setSavedRating(refreshed.userRating);
            setSelectedStar(refreshed.userRating.rating);
            setRatingError(null);
          }
        }
        return;
      }

      setSavedRating(data.userRating);
      setSelectedStar(data.userRating.rating);
      setJustSubmittedRating(true);
      setRatingNotice(
        data.message || "Thanks for rating! Included in the next 24-hour community update."
      );
    } catch {
      setRatingError("Network error while saving your rating. Please try again.");
    } finally {
      setSavingRating(false);
    }
  };

  const handleSendFeedback = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedbackSuccess(null);
    setFeedbackError(null);

    const trimmed = message.trim();
    if (trimmed.length < FEEDBACK_MIN_LENGTH) {
      setFeedbackError(
        `Please share at least ${FEEDBACK_MIN_LENGTH} characters so we can act on your feedback.`
      );
      return;
    }

    setSendingFeedback(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: trimmed,
          pagePath: "/settings",
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;

      if (!res.ok || !data?.ok) {
        setFeedbackError(data?.error || "Unable to send feedback right now.");
        return;
      }

      setMessage("");
      setFeedbackSuccess("Thank you — your feedback was sent.");
    } catch {
      setFeedbackError("Network error while sending feedback. Please try again.");
    } finally {
      setSendingFeedback(false);
    }
  };

  const activePreviewStar = hoveredStar > 0 ? hoveredStar : selectedStar;
  const trimmedLength = message.trim().length;
  const categoryQuote =
    category === "BUG_REPORT"
      ? "We'll try to fix this within 2–5 days."
      : category === "FEATURE_REQUEST"
        ? "Your order, our task."
        : null;

  return (
    <Card className="p-5 sm:p-6 border-border bg-card space-y-6">
      <div>
        <h3 className="text-label-md font-bold text-foreground mb-1">
          Feedback &amp; Rating
        </h3>
        <p className="text-body-sm text-muted-foreground">
          Send your valuable feedback and we will try to improve.
        </p>
      </div>

      {/* 1. One-Time 1–5 Star Rating Picker (strictly hidden once submitted) */}
      {!loading && !savedRating && (
        <div className="space-y-3 pb-6 border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-body-sm font-semibold text-foreground">
              Rate OUT-STAND
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="radiogroup"
              aria-label="Rate OUT-STAND from 1 to 5 stars"
              onMouseLeave={() => setHoveredStar(0)}
              className="inline-flex items-center gap-0.5 sm:gap-1"
            >
              {STAR_VALUES.map((star) => {
                const checked = selectedStar === star;
                const filled = star <= activePreviewStar;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    aria-label={`${star} star${star === 1 ? "" : "s"}`}
                    tabIndex={checked || (selectedStar === 0 && star === 1) ? 0 : -1}
                    onMouseEnter={() => setHoveredStar(star)}
                    onFocus={() => setHoveredStar(star)}
                    onBlur={() => setHoveredStar(0)}
                    onClick={() => {
                      setSelectedStar(star);
                      setRatingNotice(null);
                      setRatingError(null);
                    }}
                    onKeyDown={(e) => handleStarKeyDown(e, star)}
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg border border-transparent hover:bg-accent/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Star
                      className={cn(
                        "w-6 h-6 transition-colors",
                        filled
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground/60"
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={savingRating || selectedStar < 1}
              onClick={handleSaveRating}
              className="min-h-[40px]"
            >
              {savingRating ? "Submitting..." : "Submit Rating"}
            </Button>
          </div>

          {ratingError && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {ratingError}
            </p>
          )}
        </div>
      )}

      {/* 2. Daily Community Rating Card */}
      <div className="rounded-xl border border-border bg-surface-0/70 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-body-sm font-semibold text-foreground">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
            <span>Daily Community Rating</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {savedRating && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-[11px] font-semibold text-foreground tabular-nums">
                Your rating: {savedRating.rating} / 5 ★
              </span>
            )}
            <span className="text-[11px] text-muted-foreground">
              Refreshes every 24h
            </span>
          </div>
        </div>

        {justSubmittedRating && ratingNotice && (
          <p className="inline-flex items-center gap-1.5 text-xs text-success">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{ratingNotice}</span>
          </p>
        )}

        {loading ? (
          <div className="h-12 rounded-lg bg-surface-2/60 animate-pulse" />
        ) : loadError ? (
          <p className="text-xs text-muted-foreground">{loadError}</p>
        ) : community && community.meetsThreshold && community.averageRating !== null && community.distribution ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {community.averageRating.toFixed(1)}
                </span>
                <div className="space-y-1">
                  <StarVisual rating={community.averageRating} sizeClass="w-4 h-4" />
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {community.averageRating.toFixed(1)} / 5 from{" "}
                    {community.totalRatings} verified student
                    {community.totalRatings === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Updated {formatTimeAgo(community.computedAt, loadedAtMs)} · Next update in{" "}
                {formatCountdown(community.nextRefreshAt, loadedAtMs)}
              </span>
            </div>

            <div className="space-y-1.5">
              {([5, 4, 3, 2, 1] as const).map((star) => {
                const count = community.distribution?.[star] ?? 0;
                const pct =
                  community.totalRatings > 0
                    ? Math.round((count / community.totalRatings) * 100)
                    : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-7 font-medium text-muted-foreground tabular-nums shrink-0">
                      {star} ★
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400/90 transition-[width] duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-muted-foreground tabular-nums shrink-0">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : community ? (
          <p className="text-xs sm:text-body-sm text-muted-foreground leading-relaxed tabular-nums">
            Daily community ratings go live once {community.minThreshold} verified
            students have rated OUT-STAND ({community.totalRatings} /{" "}
            {community.minThreshold} so far). Next 24h rollup in{" "}
            {formatCountdown(community.nextRefreshAt, loadedAtMs)}.
          </p>
        ) : null}
      </div>

      {/* 3. Feedback Form (kept strictly private in database) */}
      <form onSubmit={handleSendFeedback} className="space-y-4 pt-2 border-t border-border/70">
        <div className="inline-flex items-center gap-2 text-body-sm font-semibold text-foreground">
          <MessageSquare className="w-4 h-4 text-primary shrink-0" />
          <span>Send Feedback</span>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Feedback category">
          {FEEDBACK_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat)}
                className={cn(
                  "min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-surface-0 border-border text-muted-foreground hover:text-foreground hover:border-border-hover"
                )}
              >
                {FEEDBACK_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>

        {categoryQuote && (
          <p className="rounded-lg border border-border/70 bg-surface-0/60 px-3 py-2 text-xs italic text-muted-foreground">
            &ldquo;{categoryQuote}&rdquo;
          </p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="feedback-message" className="sr-only">
            Feedback message
          </label>
          <textarea
            id="feedback-message"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (feedbackSuccess) setFeedbackSuccess(null);
              if (feedbackError) setFeedbackError(null);
            }}
            maxLength={FEEDBACK_MAX_LENGTH}
            placeholder="Share a bug, study workflow idea, or suggestion (10–1,500 characters)..."
            className="w-full min-h-[112px] rounded-xl border border-border bg-input px-3.5 py-2.5 text-body-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
            <span>
              Minimum {FEEDBACK_MIN_LENGTH} characters
            </span>
            <span
              className={cn(
                trimmedLength >= FEEDBACK_MIN_LENGTH && trimmedLength <= FEEDBACK_MAX_LENGTH
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {trimmedLength} / {FEEDBACK_MAX_LENGTH}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={sendingFeedback || trimmedLength < FEEDBACK_MIN_LENGTH}
            className="min-h-[40px]"
          >
            {sendingFeedback ? "Sending..." : "Send Feedback"}
          </Button>
          {feedbackSuccess && (
            <span className="inline-flex items-center gap-1.5 text-xs text-success">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {feedbackSuccess}
            </span>
          )}
        </div>

        {feedbackError && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {feedbackError}
          </p>
        )}
      </form>
    </Card>
  );
}
