import { DOMAIN_MAP, designDomain, type CheckIn, type Child, type ChildStatus, type Scores, type Tier } from "./model";
import type { ChildRecord, ResultPayload } from "../api/types";
import type { SessionSummary } from "../api/client";

/**
 * Display calibration. The backend returns a real per-domain score in [0,1]
 * (mean answer / 2) for Module A; the design's charts are drawn on an SD-like
 * axis (−2.5 … +0.4). This maps the real score onto that axis so full marks read
 * as "going well" (≥ −1) and an empty domain sits below the −2.0 refer line.
 * It is a documented display transform of real data, NOT a clinical z-score.
 */
export function score01ToZ(score: number): number {
  const s = Math.max(0, Math.min(1, score));
  return -2.5 + s * 2.9;
}

export function toScores(domainScores: Record<string, number> | null | undefined): Scores {
  // Only the domains actually present are included — never padded to six.
  const out: Scores = {};
  if (!domainScores) return out;
  for (const [key, val] of Object.entries(domainScores)) {
    const dom = DOMAIN_MAP[key];
    if (dom && Number.isFinite(Number(val))) out[dom] = score01ToZ(Number(val));
  }
  return out;
}

export function toTier(classification: string | null | undefined): Tier {
  return classification === "Refer" || classification === "Monitor" ? classification : "Typical";
}

