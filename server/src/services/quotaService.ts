import { randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import {
  AI_LIMITS,
  type AiEntitlementsResponse,
  type PlanTier,
} from "../../../shared/contracts/ai.js";
import { ApiError } from "../middleware/errors.js";

export interface PlanQuotaLimits {
  monthlyRequestLimit: number;
  dailyGroundingLimit: number;
  rpmLimit: number;
}

export const PLAN_QUOTA_LIMITS: Record<PlanTier, PlanQuotaLimits> = {
  free: {
    monthlyRequestLimit: 60,
    dailyGroundingLimit: 10,
    rpmLimit: 10,
  },
  pro: {
    monthlyRequestLimit: 1500,
    dailyGroundingLimit: 100,
    rpmLimit: 30,
  },
  founder: {
    monthlyRequestLimit: 10_000,
    dailyGroundingLimit: 500,
    rpmLimit: 60,
  },
};

export interface UsageDocState {
  monthlyRequestsUsed: number;
  dailyGroundingDate: string;
  dailyGroundingUsed: number;
  rpmWindowMinute: number;
  rpmCount: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostMicros: number;
  updatedAtIso: string;
}

export interface QuotaReservation {
  reservationId: string;
  uid: string;
  planTier: PlanTier;
  periodKey: string;
  dayKey: string;
  useGrounding: boolean;
  costUnits: number;
}

export interface QuotaCommitUsage {
  inputTokens: number;
  outputTokens: number;
  estimatedCostMicros?: number;
  now?: Date;
}

export interface QuotaService {
  getEntitlements(uid: string, now?: Date): Promise<AiEntitlementsResponse>;
  reserveQuota(
    uid: string,
    opts?: { useGrounding?: boolean; costUnits?: number; now?: Date },
  ): Promise<QuotaReservation>;
  commitQuota(reservation: QuotaReservation, usage: QuotaCommitUsage): Promise<void>;
  refundQuota(reservation: QuotaReservation, now?: Date): Promise<void>;
}

const MAX_SETTLED_CACHE = 2000;

class BoundedReservationCache {
  private readonly items = new Map<string, number>();

  has(id: string): boolean {
    return this.items.has(id);
  }

  add(id: string): void {
    if (this.items.size >= MAX_SETTLED_CACHE) {
      const oldestKey = this.items.keys().next().value;
      if (oldestKey !== undefined) {
        this.items.delete(oldestKey);
      }
    }
    this.items.set(id, Date.now());
  }
}

function getPeriodAndDayKeys(now: Date): {
  periodKey: string;
  dayKey: string;
  minuteWindow: number;
  retryAfterSec: number;
  resetAtIso: string;
} {
  const year = now.getUTCFullYear();
  const monthIdx = now.getUTCMonth();
  const month = String(monthIdx + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  const periodKey = `${year}-${month}`;
  const dayKey = `${periodKey}-${day}`;
  const minuteWindow = Math.floor(now.getTime() / 60_000);
  const secondsIntoMinute = now.getUTCSeconds();
  const retryAfterSec = Math.max(1, 60 - secondsIntoMinute);
  const resetAtIso = new Date(Date.UTC(year, monthIdx + 1, 1, 0, 0, 0)).toISOString();
  return { periodKey, dayKey, minuteWindow, retryAfterSec, resetAtIso };
}

function createEmptyUsageState(dayKey: string, minuteWindow: number, now: Date): UsageDocState {
  return {
    monthlyRequestsUsed: 0,
    dailyGroundingDate: dayKey,
    dailyGroundingUsed: 0,
    rpmWindowMinute: minuteWindow,
    rpmCount: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostMicros: 0,
    updatedAtIso: now.toISOString(),
  };
}

function normalizeUsageStateForDay(
  raw: Partial<UsageDocState> | undefined,
  dayKey: string,
  minuteWindow: number,
  now: Date,
): UsageDocState {
  const base = createEmptyUsageState(dayKey, minuteWindow, now);
  if (!raw) return base;
  const sameDay = raw.dailyGroundingDate === dayKey;
  const sameMinute = raw.rpmWindowMinute === minuteWindow;
  return {
    monthlyRequestsUsed: typeof raw.monthlyRequestsUsed === "number" ? raw.monthlyRequestsUsed : 0,
    dailyGroundingDate: dayKey,
    dailyGroundingUsed:
      sameDay && typeof raw.dailyGroundingUsed === "number" ? raw.dailyGroundingUsed : 0,
    rpmWindowMinute: minuteWindow,
    rpmCount: sameMinute && typeof raw.rpmCount === "number" ? raw.rpmCount : 0,
    inputTokens: typeof raw.inputTokens === "number" ? raw.inputTokens : 0,
    outputTokens: typeof raw.outputTokens === "number" ? raw.outputTokens : 0,
    estimatedCostMicros: typeof raw.estimatedCostMicros === "number" ? raw.estimatedCostMicros : 0,
    updatedAtIso: now.toISOString(),
  };
}

/**
 * Preserva o `dailyGroundingDate` / `dailyGroundingUsed` do documento atual durante commit/refund,
 * evitando regressão ou perda de contagem na virada da meia-noite UTC.
 */
function readUsageStatePreservingDay(
  raw: Partial<UsageDocState> | undefined,
  fallbackDayKey: string,
  minuteWindow: number,
  now: Date,
): UsageDocState {
  const base = createEmptyUsageState(fallbackDayKey, minuteWindow, now);
  if (!raw) return base;
  const sameMinute = raw.rpmWindowMinute === minuteWindow;
  return {
    monthlyRequestsUsed: typeof raw.monthlyRequestsUsed === "number" ? raw.monthlyRequestsUsed : 0,
    dailyGroundingDate:
      typeof raw.dailyGroundingDate === "string" && raw.dailyGroundingDate.length > 0
        ? raw.dailyGroundingDate
        : fallbackDayKey,
    dailyGroundingUsed: typeof raw.dailyGroundingUsed === "number" ? raw.dailyGroundingUsed : 0,
    rpmWindowMinute: minuteWindow,
    rpmCount: sameMinute && typeof raw.rpmCount === "number" ? raw.rpmCount : 0,
    inputTokens: typeof raw.inputTokens === "number" ? raw.inputTokens : 0,
    outputTokens: typeof raw.outputTokens === "number" ? raw.outputTokens : 0,
    estimatedCostMicros: typeof raw.estimatedCostMicros === "number" ? raw.estimatedCostMicros : 0,
    updatedAtIso: now.toISOString(),
  };
}

function resolvePlanTier(
  uid: string,
  founderUids: ReadonlySet<string>,
  entitlementDoc?: { planTier?: unknown },
): PlanTier {
  if (founderUids.has(uid)) {
    return "founder";
  }
  const tier = entitlementDoc?.planTier;
  if (tier === "founder" || tier === "pro" || tier === "free") {
    return tier;
  }
  return "free";
}

function normalizeCostUnits(raw?: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.trunc(raw));
}

function computeReservedState(
  current: UsageDocState,
  limits: PlanQuotaLimits,
  opts: { useGrounding: boolean; costUnits?: number; retryAfterSec: number; now: Date },
): UsageDocState {
  const costUnits = normalizeCostUnits(opts.costUnits);

  if (current.rpmCount + 1 > limits.rpmLimit) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Muitas solicitações em sequência. Aguarde alguns segundos antes de tentar novamente.",
      opts.retryAfterSec,
    );
  }
  if (current.monthlyRequestsUsed + costUnits > limits.monthlyRequestLimit) {
    throw new ApiError(
      429,
      "QUOTA_EXCEEDED",
      "Limite mensal de interações de IA atingido para o plano atual.",
    );
  }
  if (opts.useGrounding && current.dailyGroundingUsed + 1 > limits.dailyGroundingLimit) {
    throw new ApiError(
      429,
      "QUOTA_EXCEEDED",
      "Limite diário de buscas com fundamentação externa atingido.",
    );
  }

  return {
    ...current,
    monthlyRequestsUsed: current.monthlyRequestsUsed + costUnits,
    dailyGroundingUsed: current.dailyGroundingUsed + (opts.useGrounding ? 1 : 0),
    rpmCount: current.rpmCount + 1,
    updatedAtIso: opts.now.toISOString(),
  };
}

