import { requireOnboarded } from "@/lib/data";
import { listSetups, listTrades } from "@/lib/journal";
import { eventsOn } from "@/lib/market/events";
import { ukClock } from "@/lib/market/time";
import { dayBanner } from "@/lib/market/today";
import { londonDay, weeklyTrades } from "@/lib/maths";
import { planDay } from "@/lib/playbook";
import { HomeView } from "./HomeView";

const dayName = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));

export default async function HomePage() {
  const { supabase, profile } = await requireOnboarded();
  const [trades, setups, pat] = await Promise.all([
    listTrades(supabase),
    listSetups(supabase),
    supabase.from("ai_patterns").select("bullets").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const bullets = (pat.data?.bullets as { title: string; detail: string }[] | undefined) ?? [];

  // Today, or the next trading day once the US market has shut (21:00 UK) or at the weekend.
  const now = new Date();
  const today = londonDay(now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "numeric", hourCycle: "h23" }).format(now));
  const day = planDay(today, hour);
  const banner = dayBanner(day, eventsOn(day), ukClock);
  const dayLabel = day === today ? `Today · ${dayName(day)}` : `Next trading day · ${dayName(day)}`;

  return (
    <HomeView
      profile={profile}
      trades={trades}
      setups={setups}
      now={now}
      pattern={bullets[0] ?? null}
      banner={banner ? { banner, dayLabel } : null}
      week={weeklyTrades(trades, now)}
    />
  );
}
