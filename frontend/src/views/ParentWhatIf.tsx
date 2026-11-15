import { useState, type CSSProperties } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  LockKeyhole,
  MapPin,
  Share2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { OversightHero } from "../components/OversightHero";
import { Btn, Chip, Display, Eyebrow, GlowDot, Page, Reveal } from "../components/ui";
import {
  DOMAINS,
  domainKeys,
  domainStatus,
  evaluate,
  fmtDate,
  TIER_META,
  zToPercentile,
  type Tier,
} from "../lib/model";
import { useT } from "../lib/useT";
import { useApp } from "../store";
import { cn } from "../utils/cn";

const percent = (z: number) => Math.round(((Math.max(-3, Math.min(1, z)) + 3) / 4) * 100);
const fmtSd = (z: number) => `${z > 0 ? "+" : z < 0 ? "−" : ""}${Math.abs(z).toFixed(1)} SD`;

type TierGuideKey = Tier | "Safety";

const TIER_GUIDE: Record<
  TierGuideKey,
  {
    title: string;
    badge: string;
    tone: "moss" | "amber" | "brick" | "night";
    hex: string;
    when: string;
    familyAction: string;
  }
> = {
  Typical: {
    title: "Typical · On track",
    badge: "All areas ≥ −1.0 SD",
    tone: "moss",
    hex: "#8fbf5a",
    when: "Checked areas sit inside the expected range for your child’s age and no lost skills were reported.",
    familyAction: "Keep talking, reading and playing together daily, and repeat a check-in in about 3 months.",
  },
  Monitor: {
    title: "Monitor · Look closer",
    badge: "Between −1.0 and −2.0 SD",
    tone: "amber",
    hex: "#e8b13a",
    when: "At least one area is slightly below the expected range, while nothing crosses the −2.0 SD referral line.",
    familyAction: "Try the 5-minute home activities for 4 weeks and re-screen, or ask your ASHA / Anganwadi worker.",
  },
  Refer: {
    title: "Refer · Talk to a doctor",
    badge: "Pattern or < −2.0 SD",
    tone: "brick",
    hex: "#ee6a4f",
    when: "One or more areas need a closer look from a paediatrician or District Early Intervention Centre (DEIC).",
    familyAction: "Book a visit with your nearest DEIC or paediatrician and bring the one-page check-in summary.",
  },
  Safety: {
    title: "Safety rule · Always on",
    badge: "Lost skill or < −2.0 SD",
    tone: "night",
    hex: "#ea8f63",
    when: "If a child stops doing something they used to do, or any area falls below −2.0 SD (2.3rd percentile), Nirixon skips the model and refers directly.",
    familyAction: "A protective rule that no statistical model can override — ensuring red flags are never averaged away.",
  },
};

