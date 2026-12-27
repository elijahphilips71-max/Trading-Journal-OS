"use server";

import { revalidatePath } from "next/cache";
import { backtestsMissing, getBacktest } from "@/lib/backtests";
import { requireOnboarded } from "@/lib/data";
import { MAX_BACKTEST_R, londonDay, round } from "@/lib/maths";
import { BIASES, type Bias } from "@/lib/types";

export type BacktestInput = {
  market: string;
  chartDate: string | null;
  bias: Bias | null;
  /** Null = no trade. */
  r: number | null;
  rulesFollowed: boolean | null;
  lesson: string;
  screenshotPath: string | null;
};

export type BacktestActionResult = { ok: true } | { ok: false; error: string };

const fail = (error: string): BacktestActionResult => ({ ok: false, error });

function toRow(input: BacktestInput, userId: string): { row: Record<string, unknown> } | { error: string } {
  const market = String(input.market ?? "").trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, "").slice(0, 12);
  if (!market) return { error: "Pick a market." };
  if (input.r != null && !(Number.isFinite(input.r) && Math.abs(input.r) <= MAX_BACKTEST_R)) {
    return { error: `The result should be a number of R between −${MAX_BACKTEST_R} and +${MAX_BACKTEST_R}.` };
  }
  const day = input.chartDate || null;
  if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day > londonDay(new Date()))) {
    return { error: "The chart date can't be in the future." };
  }
  if (input.lesson.length > 2000) return { error: "That lesson is too long." };
  const path = input.screenshotPath;
  if (path && (!path.startsWith(`${userId}/backtests/`) || path.includes(".."))) return { error: "That screenshot doesn't belong to you." };
  return {
    row: {
      market,
      chart_date: day,
      bias: input.bias && BIASES.includes(input.bias) ? input.bias : null,
      r_multiple: input.r == null ? null : round(input.r, 2),
      rules_followed: typeof input.rulesFollowed === "boolean" ? input.rulesFollowed : null,
      lesson: input.lesson.trim() || null,
      screenshot_path: path,
    },
  };
}

function revalidate() {
  revalidatePath("/backtest", "layout");
}

export async function createBacktest(input: BacktestInput): Promise<BacktestActionResult> {
  const { supabase, userId } = await requireOnboarded();
  const made = toRow(input, userId);
  if ("error" in made) return fail(made.error);
  const { error } = await supabase.from("backtests").insert(made.row);
  if (backtestsMissing(error)) return fail("Backtests aren't set up yet. Open the Backtest page and follow the one-off step.");
  if (error) return fail("Couldn't save the backtest. Check your connection and try again.");
  revalidate();
  return { ok: true };
}

export async function updateBacktest(id: string, input: BacktestInput): Promise<BacktestActionResult> {
  const { supabase, userId } = await requireOnboarded();
  const made = toRow(input, userId);
  if ("error" in made) return fail(made.error);
  const old = await getBacktest(supabase, id);
  if (!old) return fail("Backtest not found.");
  const { error } = await supabase.from("backtests").update(made.row).eq("id", id);
  if (error) return fail("Couldn't save your changes. Try again.");
  if (old.screenshot_path && old.screenshot_path !== input.screenshotPath) {
    await supabase.storage.from("screenshots").remove([old.screenshot_path]);
  }
  revalidate();
  return { ok: true };
}

export async function deleteBacktest(id: string): Promise<BacktestActionResult> {
  const { supabase } = await requireOnboarded();
  const old = await getBacktest(supabase, id);
  if (!old) return fail("Backtest not found.");
  const { error } = await supabase.from("backtests").delete().eq("id", id);
  if (error) return fail("Couldn't delete the backtest. Try again.");
  if (old.screenshot_path) await supabase.storage.from("screenshots").remove([old.screenshot_path]);
  revalidate();
  return { ok: true };
}
