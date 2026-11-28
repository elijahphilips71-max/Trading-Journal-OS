import Link from "next/link";
import type { DayBanner } from "@/lib/market/today";

const TONE = {
  bad: { color: "var(--loss)", bg: "#22121A", border: "#5C2629", sign: "✕" },
  warn: { color: "var(--warning)", bg: "#1E1A10", border: "#5A4718", sign: "!" },
};

/** Top-of-home warning for holidays, half days and big US news. All times are UK time. */
export function DayBannerCard({ banner, dayLabel }: { banner: DayBanner; dayLabel: string }) {
  const t = TONE[banner.tone];
  return (
    <section
      role="status"
      aria-label={`${dayLabel}: ${banner.title}`}
      style={{ border: `1px solid ${t.border}`, background: t.bg, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex flex-none items-center justify-center font-bold"
          style={{ width: 32, height: 32, borderRadius: 999, border: `2px solid ${t.color}`, color: t.color, fontSize: 16 }}
        >
          {t.sign}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="lbl">{dayLabel.toUpperCase()}</span>
          <span className="font-bold" style={{ color: t.color, fontSize: 20, lineHeight: 1.2 }}>
            {banner.title}
          </span>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {banner.reasons.map((r) => (
          <li key={r.label} className="flex gap-3" style={{ lineHeight: 1.45 }}>
            <span className="num w-[52px] flex-none font-bold" style={{ color: "var(--text)" }}>
              {r.ukTime ?? "All day"}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">{r.label}</span>
              <span className="muted text-[13px]">{r.explain}</span>
              <span className="text-[12px] font-semibold" style={{ color: t.color }}>
                Moves: {r.markets}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div className="row flex-wrap gap-2">
        <span className="text-[13px]" style={{ lineHeight: 1.45 }}>
          {banner.tone === "bad"
            ? "Your plan: no new trades. You can still manage trades you already have open."
            : banner.title.startsWith("No ")
              ? "The other markets are fine. Only take A+ setups."
              : "Only take A+ setups, and don't open a new trade just before the early close."}
          {banner.reasons.some((r) => r.ukTime) && <span className="muted"> Times are UK time.</span>}
        </span>
        <Link className="btn sec" style={{ minHeight: 44, fontSize: 14 }} href="/playbook?tab=today">
          See the day
        </Link>
      </div>
    </section>
  );
}
