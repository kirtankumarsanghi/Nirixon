import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChevronDown,
  Lightbulb,
  LineChart,
  RotateCcw,
  Share2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { OversightHero } from "../components/OversightHero";
import { Btn, Chip, CtaPill, Display, Eyebrow, GlowDot, Page, Reveal } from "../components/ui";
import {
  DOMAINS,
  domainKeys,
  TIER_META,
  developmentalAge,
  domainStatus,
  evaluate,
  fmtDate,
  zToPercentile,
  type CheckIn,
} from "../lib/model";
import { useT } from "../lib/useT";
import { useApp } from "../store";
import { cn } from "../utils/cn";

const W = 900;
const H = 420;
const PAD = { l: 64, r: 28, t: 28, b: 54 };
const PW = W - PAD.l - PAD.r;
const PH = H - PAD.t - PAD.b;
const CHART_WINDOW = 10;
const yz = (z: number) => PAD.t + (1 - (z + 3) / 4) * PH;
/** Percentile label for a z band (standard-normal equivalent). */
const pct = (z: number) => `${zToPercentile(z).toFixed(1)}%`;
const fmtSd = (z: number) => `${z > 0 ? "+" : z < 0 ? "−" : ""}${Math.abs(z).toFixed(1)}`;
const modOf = (c: CheckIn): "A" | "B" => c.module ?? (c.ageMonths >= 60 ? "B" : "A");