export function ParentWhatIf() {
  const { checkIns, go, login, setWhatIfSeed } = useApp();
  const tr = useT();
  const [selectedCheckInId, setSelectedCheckInId] = useState<string>(checkIns[0]?.id ?? "");

  const latest = checkIns.find((c) => c.id === selectedCheckInId) ?? checkIns[0];
  const keys = domainKeys(latest.scores);
  const ev = evaluate(latest.scores, latest.regression);
  const tier = latest.tier ?? ev.tier;
  const meta = TIER_META[tier];

  const [focusedKey, setFocusedKey] = useState<string>(ev.lowest);
  const activeKey = keys.includes(focusedKey) ? focusedKey : (keys[0] ?? ev.lowest);
  const activeScore = latest.scores[activeKey] ?? 0;
  const activeSt = domainStatus(activeScore);
  const activeMeta = DOMAINS[activeKey];

  const [guideTab, setGuideTab] = useState<TierGuideKey>(ev.safety ? "Safety" : tier);
  const activeGuide = TIER_GUIDE[guideTab];

  const goingWellCount = keys.filter((k) => domainStatus(latest.scores[k]).level === 0).length;
  const watchCount = keys.filter((k) => domainStatus(latest.scores[k]).level === 1).length;
  const discussCount = keys.filter((k) => domainStatus(latest.scores[k]).level === 2).length;
  const topProb = Math.round(Math.max(ev.probs.typical, ev.probs.monitor, ev.probs.refer) * 100);
  const moduleCode = latest.module ?? (latest.ageMonths >= 60 ? "B" : "A");

  const openClinicianSandbox = () => {
    setWhatIfSeed({
      scores: latest.scores,
      regression: latest.regression,
      sessionId: latest.id,
      module: moduleCode,
      label: `${latest.child} · ${fmtDate(latest.date)}`,
    });
    login("clinician", "whatif");
  };

  return (
    <Page>
      {/* ============================ header ============================ */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow>{tr("Interactive illustration · Parent view")}</Eyebrow>
          <Display as="h1" className="mt-5 text-[clamp(44px,6.4vw,92px)]">
            {tr("What-if")}
            <br />
            <span className="text-sea">{tr("simulator.")}</span>
          </Display>
          <p className="mt-5 max-w-[620px] text-[15px] leading-relaxed text-ink-2">
            See how {latest.child}’s latest {latest.ageMonths}-month check-in is translated into a screening tier. This parent view explains the picture without letting a demo slider look like medical advice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 rounded-full border border-line-2 bg-card py-2 pr-5 pl-2">
            <span className="grid size-11 place-items-center rounded-full bg-sea font-display text-[20px] text-white">
              {latest.child[0]?.toUpperCase() ?? "A"}
            </span>
            <span className="leading-tight">
              <span className="block text-[14px] font-bold">{latest.child}</span>
              <span className="block text-[11.5px] text-muted">
                {latest.ageMonths} months · Module {moduleCode}
              </span>
            </span>
          </div>

          {checkIns.length > 1 && (
            <select
              aria-label="Saved check-in"
              value={latest.id}
              onChange={(e) => {
                const next = checkIns.find((c) => c.id === e.target.value);
                if (!next) return;
                setSelectedCheckInId(next.id);
                setFocusedKey(evaluate(next.scores, next.regression).lowest);
              }}
              className="nrx-select rounded-full border border-line-2 bg-card py-3 pr-9 pl-4 text-[12px] font-bold text-ink outline-none focus:border-sea"
            >
              {checkIns.map((c, idx) => {
                const cTier = c.tier ?? evaluate(c.scores, c.regression).tier;
                return (
                  <option key={c.id} value={c.id}>
                    {idx === 0 ? "Latest · " : `#${checkIns.length - idx} · `}
                    {fmtDate(c.date)} · {c.ageMonths}m ({cTier})
                  </option>
                );
              })}
            </select>
          )}

          <div className="flex rounded-full border border-line-2 bg-card p-1">
            <span className="rounded-full bg-ink px-5 py-2.5 text-[12px] font-bold text-paper">
              {tr("Parent view")}
            </span>
            <button
              type="button"
              onClick={openClinicianSandbox}
              className="rounded-full px-5 py-2.5 text-[12px] font-bold text-ink-2 transition-colors hover:text-ink"
            >
              {tr("Clinician view")}
            </button>
          </div>
        </div>
      </div>

      {/* ============================ dark summary hero ============================ */}
      <OversightHero
        className="mt-10"
        pct={topProb}
        ringLabel={tr("Tier alignment")}
        ringSub={
          <>
            {fmtDate(latest.date, true)} · {latest.ageMonths} {tr("months")} · Module {moduleCode}
          </>
        }
        tiles={[
          {
            label: tr("Screening tier"),
            value: tr(tier),
            helper: tr(meta.hint),
            color: meta.hexLight,
            icon: <Activity className="size-4" />,
            valueClass: "text-[clamp(28px,3vw,42px)] uppercase",
            onClick: () => setGuideTab(tier),
            active: guideTab === tier,
          },
          {
            label: tr("Going well"),
            value: `${goingWellCount}/${keys.length}`,
            helper:
              watchCount + discussCount === 0
                ? tr("All checked areas on track")
                : `${watchCount} monitor · ${discussCount} discuss`,
            color: "#8fbf5a",
            icon: <CheckCircle2 className="size-4" />,
          },
          {
            label: tr("Focus area"),
            value: DOMAINS[ev.lowest]?.label ?? ev.lowest,
            helper: `${percent(latest.scores[ev.lowest] ?? 0)}% · ${fmtSd(latest.scores[ev.lowest] ?? 0)}`,
            color: "#7cc1dc",
            icon: <Sparkles className="size-4" />,
            valueClass: "text-[clamp(22px,2.2vw,30px)] uppercase",
            onClick: () => setFocusedKey(ev.lowest),
            active: activeKey === ev.lowest,
          },
          {
            label: tr("Safety floor"),
            value: ev.safety ? tr("Active") : tr("Clear"),
            helper: ev.safety ? tr("Protective referral triggered") : tr("No skill loss or < −2 SD flag"),
            color: ev.safety ? "#ee6a4f" : "#c79ad0",
            icon: <ShieldAlert className="size-4" />,
            valueClass: "text-[clamp(26px,2.6vw,38px)] uppercase",
            onClick: () => setGuideTab("Safety"),
            active: guideTab === "Safety",
          },
        ]}
        segments={[
          {
            label: tr("Typical"),
            hex: "#8fbf5a",
            n: Math.round(ev.probs.typical * 100),
            display: `${Math.round(ev.probs.typical * 100)}%`,
          },
          {
            label: tr("Monitor"),
            hex: "#e8b13a",
            n: Math.round(ev.probs.monitor * 100),
            display: `${Math.round(ev.probs.monitor * 100)}%`,
          },
          {
            label: tr("Refer"),
            hex: "#ee6a4f",
            n: Math.round(ev.probs.refer * 100),
            display: `${Math.round(ev.probs.refer * 100)}%`,
          },
        ]}
      />

      {/* ============================ read-only guardrail notice ============================ */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-amber/40 bg-amber-bg p-5 sm:px-6">
        <div className="flex items-start gap-3.5">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber" />
          <p className="max-w-[780px] text-[13px] leading-relaxed text-ink-2">
            <b className="text-ink">{tr("An illustration, not a prediction.")}</b> These values show how the saved milestone pattern relates to a screening tier. They are read-only in Parent view and are not a clinical diagnosis.
          </p>
        </div>
        <Chip tone="amber">Read-only for families</Chip>
      </div>

      {/* ============================ 2-column workspace ============================ */}
      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1.06fr_0.94fr]">
        <Reveal>
          <section className="rounded-[38px] border border-line-2 bg-card p-6 sm:p-9">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Eyebrow tone="muted">{tr("Domain score illustration")}</Eyebrow>
                <p className="mt-2 font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
                  Read-only for families · Module {moduleCode} · {latest.ageMonths} months
                </p>
              </div>
              <span
                title="Sliders are locked in Parent view"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-line-2 bg-card-2 text-muted"
              >
                <LockKeyhole className="size-4" />
              </span>
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-ink-2">
              {tr("Tap any area below to see what its score means and a 5-minute activity you can try at home.")}
            </p>

            <div className="mt-6 space-y-3.5">
              {keys.map((key) => {
                const z = latest.scores[key];
                const value = percent(z);
                const st = domainStatus(z);
                const pctRank = zToPercentile(z).toFixed(0);
                const isSelected = key === activeKey;
                return (
                  <div
                    key={key}
                    onClick={() => setFocusedKey(key)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setFocusedKey(key);
                      }
                    }}
                    className={cn(
                      "cursor-pointer rounded-[26px] border p-4 transition-all sm:p-5",
                      isSelected
                        ? "border-ink bg-card-2 shadow-[0_16px_32px_-22px_rgba(31,20,9,0.55)]"
                        : "border-line-2 bg-card hover:border-ink/40 hover:bg-card-2/60",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="size-3 shrink-0 rounded-full"
                          style={{ background: DOMAINS[key]?.color }}
                        />
                        <span className="text-[14px] font-bold">{DOMAINS[key]?.label ?? key}</span>
                        <Chip tone={st.tone}>
                          {st.label}
                        </Chip>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[12px]">
                        <span className="text-muted">
                          {fmtSd(z)} · ~{pctRank}th pct
                        </span>
                        <Chip tone="sand">{value}%</Chip>
                      </div>
                    </div>

                    <p className="mt-1.5 text-[12px] text-muted">{DOMAINS[key]?.blurb}</p>

                    <div className="relative mt-3">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={value}
                        disabled
                        aria-label={`${DOMAINS[key]?.label ?? key} read-only illustration`}
                        className="nrx-range opacity-75"
                        style={
                          {
                            ["--fill" as string]: `${value}%`,
                            ["--fill-color" as string]: DOMAINS[key]?.color,
                            ["--thumb" as string]: "var(--color-muted)",
                          } as CSSProperties
                        }
                      />
                    </div>

                    <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted">
                      <span>{tr("Delay")} (&lt; −2 SD)</span>
                      <span>{tr("Monitor")} (−2 to −1 SD)</span>
                      <span>{tr("Typical")} (≥ −1 SD)</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected domain home activity spotlight */}
            {activeMeta && (
              <div key={activeKey} className="nrx-rise mt-6 rounded-[28px] bg-rust p-6 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-white/90 uppercase">
                    <Lightbulb className="size-4" /> {tr("Try at home this week")} · {activeMeta.label}
                  </span>
                  <Chip tone={activeSt.tone}>
                    {activeSt.label} ({percent(activeScore)}%)
                  </Chip>
                </div>
                <p className="mt-3 font-display text-[clamp(22px,2.4vw,30px)] leading-[1.06] uppercase">
                  {activeMeta.activity}
                </p>
                <p className="mt-2.5 text-[12px] text-white/85">
                  {tr("Five minutes of play is plenty. Want more ideas for this age? Open the Learn tab.")}
                </p>
              </div>
            )}

            <div className="mt-5 rounded-[24px] border border-dashed border-line-2 bg-card-2 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2.5 text-[12.5px] font-bold">
                  <span
                    className={cn(
                      "size-3 rounded",
                      latest.regression ? "bg-brick" : "bg-muted",
                    )}
                  />{" "}
                  {tr("Simulate skill regression")}
                </p>
                <Chip tone={latest.regression ? "brick" : "sand"}>
                  {latest.regression ? "Reported in check-in" : "Not reported"}
                </Chip>
              </div>
              <p className="mt-1.5 pl-5 text-[11.5px] leading-relaxed text-muted">
                Locked in Parent view. The clinician sandbox can test the deterministic safety rule for lost skills.
              </p>
            </div>
          </section>
        </Reveal>

        <Reveal delay={80}>
          <div className="space-y-4">
            <section className="rounded-[38px] border border-line-2 bg-card p-6 sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Eyebrow tone="muted">{tr("Screening tier comparison")}</Eyebrow>
                <Chip tone="sea">Read-only lock active</Chip>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  [tr("Original result"), tier, tr("Saved check-in")],
                  [tr("Illustrated outcome"), tier, tr("No values changed")],
                ].map(([label, cardTier, helper], index) => (
                  <div
                    key={label}
                    className={
                      index
                        ? "rounded-[26px] border border-sea bg-sea-bg p-5"
                        : "rounded-[26px] border border-line-2 bg-card-2 p-5"
                    }
                  >
                    <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                      {label}
                    </p>
                    <Chip
                      tone={cardTier === "Typical" ? "moss" : cardTier === "Monitor" ? "amber" : "brick"}
                      className="mt-3"
                    >
                      {cardTier}
                    </Chip>
                    <p className="mt-2 text-[11px] text-muted">{helper}</p>
                    <dl className="mt-5 space-y-2.5 text-[12px]">
                      {(
                        [
                          ["Typical", ev.probs.typical, "var(--color-moss)"],
                          ["Monitor", ev.probs.monitor, "var(--color-amber)"],
                          ["Refer", ev.probs.refer, "var(--color-brick)"],
                        ] as const
                      ).map(([name, value, color]) => {
                        const pctVal = Math.round(value * 100);
                        return (
                          <div key={name}>
                            <div className="flex justify-between">
                              <dt>{name}</dt>
                              <dd className="font-mono font-semibold">{pctVal}%</dd>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand/80">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{ width: `${pctVal}%`, background: color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                ))}
              </div>

              <div className="mt-6 rounded-[30px] bg-night p-6 text-paper sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.2em] text-peach uppercase">
                    {tr("What this means")}
                  </p>
                  <Chip tone="night">{ev.safety ? tr("Safety rule applied") : tr("Pattern summary")}</Chip>
                </div>

                <div className="mt-4 flex items-center gap-3.5">
                  <GlowDot hex={meta.hexLight} glow={meta.glow} size={32} />
                  <p
                    className="font-display text-[clamp(30px,3.2vw,40px)] leading-[1.02] uppercase"
                    style={{ color: meta.hexLight }}
                  >
                    {tier} · {meta.hint}
                  </p>
                </div>
                <p className="mt-3 text-[13.5px] leading-relaxed text-paper/80">{meta.summary}</p>
                <p className="mt-4 rounded-2xl bg-white/[0.06] p-3.5 text-[12.5px] leading-relaxed text-paper/75">
                  <b className="text-paper">{tr("Why:")}</b> {ev.reason}
                </p>
                <p className="mt-3 text-[12px] leading-relaxed text-paper/65">
                  <b className="text-peach">{tr("Recommended next step:")}</b> {meta.next}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-2.5">
                <Btn size="lg" className="flex-1" onClick={openClinicianSandbox}>
                  <FlaskConical className="size-4" /> {tr("Open clinician sandbox")}{" "}
                  <ArrowRight className="size-4" />
                </Btn>
                <Btn size="lg" variant="light" onClick={() => go("help")}>
                  <MapPin className="size-4" /> {tr("Find help")}
                </Btn>
                <Btn size="lg" variant="soft" onClick={() => go("share")}>
                  <Share2 className="size-4" /> {tr("Share")}
                </Btn>
              </div>
            </section>

            {/* Interactive "How the 3 tiers & safety floor work" family guide */}
            <section className="rounded-[38px] border border-line-2 bg-card p-6 sm:p-8">
              <Eyebrow tone="muted">{tr("Understand the rules")}</Eyebrow>
              <h2 className="mt-3 font-display text-[clamp(28px,3.2vw,40px)] leading-none uppercase">
                {tr("How Nirixon chooses a tier.")}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
                {tr("Tap any tier below to see what triggers it and what families can do next.")}
              </p>

              <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Tier guide">
                {(["Typical", "Monitor", "Refer", "Safety"] as TierGuideKey[]).map((key) => {
                  const active = guideTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setGuideTab(key)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-full border px-4 py-2 text-[12px] font-bold transition-colors",
                        active
                          ? "border-ink bg-ink text-paper"
                          : "border-line-2 bg-card-2 text-ink-2 hover:border-ink/50 hover:text-ink",
                      )}
                    >
                      {key === "Safety" ? tr("Safety rule") : tr(key)}
                    </button>
                  );
                })}
              </div>

              <div key={guideTab} className="nrx-rise mt-4 rounded-[26px] border border-line-2 bg-card-2 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="size-3 rounded-full"
                      style={{ background: activeGuide.hex }}
                    />
                    <p className="font-display text-[24px] leading-none uppercase">
                      {activeGuide.title}
                    </p>
                  </div>
                  <Chip tone={activeGuide.tone}>{activeGuide.badge}</Chip>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
                  <b className="text-ink">{tr("When it applies:")}</b> {activeGuide.when}
                </p>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
                  <b className="text-ink">{tr("What to do:")}</b> {activeGuide.familyAction}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Btn size="xs" variant="light" onClick={() => go("training")}>
                    <BookOpen className="size-3.5" /> {tr("Open age guides")}
                  </Btn>
                  <Btn size="xs" variant="light" onClick={() => go("growth")}>
                    <Activity className="size-3.5" /> {tr("See growth chart")}
                  </Btn>
                </div>
              </div>
            </section>
          </div>
        </Reveal>
      </div>
    </Page>
  );
}
