import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  GraduationCap,
  HeartHandshake,
  Home as HomeIcon,
  Lightbulb,
  MapPin,
  MessageCircleHeart,
  PhoneCall,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { MiniQuiz } from "../components/MiniQuiz";
import { OversightHero } from "../components/OversightHero";
import { Photo } from "../components/Photo";
import { Btn, Chip, CtaPill, Display, Eyebrow, Page, Reveal } from "../components/ui";
import {
  DOMAINS,
  MODULE_A_DOMAINS,
  MODULE_B_DOMAINS,
  domainStatus,
  evaluate,
} from "../lib/model";
import { PARENT_QUIZ, PARENT_STAGES, PARENT_TIPS, type ParentStage } from "../lib/roleTrainingContent";
import { useT } from "../lib/useT";
import { PHOTO } from "../photos";
import { useApp } from "../store";
import { cn } from "../utils/cn";

type Mode = "learn" | "quiz";

const QUIZ_STORAGE_KEY = "nirixon-parent-training";

function stageForAgeMonths(ageMonths: number | undefined): ParentStage["id"] {
  if (typeof ageMonths !== "number") return PARENT_STAGES[0].id;
  if (ageMonths < 12) return "baby";
  if (ageMonths < 36) return "toddler";
  if (ageMonths < 60) return "preschool";
  return "school";
}

function readBestQuizScore(): number {
  try {
    return Number(window.localStorage.getItem(QUIZ_STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function StageBlock({
  icon,
  badge,
  badgeTone,
  title,
  subtitle,
  items,
  tone,
  interactive,
  checkedMap,
  onToggleItem,
  footer,
}: {
  icon: React.ReactNode;
  badge: string;
  badgeTone: "moss" | "rust" | "brick" | "night" | "sand";
  title: string;
  subtitle: string;
  items: string[];
  tone: "moss" | "sand" | "night";
  interactive?: boolean;
  checkedMap?: Record<string, boolean>;
  onToggleItem?: (item: string) => void;
  footer?: React.ReactNode;
}) {
  const isNight = tone === "night";
  const wrapperCls = {
    moss: "border border-moss/20 bg-moss-bg text-ink",
    sand: "border border-line-2 bg-sand/70 text-ink",
    night: "border border-white/10 bg-night text-paper",
  }[tone];

  return (
    <div className={cn("rounded-[32px] p-6 sm:p-7", wrapperCls)}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 text-[14px] font-bold">
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full",
              isNight ? "bg-white/10 text-peach" : "bg-card text-ink",
            )}
          >
            {icon}
          </span>
          <div>
            <span>{title}</span>
            <span className={cn("block text-[11.5px] font-normal", isNight ? "text-paper/60" : "text-ink-2")}>
              {subtitle}
            </span>
          </div>
        </div>
        <Chip tone={badgeTone}>{badge}</Chip>
      </div>

      <ul className="mt-5 space-y-2.5 text-[13.5px] leading-relaxed">
        {items.map((item, idx) => {
          const checked = Boolean(checkedMap?.[item]);
          if (interactive && onToggleItem) {
            return (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => onToggleItem(item)}
                  aria-pressed={checked}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-all",
                    checked
                      ? "border-moss bg-card text-ink shadow-sm"
                      : "border-ink/10 bg-card/65 text-ink hover:bg-card",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold transition-colors",
                      checked ? "border-moss bg-moss text-white" : "border-ink/25 text-ink/50",
                    )}
                  >
                    {checked ? <Check className="size-3" /> : idx + 1}
                  </span>
                  <span className="flex-1 font-medium">{item}</span>
                </button>
              </li>
            );
          }

          return (
            <li
              key={item}
              className={cn(
                "flex items-start gap-3 rounded-2xl px-4 py-3",
                isNight ? "bg-white/[0.06] text-paper/90" : "bg-card/75 text-ink",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold",
                  isNight ? "bg-[#ee6a4f]/25 text-peach" : "bg-sand text-ink-2",
                )}
              >
                {idx + 1}
              </span>
              <span className="flex-1">{item}</span>
            </li>
          );
        })}
      </ul>

      {footer && <div className="mt-5">{footer}</div>}
    </div>
  );
}