const clampZ = (v: number) => Math.max(-3, Math.min(1, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

/** A Module B track that was never asked (or has no answers) carries no score. */
function trackAsked(d: unknown): boolean {
  if (!d || typeof d !== "object") return false;
  const t = d as { state?: unknown; n?: unknown };
  if (t.state === "Not asked") return false;
  if (typeof t.n === "number" && t.n <= 0) return false;
  return true;
}

/**
 * Module B per-area display score. The engine's `irt_theta` is a latent DEFICIT
 * value (higher = more concern) and is wrong-way-round for the design's
 * developmental axis, so it is never used directly when the engine's own
 * state / concern score exist. Output is monotonic in concern and always lands
 * in the band matching the engine's state (Typical ≥ −1, Monitor −2…−1, Refer < −2).
 * Display transform only — not a clinical z-score.
 */
export function moduleBTrackToZ(d: unknown): number | null {
  if (!trackAsked(d)) return null;
  const t = d as { state?: unknown; score?: unknown; irt_theta?: unknown };
  const state = typeof t.state === "string" ? t.state : "";
  const concern =
    typeof t.score === "number" && Number.isFinite(t.score)
      ? Math.max(0, Math.min(1, t.score))
      : null;
  if (state === "Typical") {
    return r2(0.4 - Math.min(1, (concern ?? 0.1) / 0.4) * 1.15);
  }
  if (state === "Monitor") {
    const c = concern ?? 0.5;
    return r2(-1.15 - Math.max(0, Math.min(1, (c - 0.35) / 0.35)) * 0.7);
  }
  if (state === "Refer" || state === "Flag") {
    const c = concern ?? 0.8;
    return r2(-2.1 - Math.max(0, Math.min(1, (c - 0.6) / 0.4)) * 0.5);
  }
  if (concern !== null) return r2(score01ToZ(1 - concern));
  if (typeof t.irt_theta === "number") return clampZ(-t.irt_theta);
  return null;
}

function scoresFromDetails(details: Record<string, unknown>): Scores {
  const out: Scores = {};
  for (const [key, d] of Object.entries(details)) {
    const z = moduleBTrackToZ(d);
    if (z !== null) out[designDomain(key)] = z;
  }
  return out;
}

function irtFromDetails(details: Record<string, unknown>): Record<string, number> | undefined {
  const out: Record<string, number> = {};
  for (const [key, d] of Object.entries(details)) {
    if (!trackAsked(d)) continue;
    const theta = (d as { irt_theta?: unknown })?.irt_theta;
    if (typeof theta === "number") out[designDomain(key)] = theta;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Per-domain score map: Module A from normalized domain_scores, Module B from
 *  the engine's per-area state/concern in domain_details. Never padded. */
export function scoresFromSession(s: SessionSummary): Scores {
  const details = (s.domain_details ?? {}) as Record<string, unknown>;
  const moduleB = (s.module ?? "").toUpperCase() === "B";
  if (Object.keys(details).length || moduleB) {
    const out = scoresFromDetails(details);
    // Module B domains are only ever scored from their own tracks; never fall
    // back to domain_scores, which may include areas that were not asked.
    if (Object.keys(out).length || moduleB) return out;
  }
  return toScores(s.domain_scores);
}

export function irtFromSession(s: SessionSummary): Record<string, number> | undefined {
  return irtFromDetails((s.domain_details ?? {}) as Record<string, unknown>);
}

/** Per-domain score map from a completed ResultPayload. Never padded. */
export function scoresFromResult(r: ResultPayload): Scores {
  const details = (r.domain_details ?? {}) as Record<string, unknown>;
  const moduleB = (r.module ?? "").toUpperCase() === "B";
  if (Object.keys(details).length || moduleB) {
    const out = scoresFromDetails(details);
    if (Object.keys(out).length || moduleB) return out;
  }
  return toScores(r.domain_scores);
}

export function irtFromResult(r: ResultPayload): Record<string, number> | undefined {
  return irtFromDetails((r.domain_details ?? {}) as Record<string, unknown>);
}

/** Backend completed session → the design's CheckIn shape. */
export function sessionToCheckIn(s: SessionSummary): CheckIn {
  const date = (s.completed_at ?? s.started_at ?? "").slice(0, 10);
  const probs = {
    typical: s.probabilities?.Typical ?? 0,
    monitor: s.probabilities?.Monitor ?? 0,
    refer: s.probabilities?.Refer ?? 0,
  };
  return {
    id: s.id,
    date,
    ageMonths: Math.round(s.corrected_age_months ?? 0),
    child: s.child_name ?? "Child",
    scores: scoresFromSession(s),
    irt: irtFromSession(s),
    tier: toTier(s.final_classification),
    probs,
    regression: Boolean(s.safety_override_triggered),
    source: "live",
    module: s.module,
  };
}

/** Completed sessions → the design's CheckIn shape. Sessions that were marked
 *  completed without answering anything carry no scored areas, so they are
 *  dropped — otherwise they show up as blank check-ins and make every
 *  "since the previous check-in" comparison meaningless. */
export function sessionsToCheckIns(sessions: SessionSummary[]): CheckIn[] {
  return sessions.map(sessionToCheckIn).filter((ci) => Object.keys(ci.scores).length > 0);
}

const SECTORS = ["A", "B", "C", "D"] as const;

/** Prefer a real "Sector X" marker in the ward label (e.g. "Ward 12 - Sector B");
 *  otherwise fold the free-text label into one of the design's four displayed sectors. */
function wardToSector(ward: string): (typeof SECTORS)[number] {
  const m = ward.match(/sector\s*([A-D])/i);
  if (m) return m[1].toUpperCase() as (typeof SECTORS)[number];
  let h = 0;
  for (let i = 0; i < ward.length; i++) h = (h * 31 + ward.charCodeAt(i)) >>> 0;
  return SECTORS[h % SECTORS.length];
}

/** Backend triage tier string → the design's caseload status. */
function tierToStatus(tier: string | null | undefined): ChildStatus {
  const t = (tier ?? "").toLowerCase();
  if (t.includes("unscreened") || t === "") return "unscreened";
  if (t.includes("refer") || t.includes("tier 3")) return "refer";
  if (t.includes("monitor") || t.includes("reflex") || t.includes("tier 2")) return "watch";
  return "ontrack";
}

/** "24-36m" / "60-84" → midpoint in months (best-effort). */
function ageBracketToMonths(bracket: string): number {
  const nums = bracket.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length >= 2) return Math.round((nums[0] + nums[1]) / 2);
  if (nums.length === 1) return nums[0];
  return 0;
}

function daysSince(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return Math.max(0, Math.round((Date.now() - then) / 86_400_000));
}

/** Backend ChildRecord → the design's Child shape. */
export function childRecordToChild(rec: ChildRecord): Child {
  const status = tierToStatus(rec.current_tier);
  return {
    id: rec.id,
    code: rec.pseudonymous_id || undefined,
    sector: wardToSector(rec.village_ward ?? ""),
    ward: rec.village_ward ?? undefined,
    ageMonths: ageBracketToMonths(rec.age_bracket ?? ""),
    status: rec.is_overdue && status !== "refer" ? "overdue" : status,
    // Per-domain scores when the child has a completed Module A session.
    scores:
      rec.domain_scores && Object.keys(rec.domain_scores).length
        ? toScores(rec.domain_scores)
        : undefined,
    regression: false,
    visits: rec.contact_count ?? 0,
    lastVisitDays: daysSince(rec.last_contacted_at ?? rec.last_screened_at),
    followUpDueAt: rec.follow_up_due_at ?? null,
    handoff: rec.handoff_state === "queued" || rec.handoff_state === "done" ? rec.handoff_state : "none",
  };
}
