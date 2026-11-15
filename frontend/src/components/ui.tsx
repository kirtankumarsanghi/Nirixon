import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Localize } from "../lib/localize";
import { cn } from "../utils/cn";

/* ------------------------------ hooks ------------------------------- */

export function useInView<T extends Element = HTMLDivElement>(threshold = 0.15) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={cn("reveal", seen && "in", className)} style={{ "--d": `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  );
}

export function CountUp({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1300,
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const [ref, seen] = useInView<HTMLSpanElement>(0.3);
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (!seen) return;
    let raf = 0;
    const start = from.current;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      const v = start + (value - start) * e;
      from.current = v;
      setN(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, value, duration]);
  return (
    <span ref={ref} className={className}>
      {prefix}
      {n.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/* ------------------------------ type -------------------------------- */

export function Eyebrow({
  index,
  children,
  tone = "rust",
  className,
}: {
  index?: string;
  children: ReactNode;
  tone?: "rust" | "peach" | "muted" | "paper";
  className?: string;
}) {
  const toneCls = { rust: "text-rust", peach: "text-peach", muted: "text-muted", paper: "text-paper/70" }[tone];
  return (
    <div className={cn("flex items-center gap-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em]", toneCls, className)}>
      {index && <span>[{index}]</span>}
      {index && <span className="h-px w-10 bg-current opacity-50" />}
      <span>{children}</span>
    </div>
  );
}

export function Display({
  children,
  className,
  as: Tag = "h2",
}: {
  children: ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3" | "div" | "p";
}) {
  // tailwind-merge treats `text-[clamp(...)]` as conflicting with `leading-*` and silently
  // drops it, which left headlines with huge line gaps. Add the default leading afterwards.
  const hasLeading = /(^|\s)leading-/.test(className ?? "");
  return (
    <Tag className={cn("font-display uppercase text-ink", className, !hasLeading && "leading-[0.93]")}>{children}</Tag>
  );
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("nrx-rise mx-auto w-full max-w-[1360px] px-4 pt-6 pb-36 sm:px-5 sm:pt-8 sm:pb-32 lg:px-8", className)}>
      <Localize>{children}</Localize>
    </div>
  );
}

/* ----------------------------- buttons ------------------------------ */

type BtnVariant = "dark" | "light" | "outline" | "peach" | "rust" | "ghostDark" | "soft";
type BtnSize = "lg" | "md" | "sm" | "xs";

const BTN_V: Record<BtnVariant, string> = {
  dark: "bg-ink text-paper hover:bg-night-3 shadow-[0_10px_22px_-12px_rgba(31,20,9,0.85)]",
  light: "bg-card text-ink border border-line hover:bg-white",
  outline: "border border-ink/25 text-ink hover:bg-ink hover:text-paper",
  peach: "bg-peach text-night hover:bg-[#f3a07a]",
  rust: "bg-rust text-white hover:bg-[#a34419]",
  ghostDark: "border border-white/20 text-paper hover:bg-white/10",
  soft: "bg-sand/70 text-ink-2 hover:bg-sand",
};
const BTN_S: Record<BtnSize, string> = {
  lg: "px-7 py-3.5 text-[14px]",
  md: "px-5 py-2.5 text-[13px]",
  sm: "px-4 py-2 text-[12px]",
  xs: "px-3 py-1.5 text-[11px]",
};

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: BtnSize;
}

export function Btn({ variant = "dark", size = "md", className, type = "button", ...p }: BtnProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40",
        BTN_V[variant],
        BTN_S[size],
        className
      )}
      {...p}
    />
  );
}

export function CtaPill({
  children,
  onClick,
  tone = "dark",
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group inline-flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-5 text-[13px] font-bold whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97]",
        tone === "dark" ? "bg-ink text-paper shadow-[0_16px_30px_-14px_rgba(31,20,9,0.85)]" : "bg-paper text-ink",
        className
      )}
    >
      {children}
      <span className="grid size-9 place-items-center rounded-full bg-rust text-white transition-transform duration-300 group-hover:rotate-45">
        <ArrowUpRight className="size-4" />
      </span>
    </button>
  );
}

/* ------------------------------ chips ------------------------------- */

const CHIP_DOT: Record<string, string> = {
  moss: "#8fbf5a",
  amber: "#e8b13a",
  brick: "#ee6a4f",
  lilac: "#c79ad0",
  sea: "#5aa6c4",
  sand: "#b8a06d",
  night: "#fff4dc",
  rust: "#ea8f63",
};

export function Chip({
  tone = "sand",
  children,
  className,
}: {
  tone?: keyof typeof CHIP_DOT;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap",
        className
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: CHIP_DOT[tone] }} aria-hidden="true" />
      {children}
    </span>
  );
}

/* ----------------------------- marquee ------------------------------ */

export function Marquee({ items, speed = 38, dark = false }: { items: string[]; speed?: number; dark?: boolean }) {
  const row = (
    <div className="flex shrink-0 items-center gap-8 pr-8 sm:gap-12 sm:pr-12" aria-hidden>
      {items.map((t, i) => (
        <span key={i} className="flex items-center gap-8 sm:gap-12">
          <span
            className={cn(
              "font-display text-[44px] uppercase leading-none whitespace-nowrap sm:text-[68px]",
              i % 2 === 0 ? (dark ? "text-paper" : "text-ink") : dark ? "text-outline-light" : "text-outline"
            )}
          >
            {t}
          </span>
          <span className="text-[26px] text-rust">✦</span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="overflow-hidden" role="presentation">
      <div className="flex w-max" style={{ animation: `nrx-marquee ${speed}s linear infinite` }}>
        {row}
        {row}
      </div>
    </div>
  );
}

/* ----------------------------- tier dot ----------------------------- */

export function GlowDot({ hex, glow, size = 64 }: { hex: string; glow: string; size?: number }) {
  return (
    <span
      className="nrx-glow relative inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, background: hex, ["--glow" as string]: glow }}
    >
      <span className="absolute inset-0 rounded-full bg-white/20" style={{ clipPath: "ellipse(60% 40% at 35% 25%)" }} />
    </span>
  );
}
