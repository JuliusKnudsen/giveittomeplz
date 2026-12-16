import "server-only";
import { getRepository } from "../../repository";
import { billingConfigured, fetchMonthlyCosts, type MonthlyCosts } from "./costs";
import { buildFunding, demoCosts, monthWindow, type FundingStatus } from "./status";

const COST_CACHE_MS = 60 * 60_000;
const FAILURE_CACHE_MS = 5 * 60_000;

let costCache: { at: number; value: MonthlyCosts | null } | null = null;

/** Billing data changes slowly and each query costs a little, so it is cached for an hour. */
async function cachedCosts(now: Date): Promise<MonthlyCosts | null> {
  const age = costCache ? Date.now() - costCache.at : Infinity;
  if (costCache && age < (costCache.value ? COST_CACHE_MS : FAILURE_CACHE_MS)) return costCache.value;
  try {
    const value = await fetchMonthlyCosts(monthWindow(now)[0]);
    costCache = { at: Date.now(), value };
  } catch {
    costCache = { at: Date.now(), value: null };
  }
  return costCache.value;
}

export function resetFundingCache() {
  costCache = null;
}

export async function getFunding(now = new Date()): Promise<FundingStatus> {
  const tips = await getRepository().getTips();

  if (process.env.FUNDING_DEMO === "1" && process.env.NODE_ENV !== "production") {
    return buildFunding(demoCosts(now), tips, now, "demo");
  }
  if (!billingConfigured()) return buildFunding(null, tips, now, "unavailable");

  const costs = await cachedCosts(now);
  return buildFunding(costs, tips, now, costs ? "billing" : "unavailable");
}