export function ParentTraining() {
  const { checkIns, go } = useApp();
  const tr = useT();
  const latest = checkIns[0];
  const recommendedStageId = stageForAgeMonths(latest?.ageMonths);

  const [mode, setMode] = useState<Mode>("learn");
  const [stageId, setStageId] = useState<string>(() => recommendedStageId || PARENT_STAGES[0].id);
  const [seenMilestones, setSeenMilestones] = useState<Record<string, boolean>>({});

  const stage = PARENT_STAGES.find((s) => s.id === stageId) ?? PARENT_STAGES[0];
  const stageIndex = PARENT_STAGES.findIndex((s) => s.id === stage.id);
  const matchedStage = PARENT_STAGES.find((s) => s.id === recommendedStageId) ?? PARENT_STAGES[0];

  // Connect stage to developmental domains (Module B for school age, Module A for early years)
  const stageDomains = stage.id === "school" ? MODULE_B_DOMAINS : MODULE_A_DOMAINS;
  const latestEval = latest ? evaluate(latest.scores, latest.regression) : null;
  const defaultDomain =
    latestEval && stageDomains.includes(latestEval.lowest) ? latestEval.lowest : stageDomains[0];
  const [selectedDomain, setSelectedDomain] = useState<string>(defaultDomain);
  const activeDomain = stageDomains.includes(selectedDomain) ? selectedDomain : stageDomains[0];
  const domainMeta = DOMAINS[activeDomain];
  const latestDomainScore = latest?.scores?.[activeDomain];
  const latestDomainSt = typeof latestDomainScore === "number" ? domainStatus(latestDomainScore) : null;

  const bestQuiz = readBestQuizScore();
  const checkedInStageCount = stage.look.filter((item) => seenMilestones[item]).length;

  const toggleMilestone = (item: string) => {
    setSeenMilestones((prev) => ({ ...prev, [item]: !prev[item] }));
  };

  return (
    <Page>
      {/* ============================ header ============================ */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow>{tr("Learn · simple guides for families")}</Eyebrow>
          <Display as="h1" className="mt-5 text-[clamp(44px,6.4vw,92px)]">
            {tr("Grow together.")}
            <br />
            <span className="text-sea">{tr("Small steps daily.")}</span>
          </Display>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {latest && (
            <button
              type="button"
              onClick={() => {
                setMode("learn");
                setStageId(recommendedStageId);
              }}
              className="flex items-center gap-3 rounded-full border border-line-2 bg-card py-2 pr-5 pl-2 text-left transition-colors hover:border-ink/50"
            >
              <span className="grid size-11 place-items-center rounded-full bg-sea font-display text-[20px] text-white">
                {latest.child[0]?.toUpperCase() ?? "A"}
              </span>
              <span className="leading-tight">
                <span className="block text-[14px] font-bold">{latest.child}</span>
                <span className="block text-[11.5px] text-muted">
                  {latest.ageMonths} months · {matchedStage.label} stage
                </span>
              </span>
            </button>
          )}

          <div className="flex rounded-full border border-line-2 bg-card p-1" role="group" aria-label="Learning mode">
            {([
              ["learn", "Guides"],
              ["quiz", "Quick quiz"],
            ] as [Mode, string][]).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                aria-pressed={mode === value}
                className={cn(
                  "rounded-full px-5 py-2.5 text-[12px] font-bold transition-colors",
                  mode === value ? "bg-ink text-paper" : "text-ink-2 hover:text-ink",
                )}
              >
                {tr(label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-5 max-w-[640px] text-[15px] leading-relaxed text-ink-2">
        {tr("Pick your child’s age to see what to look for, what to try at home, and when to talk to your health worker.")}
      </p>

      {/* ============================ hero summary band ============================ */}
      <OversightHero
        className="mt-10"
        pct={bestQuiz > 0 ? bestQuiz : Math.round(((stageIndex + 1) / PARENT_STAGES.length) * 100)}
        ringLabel={bestQuiz > 0 ? tr("Best quiz score") : tr("Stage guide")}
        ringSub={
          bestQuiz > 0
            ? tr("Saved on this device · retake anytime")
            : tr("Viewing {stage} ({ages})", { stage: stage.label, ages: stage.ages })
        }
        tiles={[
          {
            label: latest ? `${latest.child}’s stage` : tr("Current stage"),
            value: matchedStage.label,
            helper: `${matchedStage.ages}${latest ? ` · ${latest.ageMonths} mo` : ""}`,
            color: "#ea8f63",
            icon: <Sparkles className="size-4" />,
            valueClass: "text-[clamp(26px,2.8vw,40px)] uppercase",
            active: mode === "learn" && stage.id === matchedStage.id,
            onClick: () => {
              setMode("learn");
              setStageId(matchedStage.id);
            },
          },
          {
            label: tr("Age stages"),
            value: String(PARENT_STAGES.length),
            helper: tr("0–12m through 5–12y"),
            color: "#7cc1dc",
            icon: <BookOpen className="size-4" />,
            active: mode === "learn",
            onClick: () => setMode("learn"),
          },
          {
            label: tr("Play areas"),
            value: String(stageDomains.length),
            helper: stage.id === "school" ? tr("Module B school-age areas") : tr("Module A early-years areas"),
            color: "#8fbf5a",
            icon: <Lightbulb className="size-4" />,
          },
          {
            label: tr("Quick quiz"),
            value: `${PARENT_QUIZ.length} Qs`,
            helper: bestQuiz > 0 ? `Best score ${bestQuiz}%` : tr("Test what you learned"),
            color: "#c79ad0",
            icon: <GraduationCap className="size-4" />,
            active: mode === "quiz",
            onClick: () => setMode("quiz"),
          },
        ]}
        segments={PARENT_STAGES.map((s, idx) => ({
          label: `${s.label} (${s.ages})`,
          hex: ["#ea8f63", "#7cc1dc", "#8fbf5a", "#c79ad0"][idx % 4],
          n: 1,
          display: s.id === stage.id ? "Active" : s.ages,
        }))}
      />

      <Reveal className="mt-8">
        {mode === "learn" ? (
          <div className="space-y-6">
            {/* ============================ stage selector cards ============================ */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Child age">
              {PARENT_STAGES.map((s, idx) => {
                const on = s.id === stage.id;
                const isChildStage = Boolean(latest && s.id === recommendedStageId);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStageId(s.id)}
                    aria-pressed={on}
                    className={cn(
                      "group relative overflow-hidden rounded-[28px] border p-5 text-left transition-all duration-300 hover:-translate-y-0.5",
                      on
                        ? "border-ink bg-ink text-paper shadow-[0_24px_40px_-24px_rgba(31,20,9,0.9)]"
                        : "border-line-2 bg-card text-ink hover:border-ink/50 hover:bg-card-2",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "font-mono text-[10px] font-semibold tracking-[0.18em] uppercase",
                          on ? "text-peach" : "text-muted",
                        )}
                      >
                        0{idx + 1} · {s.ages}
                      </span>
                      {isChildStage && (
                        <Chip tone={on ? "night" : "sea"}>
                          {latest?.child ?? "Matched"}
                        </Chip>
                      )}
                    </div>
                    <p className="mt-2.5 font-display text-[clamp(26px,2.6vw,34px)] leading-none uppercase">
                      {s.label}
                    </p>
                    <p
                      className={cn(
                        "mt-2 line-clamp-2 text-[12px] leading-relaxed",
                        on ? "text-paper/70" : "text-ink-2",
                      )}
                    >
                      {s.intro}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* ============================ stage photo + 3 blocks ============================ */}
            <div key={stage.id} className="nrx-rise grid items-stretch gap-4 lg:grid-cols-[0.92fr_1.08fr]">
              <div className="flex flex-col justify-between overflow-hidden rounded-[44px] bg-night text-paper">
                <div className="relative min-h-[340px] flex-1">
                  <Photo
                    src={
                      stage.id === "school"
                        ? PHOTO.school
                        : `${import.meta.env.BASE_URL}training/stage-${stage.id}.jpg`
                    }
                    alt={`${stage.label} learning and playing`}
                    wrapperClassName="absolute inset-0"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-night via-night/45 to-night/10" />
                  <div className="relative flex h-full min-h-[340px] flex-col justify-between p-7 sm:p-9">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Chip tone="night">
                        Stage 0{stageIndex + 1} · {stage.ages}
                      </Chip>
                      {latest && stage.id === recommendedStageId && (
                        <Chip tone="rust">{latest.child}’s age group</Chip>
                      )}
                    </div>

                    <div className="pt-20">
                      <p className="font-mono text-[10.5px] tracking-[0.2em] text-peach uppercase">
                        {stage.ages}
                      </p>
                      <p className="mt-2 font-display text-[clamp(38px,4.5vw,58px)] leading-[0.92] uppercase">
                        {stage.label}
                      </p>
                      <p className="mt-3 max-w-[460px] text-[14px] leading-relaxed text-paper/85">
                        {stage.intro}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/10 p-6 sm:px-9">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.18em] text-paper/55 uppercase">
                        {tr("Milestone checklist")}
                      </p>
                      <p className="mt-1 text-[13px] text-paper/80">
                        {checkedInStageCount} of {stage.look.length} milestones ticked on this screen
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <CtaPill tone="light" onClick={() => go("checkin")}>
                        {tr("Start check-in")}
                      </CtaPill>
                      <Btn variant="ghostDark" size="sm" onClick={() => setMode("quiz")}>
                        {tr("Take quiz")} <ArrowRight className="size-3.5" />
                      </Btn>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-4">
                <StageBlock
                  icon={<Eye className="size-4" />}
                  badge="Milestones · tap what you see"
                  badgeTone="moss"
                  title="What you may see"
                  subtitle={`Everyday signs many children show around ${stage.ages}`}
                  items={stage.look}
                  tone="moss"
                  interactive
                  checkedMap={seenMilestones}
                  onToggleItem={toggleMilestone}
                />
                <StageBlock
                  icon={<HomeIcon className="size-4" />}
                  badge="5 min daily play"
                  badgeTone="rust"
                  title="Try at home"
                  subtitle="No special toys needed — follow your child’s lead"
                  items={stage.tryAtHome}
                  tone="sand"
                />
                <StageBlock
                  icon={<MessageCircleHeart className="size-4" />}
                  badge="When to check in"
                  badgeTone="brick"
                  title="Talk to your health worker if"
                  subtitle="Early support helps — never wait if a skill is lost"
                  items={stage.talk}
                  tone="night"
                  footer={
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                      <span className="text-[12px] text-paper/65">
                        {tr("Noticed one of these? Talk to your ASHA worker or nearest DEIC.")}
                      </span>
                      <Btn variant="peach" size="sm" onClick={() => go("help")}>
                        <MapPin className="size-3.5" /> {tr("Find nearby support")}
                      </Btn>
                    </div>
                  }
                />
              </div>
            </div>

            {/* ============================ domain activity explorer ============================ */}
            <section className="rounded-[36px] border border-line-2 bg-card p-6 sm:p-9">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <Eyebrow tone="muted">
                    {stage.id === "school"
                      ? tr("School-age areas · Module B")
                      : tr("Early-years areas · Module A")}
                  </Eyebrow>
                  <Display as="h2" className="mt-3 text-[clamp(32px,4vw,52px)]">
                    {tr("Play ideas by developmental area.")}
                  </Display>
                </div>
                {latestEval && stageDomains.includes(latestEval.lowest) && (
                  <Chip tone="amber">
                    Focus area for {latest.child}: {DOMAINS[latestEval.lowest]?.label}
                  </Chip>
                )}
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {stageDomains.map((key) => {
                  const active = key === activeDomain;
                  const isFocus = latestEval?.lowest === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDomain(key)}
                      aria-pressed={active}
                      className={cn(
                        "flex items-center gap-2 rounded-full border px-4 py-2.5 text-[12.5px] font-bold transition-all",
                        active
                          ? "border-ink bg-ink text-paper"
                          : "border-line-2 bg-card-2 text-ink-2 hover:border-ink/50 hover:text-ink",
                      )}
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{ background: DOMAINS[key]?.color }}
                      />
                      <span>{DOMAINS[key]?.label ?? key}</span>
                      {isFocus && (
                        <Chip tone="rust" className="text-[9px]">
                          {tr("Focus")}
                        </Chip>
                      )}
                    </button>
                  );
                })}
              </div>

              {domainMeta && (
                <div key={activeDomain} className="nrx-rise mt-5 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
                  <div className="rounded-[28px] border border-line-2 bg-card-2 p-6 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-semibold tracking-[0.18em] text-muted uppercase">
                        {domainMeta.plain}
                      </span>
                      {latestDomainSt && (
                        <Chip tone={latestDomainSt.tone}>
                          {latest.child}: {latestDomainSt.label}
                        </Chip>
                      )}
                    </div>
                    <h3 className="mt-3 font-display text-[clamp(32px,3.8vw,48px)] leading-none uppercase">
                      {domainMeta.label}
                    </h3>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">{domainMeta.blurb}</p>
                    <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
                      {tr("Every check-in looks at how this area works alongside the others — one slow week does not define your child.")}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-[28px] bg-rust p-6 text-white sm:p-7">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Lightbulb className="size-6" />
                        <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-white/85 uppercase">
                          {tr("Try at home this week")}
                        </span>
                      </div>
                      <p className="mt-4 font-display text-[clamp(24px,2.6vw,34px)] leading-[1.06] uppercase">
                        {domainMeta.activity}
                      </p>
                    </div>
                    <p className="mt-5 text-[12px] text-white/90">
                      {tr("Five minutes is plenty. Follow your child’s lead and stop if they are tired.")}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* ============================ family principles ============================ */}
            <div className="grid gap-4 md:grid-cols-3">
              {PARENT_TIPS.map((tip, i) => (
                <div
                  key={tip.title}
                  className="flex flex-col justify-between rounded-[32px] border border-line-2 bg-card p-6 sm:p-7"
                >
                  <div>
                    <Eyebrow index={`0${i + 1}`} tone="muted">
                      {tr("Family guide")}
                    </Eyebrow>
                    <p className="mt-4 text-[16px] font-bold">{tip.title}</p>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{tip.text}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* ============================ emergency helpline bar ============================ */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[32px] bg-night p-6 text-paper sm:px-8">
              <div className="flex items-start gap-3.5">
                <ShieldAlert className="mt-0.5 size-5 shrink-0 text-[#ee6a4f]" />
                <div>
                  <p className="text-[13px] font-semibold text-paper">
                    In an emergency or if your child talks about self-harm: Tele-MANAS 14416, CHILDLINE 1098, or 112.
                  </p>
                  <p className="mt-1 text-[12px] text-paper/65">
                    {tr("Free, confidential 24×7 support across India. You can also check in on your own wellbeing anytime.")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="tel:14416"
                  className="inline-flex items-center gap-1.5 rounded-full bg-peach px-4 py-2 text-[12px] font-bold text-night"
                >
                  <PhoneCall className="size-3.5" /> Tele-MANAS 14416
                </a>
                <a
                  href="tel:1098"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-[12px] font-bold text-paper hover:bg-white/10"
                >
                  <PhoneCall className="size-3.5" /> CHILDLINE 1098
                </a>
                <Btn variant="ghostDark" size="sm" onClick={() => go("wellbeing")}>
                  <HeartHandshake className="size-3.5" /> {tr("Your wellbeing")}
                </Btn>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[1.08fr_0.92fr]">
            <MiniQuiz questions={PARENT_QUIZ} storageKey={QUIZ_STORAGE_KEY} tone="warm" />

            <div className="rounded-[40px] bg-night p-7 text-paper sm:p-9">
              <Sparkles className="size-7 text-peach" />
              <p className="mt-5 font-display text-[clamp(34px,4vw,54px)] leading-[0.95] uppercase">
                {tr("What every family should remember.")}
              </p>
              <ul className="mt-6 space-y-3.5 text-[13.5px] leading-relaxed text-paper/80">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-peach" />
                  <span>
                    <b className="text-paper">{tr("Lost skills matter immediately:")}</b>{" "}
                    {tr("If your child stops saying words or doing things they used to do, talk to your health worker right away.")}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-peach" />
                  <span>
                    <b className="text-paper">{tr("Your voice beats any screen:")}</b>{" "}
                    {tr("Talking, singing, naming everyday objects and taking turns build language and attention.")}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-peach" />
                  <span>
                    <b className="text-paper">{tr("Screening is a guide, not a label:")}</b>{" "}
                    {tr("It helps you and your health worker decide whether to keep watching at home or visit a doctor.")}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-peach" />
                  <span>
                    <b className="text-paper">{tr("Urgent emotional safety:")}</b>{" "}
                    {tr("If a child talks about wanting to disappear or self-harm, stay close and call Tele-MANAS 14416 or 1098.")}
                  </span>
                </li>
              </ul>

              <div className="mt-8 flex flex-wrap gap-2.5 border-t border-white/10 pt-6">
                <Btn variant="peach" size="sm" onClick={() => setMode("learn")}>
                  <BookOpen className="size-3.5" /> {tr("Back to age guides")}
                </Btn>
                <Btn variant="ghostDark" size="sm" onClick={() => go("checkin")}>
                  {tr("Start check-in")} <ArrowRight className="size-3.5" />
                </Btn>
              </div>
            </div>
          </div>
        )}
      </Reveal>
    </Page>
  );
}