function computeCommittedState(
  current: UsageDocState,
  usage: QuotaCommitUsage,
  now: Date,
): UsageDocState {
  return {
    ...current,
    inputTokens: current.inputTokens + Math.max(0, Math.trunc(usage.inputTokens)),
    outputTokens: current.outputTokens + Math.max(0, Math.trunc(usage.outputTokens)),
    estimatedCostMicros:
      current.estimatedCostMicros + Math.max(0, Math.trunc(usage.estimatedCostMicros ?? 0)),
    updatedAtIso: now.toISOString(),
  };
}

function computeRefundedState(
  current: UsageDocState,
  reservation: QuotaReservation,
  now: Date,
): UsageDocState {
  const costUnits = normalizeCostUnits(reservation.costUnits);
  const shouldRefundGrounding =
    reservation.useGrounding && current.dailyGroundingDate === reservation.dayKey;

  return {
    ...current,
    monthlyRequestsUsed: Math.max(0, current.monthlyRequestsUsed - costUnits),
    dailyGroundingUsed: shouldRefundGrounding
      ? Math.max(0, current.dailyGroundingUsed - 1)
      : current.dailyGroundingUsed,
    updatedAtIso: now.toISOString(),
  };
}

function buildEntitlementsResponse(
  planTier: PlanTier,
  usage: UsageDocState,
  resetAtIso: string,
): AiEntitlementsResponse {
  const limits = PLAN_QUOTA_LIMITS[planTier];
  return {
    planTier,
    monthlyRequestLimit: limits.monthlyRequestLimit,
    monthlyRequestsUsed: usage.monthlyRequestsUsed,
    dailyGroundingLimit: limits.dailyGroundingLimit,
    dailyGroundingUsed: usage.dailyGroundingUsed,
    maxUploadBytes: AI_LIMITS.MAX_UPLOAD_BYTES,
    maxAudioSeconds: AI_LIMITS.MAX_AUDIO_SECONDS,
    resetAtIso,
  };
}