export function Growth() {
  const { checkIns, go } = useApp();
  const tr = useT();

  const hasModuleA = checkIns.some((c) => modOf(c) === "A");
  const hasModuleB = checkIns.some((c) => modOf(c) === "B");
  const [modFilter, setModFilter] = useState<"A" | "B">(() => modOf(checkIns[0]));
  const activeMod: "A" | "B" =
    modFilter === "A" && !hasModuleA ? "B" : modFilter === "B" && !hasModuleB ? "A" : modFilter;

  const modCheckIns =
    hasModuleA && hasModuleB ? checkIns.filter((c) => modOf(c) === activeMod) : checkIns;

  const [showAllPoints, setShowAllPoints] = useState(false);
  const chartedCheckIns = showAllPoints ? modCheckIns : modCheckIns.slice(0, CHART_WINDOW);
  const ordered = [...chartedCheckIns].reverse();
  const n = ordered.length;
  const xs = ordered.map((_, i) => (n === 1 ? PAD.l + PW / 2 : PAD.l + (i * PW) / (n - 1)));
  const slot = n === 1 ? PW : PW / (n - 1);
  // Thin the x-axis so the age/date ticks don't collide once there are many
  // check-ins — always keep the first and the latest.
  const labelStep = Math.max(1, Math.ceil(78 / Math.max(slot, 1)));
  const showLabel = (i: number) => i % labelStep === 0 || i === n - 1;

  const [on, setOn] = useState<Record<string, boolean>>({});
  const [hover, setHover] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number>(n - 1);
  const [visibleTimeline, setVisibleTimeline] = useState<number>(5);

  const latest = modCheckIns[0] ?? checkIns[0];
  const keys = domainKeys(latest?.scores ?? {});
  const prev = modCheckIns[1];
  // Only areas scored in both check-ins can be compared; modules A and B, and
  // partial check-ins, do not overlap completely.
  const shared = prev ? keys.filter((k) => typeof prev.scores[k] === "number") : [];
  const dev = developmentalAge(latest);
  const pace = prev ? (dev - developmentalAge(prev)) / (latest.ageMonths - prev.ageMonths || 1) : null;

  const latestEval = evaluate(latest.scores, latest.regression);
  const goingWellCount = keys.filter((k) => domainStatus(latest.scores[k]).level === 0).length;
  const watchCount = keys.filter((k) => domainStatus(latest.scores[k]).level === 1).length;
  const discussCount = keys.filter((k) => domainStatus(latest.scores[k]).level === 2).length;
  const onTrackPct = keys.length ? Math.round((goingWellCount / keys.length) * 100) : 100;

  const inspectedIndex = hover !== null ? hover : Math.min(pinnedIdx, n - 1);
  const inspected = ordered[inspectedIndex] ?? latest;
  const inspectedEval = evaluate(inspected.scores, inspected.regression);
  const inspectedTier = inspected.tier ?? inspectedEval.tier;
  const inspectedMeta = TIER_META[inspectedTier];
  const inspectedKeys = domainKeys(inspected.scores);
  const hasHiddenDomains = keys.some((k) => on[k] === false);

  return (
    <Page>
      {/* ============================ header ============================ */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow>{tr("Growth over time")}</Eyebrow>
          <Display as="h1" className="mt-5 text-[clamp(44px,6.4vw,92px)]">
            {latest.child}’s <span className="text-sea">{tr("path,")}</span>
            <br />
            {tr("not a snapshot.")}
          </Display>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {hasModuleA && hasModuleB && (
            <div className="flex rounded-full border border-line-2 bg-card p-1" role="group" aria-label="Growth module">
              {([
                ["A", "Early years · Module A"],
                ["B", "School age · Module B"],
              ] as const).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setModFilter(m);
                    setHover(null);
                    const nextList = checkIns.filter((c) => modOf(c) === m);
                    const count = showAllPoints ? nextList.length : Math.min(CHART_WINDOW, nextList.length);
                    setPinnedIdx(Math.max(0, count - 1));
                  }}
                  aria-pressed={activeMod === m}
                  className={cn(
                    "rounded-full px-4 py-2 text-[12px] font-bold transition-colors",
                    activeMod === m ? "bg-ink text-paper" : "text-ink-2 hover:text-ink",
                  )}
                >
                  {tr(label)}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 rounded-full border border-line-2 bg-card py-2 pr-6 pl-2">
            <span className="grid size-12 place-items-center rounded-full bg-sea font-display text-[22px] text-white">
              {latest.child[0]?.toUpperCase() ?? "A"}
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-bold">{latest.child}</span>
              <span className="block text-[12px] text-muted">
                {latest.ageMonths} months · {modCheckIns.length} check-in{modCheckIns.length === 1 ? "" : "s"}
              </span>
            </span>
          </div>
        </div>
      </div>

      <p className="mt-5 max-w-[640px] text-[15px] leading-relaxed text-ink-2">
        Each line is one developmental area, scored in standard deviations from the expected range. Hover or tap the chart to compare check-ins.
      </p>

      {/* ============================ hero summary band ============================ */}
      <OversightHero
        className="mt-10"
        pct={onTrackPct}
        ringLabel={tr("Areas going well")}
        ringSub={
          <>
            {goingWellCount} of {keys.length} checked areas inside expected range at {latest.ageMonths} mo
          </>
        }
        tiles={[
          {
            label: tr("Check-ins"),
            value: String(n),
            helper: `since ${fmtDate(ordered[0].date, true)}`,
            color: "#ea8f63",
            icon: <CalendarClock className="size-4" />,
          },
          {
            label: tr("Chronological age"),
            value: `${latest.ageMonths} mo`,
            helper: tr("at latest check-in"),
            color: "#7cc1dc",
            icon: <Activity className="size-4" />,
          },
          {
            label: tr("Developmental age"),
            value: `${dev.toFixed(0)} mo`,
            helper: tr("estimated from area scores"),
            color: "#8fbf5a",
            icon: <Sparkles className="size-4" />,
          },
          {
            label: tr("Pace"),
            value: pace === null ? "—" : `${pace.toFixed(2)}×`,
            helper:
              pace === null
                ? tr("needs two check-ins")
                : pace >= 1
                  ? tr("catching up")
                  : tr("slower than expected"),
            color: "#c79ad0",
            icon: <LineChart className="size-4" />,
          },
        ]}
        segments={[
          { label: tr("Going well"), hex: "#8fbf5a", n: goingWellCount },
          { label: tr("Keep an eye on this"), hex: "#e8b13a", n: watchCount },
          { label: tr("Worth discussing"), hex: "#ee6a4f", n: discussCount },
        ]}
      />

      {/* ============================ trajectory chart ============================ */}
      <Reveal className="mt-6">
        <div className="rounded-[36px] border border-line-2 bg-card p-5 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-2 pb-5">
            <div>
              <Eyebrow tone="muted">{tr("Developmental trajectory")}</Eyebrow>
              <p className="mt-2 text-[13.5px] text-ink-2">
                {tr("Toggle areas below or tap any check-in on the curve to inspect its breakdown.")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="moss">Typical ≥ −1 SD</Chip>
              <Chip tone="amber">Monitor −1 to −2 SD</Chip>
              <Chip tone="brick">Safety line −2.0 SD</Chip>
              {modCheckIns.length > CHART_WINDOW && (
                <button
                  type="button"
                  onClick={() => {
                    const nextAll = !showAllPoints;
                    setShowAllPoints(nextAll);
                    const nextCount = nextAll ? modCheckIns.length : Math.min(CHART_WINDOW, modCheckIns.length);
                    setPinnedIdx(Math.max(0, nextCount - 1));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line-2 bg-card-2 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.1em] text-ink uppercase hover:border-ink/50"
                >
                  {showAllPoints
                    ? tr("Latest {n}", { n: CHART_WINDOW })
                    : tr("Show all ({n})", { n: modCheckIns.length })}
                </button>
              )}
              {hasHiddenDomains && (
                <button
                  type="button"
                  onClick={() => setOn({})}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line-2 bg-card-2 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.1em] text-ink uppercase hover:border-ink/50"
                >
                  <RotateCcw className="size-3" /> {tr("Show all")}
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 mb-5 flex flex-wrap items-center gap-2">
            {keys.map((k) => {
              const active = on[k] !== false;
              const score = latest.scores[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOn((p) => ({ ...p, [k]: p[k] === false }))}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-4 py-2 text-[12px] font-semibold transition-all",
                    active ? "border-ink/80 bg-card-2" : "border-line-2 text-muted opacity-60",
                  )}
                >
                  <span className="size-2.5 rounded-full" style={{ background: DOMAINS[k]?.color }} />
                  <span>{DOMAINS[k]?.label ?? k}</span>
                  {typeof score === "number" && (
                    <span className="font-mono text-[10.5px] text-muted">{fmtSd(score)}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative" onMouseLeave={() => setHover(null)}>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Line chart of area scores over time">
              <rect x={PAD.l} y={yz(1)} width={PW} height={yz(-1) - yz(1)} fill="var(--chart-band-typical)" opacity={0.09} />
              <rect x={PAD.l} y={yz(-1)} width={PW} height={yz(-2) - yz(-1)} fill="var(--chart-band-monitor)" opacity={0.14} />
              <rect x={PAD.l} y={yz(-2)} width={PW} height={yz(-3) - yz(-2)} fill="var(--chart-band-refer)" opacity={0.13} />
              {[1, 0, -1, -2, -3].map((z) => (
                <g key={z}>
                  <line
                    x1={PAD.l}
                    x2={W - PAD.r}
                    y1={yz(z)}
                    y2={yz(z)}
                    stroke={z === -2 ? "var(--chart-band-refer)" : "var(--chart-grid)"}
                    strokeDasharray={z === -2 ? "5 5" : "2 6"}
                  />
                  <text
                    x={PAD.l - 10}
                    y={yz(z) + 4}
                    textAnchor="end"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fill={z === -2 ? "var(--chart-band-refer)" : "var(--chart-axis)"}
                    fontWeight={z === -2 ? 700 : 500}
                  >
                    {z > 0 ? "+" : z < 0 ? "−" : ""}
                    {Math.abs(z)}
                  </text>
                </g>
              ))}
              <text
                x={W - PAD.r - 6}
                y={yz(-2) - 7}
                textAnchor="end"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
                fill="var(--chart-band-refer)"
                letterSpacing="1.5"
              >
                SAFETY LINE −2.0 · 2.3rd PCT
              </text>

              {hover !== null && (
                <line x1={xs[hover]} x2={xs[hover]} y1={PAD.t} y2={H - PAD.b} stroke="var(--chart-ink)" strokeWidth={1.2} />
              )}

              {keys
                .filter((k) => on[k] !== false)
                .map((k) => {
                  // A check-in only scores the areas it actually asked about, so a
                  // series can have gaps — plot the points that exist and leave the rest out.
                  const pts = ordered
                    .map((c, i) => ({ i, v: c.scores[k] }))
                    .filter((p): p is { i: number; v: number } => typeof p.v === "number");
                  if (pts.length === 0) return null;
                  return (
                    <g key={k}>
                      <polyline
                        pathLength={1}
                        className="nrx-draw"
                        style={{ ["--len" as string]: 1 }}
                        points={pts.map((p) => `${xs[p.i]},${yz(p.v)}`).join(" ")}
                        fill="none"
                        stroke={DOMAINS[k]?.color}
                        strokeWidth={3}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {pts.map((p) => (
                        <circle
                          key={ordered[p.i].id}
                          cx={xs[p.i]}
                          cy={yz(p.v)}
                          r={hover === p.i || inspectedIndex === p.i ? 7 : 5}
                          fill="#fffaf0"
                          stroke={DOMAINS[k]?.color}
                          strokeWidth={3}
                          style={{ transition: "r .2s" }}
                        />
                      ))}
                    </g>
                  );
                })}

              {ordered.map((c, i) => (
                <g key={c.id}>
                  {showLabel(i) && (
                    <>
                      <text x={xs[i]} y={H - 26} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--chart-ink)">
                        {c.ageMonths} mo
                      </text>
                      <text
                        x={xs[i]}
                        y={H - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                        fill="var(--chart-axis)"
                      >
                        {fmtDate(c.date)}
                      </text>
                    </>
                  )}
                  <rect
                    x={Math.max(0, xs[i] - slot / 2)}
                    y={PAD.t}
                    width={Math.min(W - Math.max(0, xs[i] - slot / 2), slot)}
                    height={PH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onClick={() => {
                      setHover(i);
                      setPinnedIdx(i);
                    }}
                  />
                </g>
              ))}
            </svg>

            <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted">
              Standard-normal equivalents: −1 SD ≈ {pct(-1)} · −2 SD ≈ {pct(-2)} (ICDS/RBSK referral cut-off) · −3 SD ≈ {pct(-3)}.
            </p>

            {hover !== null && (
              <div
                className="pointer-events-none absolute top-2 z-10 w-[210px] rounded-2xl bg-night p-4 text-paper shadow-2xl"
                style={{ left: `clamp(110px, ${(xs[hover] / W) * 100}%, calc(100% - 110px))`, transform: "translateX(-50%)" }}
              >
                <p className="font-mono text-[10px] tracking-[0.18em] text-peach uppercase">
                  {fmtDate(ordered[hover].date, true)} · {ordered[hover].ageMonths} mo
                </p>
                <p
                  className="mt-1 font-display text-[26px] leading-none uppercase"
                  style={{ color: TIER_META[evaluate(ordered[hover].scores, ordered[hover].regression).tier].hexLight }}
                >
                  {evaluate(ordered[hover].scores, ordered[hover].regression).tier}
                </p>
                <ul className="mt-3 space-y-1">
                  {domainKeys(ordered[hover].scores)
                    .filter((k) => on[k] !== false)
                    .map((k) => {
                      const v = ordered[hover].scores[k] as number;
                      return (
                        <li key={k} className="flex items-center justify-between text-[11.5px]">
                          <span className="flex items-center gap-2 text-paper/80">
                            <span className="size-2 rounded-full" style={{ background: DOMAINS[k]?.color }} />
                            {DOMAINS[k]?.label ?? k}
                          </span>
                          <span className="font-mono font-semibold">
                            {v > 0 ? "+" : ""}
                            {v.toFixed(1)}
                          </span>
                        </li>
                      );
                    })}
                </ul>
              </div>
            )}
          </div>

          {/* ============================ pinned check-in inspector ============================ */}
          <div className="mt-6 rounded-[28px] border border-line-2 bg-card-2 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <GlowDot hex={inspectedMeta.hex} glow={inspectedMeta.glow} size={26} />
                <div>
                  <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-muted uppercase">
                    {tr("Inspecting check-in")} #{inspectedIndex + 1} of {n} · {fmtDate(inspected.date, true)} · {inspected.ageMonths} mo
                  </p>
                  <p className="mt-0.5 font-display text-[26px] leading-none uppercase">
                    {inspectedTier} <span className="text-[18px] text-ink-2">({inspectedMeta.hint})</span>
                  </p>
                </div>
              </div>

              {n > 1 && (
                <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2" role="group" aria-label="Select check-in">
                  <button
                    type="button"
                    onClick={() => setPinnedIdx((idx) => Math.max(0, idx - 1))}
                    disabled={inspectedIndex <= 0}
                    aria-label="Previous check-in"
                    className="grid size-9 place-items-center rounded-full border border-line-2 bg-card text-ink transition-colors hover:border-ink/50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowLeft className="size-3.5" />
                  </button>

                  <select
                    aria-label="Inspect check-in"
                    value={inspectedIndex}
                    onChange={(e) => setPinnedIdx(Number(e.target.value))}
                    className="nrx-select min-w-0 max-w-full rounded-full border border-line-2 bg-card py-2 pr-9 pl-4 font-mono text-[11.5px] font-semibold text-ink outline-none focus:border-sea"
                  >
                    {ordered.map((c, idx) => {
                      const cTier = c.tier ?? evaluate(c.scores, c.regression).tier;
                      return (
                        <option key={c.id} value={idx}>
                          #{idx + 1} · {fmtDate(c.date, true)} · {c.ageMonths} mo · {cTier}
                        </option>
                      );
                    })}
                  </select>

                  <button
                    type="button"
                    onClick={() => setPinnedIdx((idx) => Math.min(n - 1, idx + 1))}
                    disabled={inspectedIndex >= n - 1}
                    aria-label="Next check-in"
                    className="grid size-9 place-items-center rounded-full border border-line-2 bg-card text-ink transition-colors hover:border-ink/50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowRight className="size-3.5" />
                  </button>

                  {inspectedIndex !== n - 1 && (
                    <button
                      type="button"
                      onClick={() => setPinnedIdx(n - 1)}
                      className="rounded-full bg-ink px-3.5 py-2 font-mono text-[10.5px] font-semibold text-paper uppercase"
                    >
                      {tr("Latest")}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {inspectedKeys.map((k) => {
                const v = inspected.scores[k];
                const st = domainStatus(v);
                return (
                  <div key={k} className="rounded-2xl border border-line-2 bg-card p-3.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: DOMAINS[k]?.color }} />
                      <span className="font-mono text-[11px] font-semibold">
                        {v > 0 ? "+" : ""}
                        {v.toFixed(1)} SD
                      </span>
                    </div>
                    <p className="mt-2 truncate text-[12.5px] font-bold">{DOMAINS[k]?.label ?? k}</p>
                    <div className="mt-1.5">
                      <Chip tone={st.tone} className="text-[9px]">{st.label}</Chip>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Reveal>

      {/* ============================ changes + timeline ============================ */}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Reveal>
          <div className="flex h-full flex-col justify-between rounded-[36px] bg-night p-7 text-paper sm:p-9">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Eyebrow tone="peach">{tr("Since the previous check-in")}</Eyebrow>
                {prev && (
                  <Chip tone="night">
                    {prev.ageMonths} mo → {latest.ageMonths} mo
                  </Chip>
                )}
              </div>

              {prev && shared.length > 0 ? (
                <ul className="mt-6 divide-y divide-white/10">
                  {shared.map((k) => {
                    const d = latest.scores[k] - prev.scores[k];
                    const a = domainStatus(prev.scores[k]).label;
                    const b = domainStatus(latest.scores[k]).label;
                    const barW = Math.round(((Math.max(-3, Math.min(1, latest.scores[k])) + 3) / 4) * 100);
                    return (
                      <li key={k} className="py-3.5">
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="size-2.5 shrink-0 rounded-full"
                                style={{ background: DOMAINS[k]?.color }}
                              />
                              <p className="truncate text-[14px] font-bold">{DOMAINS[k]?.plain ?? k}</p>
                            </div>
                            <p className="mt-0.5 pl-4 text-[12px] text-paper/55">
                              {a === b ? b : `${a} → ${b}`} · {fmtSd(prev.scores[k])} → {fmtSd(latest.scores[k])}
                            </p>
                          </div>
                          <Chip
                            tone={Math.abs(d) < 0.05 ? "night" : d > 0 ? "moss" : "brick"}
                            className="shrink-0 text-[11px]"
                          >
                            {d > 0 ? "+" : ""}
                            {d.toFixed(1)}
                          </Chip>
                        </div>
                        <div className="mt-2 ml-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${barW}%`, background: DOMAINS[k]?.color }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : prev ? (
                <p className="mt-6 text-paper/70">
                  The last two check-ins cover different areas, so there is nothing to compare yet.
                </p>
              ) : (
                <p className="mt-6 text-paper/70">{tr("Complete one more check-in to see changes.")}</p>
              )}
            </div>

            {DOMAINS[latestEval.lowest] && (
              <div className="mt-6 rounded-[26px] border border-white/10 bg-white/[0.06] p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-peach uppercase">
                    <Lightbulb className="size-3.5" /> {tr("Focus area")} · {DOMAINS[latestEval.lowest].label}
                  </span>
                  <button
                    type="button"
                    onClick={() => go("training")}
                    className="font-mono text-[10px] font-semibold text-paper/70 uppercase underline hover:text-paper"
                  >
                    {tr("All guides")}
                  </button>
                </div>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-paper/85">
                  {DOMAINS[latestEval.lowest].activity}
                </p>
              </div>
            )}
          </div>
        </Reveal>

        <Reveal delay={100}>
          <div className="flex h-full flex-col justify-between rounded-[36px] border border-line-2 bg-card p-7 sm:p-9">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Eyebrow tone="muted">{tr("Timeline")}</Eyebrow>
                <Chip tone="sand">
                  {Math.min(visibleTimeline, modCheckIns.length)} of {modCheckIns.length} shown
                </Chip>
              </div>
              <ol className="mt-6 space-y-0">
                {modCheckIns.slice(0, visibleTimeline).map((c, i, shownList) => {
                  const ev = evaluate(c.scores, c.regression);
                  const cTier = c.tier ?? ev.tier;
                  const m = TIER_META[cTier];
                  const cKeys = domainKeys(c.scores);
                  const moduleCode = c.module ?? (c.ageMonths >= 60 ? "B" : "A");
                  return (
                    <li key={c.id} className="relative flex gap-5 pb-6 last:pb-0">
                      {i < shownList.length - 1 && (
                        <span className="absolute top-5 bottom-0 left-[9px] w-px bg-line-2" />
                      )}
                      <span
                        className="relative z-10 mt-1.5 size-[19px] shrink-0 rounded-full border-4 border-card"
                        style={{ background: m.hex, boxShadow: `0 0 0 1px ${m.hex}` }}
                      />
                      <div className="flex-1 rounded-[24px] border border-line-2 bg-card-2/65 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-[28px] leading-none uppercase">{cTier}</p>
                            <Chip tone={m.tone}>{m.hint}</Chip>
                            {c.source === "live" && <Chip tone="sea">New</Chip>}
                          </div>
                          <span className="font-mono text-[10.5px] font-semibold text-muted uppercase">
                            Module {moduleCode} · {cKeys.length} areas
                          </span>
                        </div>

                        <p className="mt-1.5 font-mono text-[11px] text-muted">
                          {fmtDate(c.date, true)} · {c.ageMonths} months
                        </p>

                        {cKeys.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
                            {cKeys.map((k) => {
                              const z = c.scores[k];
                              return (
                                <span
                                  key={k}
                                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-ink-2 uppercase"
                                >
                                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: DOMAINS[k]?.color }} aria-hidden="true" />
                                  {DOMAINS[k]?.label ?? k}
                                  <span className="text-muted">
                                    {z > 0 ? "+" : ""}
                                    {z.toFixed(1)}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {ev.safety && (
                          <p className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-brick">
                            <ShieldAlert className="size-3.5" /> Protective referral rule applied
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {modCheckIns.length > 5 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line-2 pt-5">
                <span className="font-mono text-[11px] text-muted">
                  Showing {Math.min(visibleTimeline, modCheckIns.length)} of {modCheckIns.length} check-ins
                </span>
                <div className="flex flex-wrap gap-2">
                  {visibleTimeline < modCheckIns.length && (
                    <Btn
                      size="xs"
                      variant="light"
                      onClick={() => setVisibleTimeline((v) => Math.min(modCheckIns.length, v + 5))}
                    >
                      <ChevronDown className="size-3.5" /> {tr("Show 5 more")} ({modCheckIns.length - visibleTimeline} left)
                    </Btn>
                  )}
                  {visibleTimeline > 5 && (
                    <Btn size="xs" variant="soft" onClick={() => setVisibleTimeline(5)}>
                      {tr("Show latest 5")}
                    </Btn>
                  )}
                </div>
              </div>
            )}
          </div>
        </Reveal>
      </div>

      {/* ============================ bottom actions ============================ */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[32px] border border-line-2 bg-card p-6 sm:px-8">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">
            {tr("Keep the rhythm going")}
          </p>
          <p className="mt-1 text-[14px] font-bold">
            {tr("A check-in every ~3 months turns individual scores into a clear developmental path.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <CtaPill onClick={() => go("checkin")}>{tr("Start a new check-in")}</CtaPill>
          <Btn size="lg" variant="light" onClick={() => go("share")}>
            <Share2 className="size-4" /> {tr("Share this progress")}
          </Btn>
          <Btn size="lg" variant="soft" onClick={() => go("training")}>
            <BookOpen className="size-4" /> {tr("Home play guides")}
          </Btn>
        </div>
      </div>
    </Page>
  );
}
