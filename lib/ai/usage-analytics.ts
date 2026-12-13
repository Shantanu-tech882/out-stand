import { prisma } from "@/lib/prisma";
import {
  getAIFeatureLabel,
  getModelDefinition,
  resolveCanonicalFeatureKey,
  resolveCanonicalModelId,
  type CanonicalAIFeatureKey,
  type CanonicalAIModelId,
} from "./model-registry";

export interface UsageSummaryRowInput {
  feature: string;
  modelId: string;
  creditsUsed: number;
  requestCount: number;
}

export interface FeatureUsageStat {
  feature: CanonicalAIFeatureKey;
  label: string;
  requestsCount: number;
  creditsUsed: number;
}

export interface ModelUsageStat {
  modelId: CanonicalAIModelId;
  displayName: string;
  requestsCount: number;
  creditsUsed: number;
}

export interface AggregatedUsageAnalytics {
  totalCreditsConsumed: number;
  totalRequests: number;
  featureStats: FeatureUsageStat[];
  modelStats: ModelUsageStat[];
}

const MODEL_TIER_ORDER: Record<CanonicalAIModelId, number> = {
  fast: 1,
  advance: 2,
  thinking: 3,
};

export function formatCreditCount(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? "credit" : "credits"}`;
}

export function formatRequestCount(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? "request" : "requests"}`;
}

export function formatCallCount(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? "call" : "calls"}`;
}

export function aggregateUsageSummaries(
  rows: UsageSummaryRowInput[]
): AggregatedUsageAnalytics {
  const featureMap = new Map<
    CanonicalAIFeatureKey,
    { creditsUsed: number; requestsCount: number }
  >();
  const modelMap = new Map<
    CanonicalAIModelId,
    { creditsUsed: number; requestsCount: number }
  >();

  let totalCreditsConsumed = 0;
  let totalRequests = 0;

  for (const row of rows) {
    const credits = Math.max(0, row.creditsUsed || 0);
    const requests = Math.max(0, row.requestCount || 0);
    const feature = resolveCanonicalFeatureKey(row.feature);
    const modelId = resolveCanonicalModelId(row.modelId);

    totalCreditsConsumed += credits;
    totalRequests += requests;

    const existingFeature = featureMap.get(feature) || {
      creditsUsed: 0,
      requestsCount: 0,
    };
    existingFeature.creditsUsed += credits;
    existingFeature.requestsCount += requests;
    featureMap.set(feature, existingFeature);

    const existingModel = modelMap.get(modelId) || {
      creditsUsed: 0,
      requestsCount: 0,
    };
    existingModel.creditsUsed += credits;
    existingModel.requestsCount += requests;
    modelMap.set(modelId, existingModel);
  }

  const featureStats: FeatureUsageStat[] = Array.from(featureMap.entries())
    .map(([feature, stats]) => ({
      feature,
      label: getAIFeatureLabel(feature),
      requestsCount: stats.requestsCount,
      creditsUsed: stats.creditsUsed,
    }))
    .sort((a, b) => {
      if (b.creditsUsed !== a.creditsUsed) return b.creditsUsed - a.creditsUsed;
      return b.requestsCount - a.requestsCount;
    });

  const modelStats: ModelUsageStat[] = Array.from(modelMap.entries())
    .map(([modelId, stats]) => ({
      modelId,
      displayName: getModelDefinition(modelId).displayName,
      requestsCount: stats.requestsCount,
      creditsUsed: stats.creditsUsed,
    }))
    .sort((a, b) => {
      if (b.creditsUsed !== a.creditsUsed) return b.creditsUsed - a.creditsUsed;
      return MODEL_TIER_ORDER[a.modelId] - MODEL_TIER_ORDER[b.modelId];
    });

  return {
    totalCreditsConsumed,
    totalRequests,
    featureStats,
    modelStats,
  };
}

export async function getUserUsageAnalytics(
  userId: string
): Promise<AggregatedUsageAnalytics> {
  const rows = await prisma.aIUsageSummary.findMany({
    where: { userId },
    select: {
      feature: true,
      modelId: true,
      creditsUsed: true,
      requestCount: true,
    },
  });

  return aggregateUsageSummaries(rows);
}