/**
 * Implementação transacional em Cloud Firestore (`users/{uid}/entitlements/current` e `users/{uid}/ai_usage/{YYYY-MM}`).
 */
export class FirestoreQuotaService implements QuotaService {
  private readonly settledReservations = new BoundedReservationCache();

  constructor(
    private readonly firestore: Firestore,
    private readonly founderUids: ReadonlySet<string> = new Set(),
  ) {}

  async getEntitlements(uid: string, now: Date = new Date()): Promise<AiEntitlementsResponse> {
    const { periodKey, dayKey, minuteWindow, resetAtIso } = getPeriodAndDayKeys(now);
    const entitlementRef = this.firestore.doc(`users/${uid}/entitlements/current`);
    const usageRef = this.firestore.doc(`users/${uid}/ai_usage/${periodKey}`);

    const [entSnap, usageSnap] = await Promise.all([entitlementRef.get(), usageRef.get()]);
    const planTier = resolvePlanTier(
      uid,
      this.founderUids,
      entSnap.exists ? (entSnap.data() as { planTier?: unknown }) : undefined,
    );
    const usage = normalizeUsageStateForDay(
      usageSnap.exists ? (usageSnap.data() as Partial<UsageDocState>) : undefined,
      dayKey,
      minuteWindow,
      now,
    );

    return buildEntitlementsResponse(planTier, usage, resetAtIso);
  }

  async reserveQuota(
    uid: string,
    opts: { useGrounding?: boolean; costUnits?: number; now?: Date } = {},
  ): Promise<QuotaReservation> {
    const now = opts.now ?? new Date();
    const useGrounding = Boolean(opts.useGrounding);
    const costUnits = normalizeCostUnits(opts.costUnits);
    const { periodKey, dayKey, minuteWindow, retryAfterSec } = getPeriodAndDayKeys(now);
    const entitlementRef = this.firestore.doc(`users/${uid}/entitlements/current`);
    const usageRef = this.firestore.doc(`users/${uid}/ai_usage/${periodKey}`);

    const planTier = await this.firestore.runTransaction(async (tx) => {
      const [entSnap, usageSnap] = await Promise.all([tx.get(entitlementRef), tx.get(usageRef)]);
      const tier = resolvePlanTier(
        uid,
        this.founderUids,
        entSnap.exists ? (entSnap.data() as { planTier?: unknown }) : undefined,
      );
      const current = normalizeUsageStateForDay(
        usageSnap.exists ? (usageSnap.data() as Partial<UsageDocState>) : undefined,
        dayKey,
        minuteWindow,
        now,
      );
      const next = computeReservedState(current, PLAN_QUOTA_LIMITS[tier], {
        useGrounding,
        costUnits,
        retryAfterSec,
        now,
      });
      tx.set(usageRef, next);
      return tier;
    });

    return {
      reservationId: randomUUID(),
      uid,
      planTier,
      periodKey,
      dayKey,
      useGrounding,
      costUnits,
    };
  }

  private readonly inFlightSettlements = new Map<string, Promise<void>>();

  async commitQuota(reservation: QuotaReservation, usage: QuotaCommitUsage): Promise<void> {
    if (this.settledReservations.has(reservation.reservationId)) return;
    const existing = this.inFlightSettlements.get(reservation.reservationId);
    if (existing) {
      await existing;
      return;
    }

    const work = (async () => {
      const now = usage.now ?? new Date();
      const { dayKey, minuteWindow } = getPeriodAndDayKeys(now);
      const usageRef = this.firestore.doc(
        `users/${reservation.uid}/ai_usage/${reservation.periodKey}`,
      );

      await this.firestore.runTransaction(async (tx) => {
        const snap = await tx.get(usageRef);
        const current = readUsageStatePreservingDay(
          snap.exists ? (snap.data() as Partial<UsageDocState>) : undefined,
          dayKey,
          minuteWindow,
          now,
        );
        tx.set(usageRef, computeCommittedState(current, usage, now));
      });

      this.settledReservations.add(reservation.reservationId);
    })();

    this.inFlightSettlements.set(reservation.reservationId, work);
    try {
      await work;
    } finally {
      this.inFlightSettlements.delete(reservation.reservationId);
    }
  }

  async refundQuota(reservation: QuotaReservation, now: Date = new Date()): Promise<void> {
    if (this.settledReservations.has(reservation.reservationId)) return;
    const existing = this.inFlightSettlements.get(reservation.reservationId);
    if (existing) {
      await existing;
      return;
    }

    const work = (async () => {
      const { dayKey, minuteWindow } = getPeriodAndDayKeys(now);
      const usageRef = this.firestore.doc(
        `users/${reservation.uid}/ai_usage/${reservation.periodKey}`,
      );

      await this.firestore.runTransaction(async (tx) => {
        const snap = await tx.get(usageRef);
        const current = readUsageStatePreservingDay(
          snap.exists ? (snap.data() as Partial<UsageDocState>) : undefined,
          dayKey,
          minuteWindow,
          now,
        );
        tx.set(usageRef, computeRefundedState(current, reservation, now));
      });

      this.settledReservations.add(reservation.reservationId);
    })();

    this.inFlightSettlements.set(reservation.reservationId, work);
    try {
      await work;
    } finally {
      this.inFlightSettlements.delete(reservation.reservationId);
    }
  }
}

/**
 * Implementação em memória com serialização atômica por UID para testes determinísticos.
 */
export class InMemoryQuotaService implements QuotaService {
  private readonly tiers = new Map<string, PlanTier>();
  private readonly usageDocs = new Map<string, UsageDocState>();
  private readonly settledReservations = new BoundedReservationCache();
  private readonly uidLocks = new Map<string, Promise<unknown>>();

  constructor(private readonly founderUids: ReadonlySet<string> = new Set()) {}

  public setUserPlanTier(uid: string, tier: PlanTier): void {
    this.tiers.set(uid, tier);
  }

  private runSerialized<T>(uid: string, fn: () => T): Promise<T> {
    const prev = this.uidLocks.get(uid) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.uidLocks.set(uid, next);
    return next;
  }

  async getEntitlements(uid: string, now: Date = new Date()): Promise<AiEntitlementsResponse> {
    return this.runSerialized(uid, () => {
      const { periodKey, dayKey, minuteWindow, resetAtIso } = getPeriodAndDayKeys(now);
      const tier = resolvePlanTier(uid, this.founderUids, { planTier: this.tiers.get(uid) });
      const usage = normalizeUsageStateForDay(
        this.usageDocs.get(`${uid}:${periodKey}`),
        dayKey,
        minuteWindow,
        now,
      );
      return buildEntitlementsResponse(tier, usage, resetAtIso);
    });
  }

  async reserveQuota(
    uid: string,
    opts: { useGrounding?: boolean; costUnits?: number; now?: Date } = {},
  ): Promise<QuotaReservation> {
    const now = opts.now ?? new Date();
    const useGrounding = Boolean(opts.useGrounding);
    const costUnits = normalizeCostUnits(opts.costUnits);
    return this.runSerialized(uid, () => {
      const { periodKey, dayKey, minuteWindow, retryAfterSec } = getPeriodAndDayKeys(now);
      const key = `${uid}:${periodKey}`;
      const tier = resolvePlanTier(uid, this.founderUids, { planTier: this.tiers.get(uid) });
      const current = normalizeUsageStateForDay(this.usageDocs.get(key), dayKey, minuteWindow, now);
      const next = computeReservedState(current, PLAN_QUOTA_LIMITS[tier], {
        useGrounding,
        costUnits,
        retryAfterSec,
        now,
      });
      this.usageDocs.set(key, next);
      return {
        reservationId: randomUUID(),
        uid,
        planTier: tier,
        periodKey,
        dayKey,
        useGrounding,
        costUnits,
      };
    });
  }

  async commitQuota(reservation: QuotaReservation, usage: QuotaCommitUsage): Promise<void> {
    return this.runSerialized(reservation.uid, () => {
      if (this.settledReservations.has(reservation.reservationId)) return;

      const now = usage.now ?? new Date();
      const { dayKey, minuteWindow } = getPeriodAndDayKeys(now);
      const key = `${reservation.uid}:${reservation.periodKey}`;
      const current = readUsageStatePreservingDay(
        this.usageDocs.get(key),
        dayKey,
        minuteWindow,
        now,
      );
      this.usageDocs.set(key, computeCommittedState(current, usage, now));
      this.settledReservations.add(reservation.reservationId);
    });
  }

  async refundQuota(reservation: QuotaReservation, now: Date = new Date()): Promise<void> {
    return this.runSerialized(reservation.uid, () => {
      if (this.settledReservations.has(reservation.reservationId)) return;

      const { dayKey, minuteWindow } = getPeriodAndDayKeys(now);
      const key = `${reservation.uid}:${reservation.periodKey}`;
      const current = readUsageStatePreservingDay(
        this.usageDocs.get(key),
        dayKey,
        minuteWindow,
        now,
      );
      this.usageDocs.set(key, computeRefundedState(current, reservation, now));
      this.settledReservations.add(reservation.reservationId);
    });
  }
}
