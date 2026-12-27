import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Backtest } from "./types";

/** Postgres / Supabase codes that mean 0003_backtests.sql hasn't been run yet. */
const NOT_SET_UP = ["42P01", "PGRST205", "42501"];

export function backtestsMissing(error: { code?: string } | null) {
  return !!error?.code && NOT_SET_UP.includes(error.code);
}

function toBacktest(row: Record<string, unknown>): Backtest {
  // Postgres numeric columns can arrive as strings.
  return { ...row, r_multiple: row.r_multiple == null ? null : Number(row.r_multiple) } as Backtest;
}

/** Newest first. Null when the backtests table hasn't been created yet. */
export async function listBacktests(supabase: SupabaseClient): Promise<Backtest[] | null> {
  const { data, error } = await supabase.from("backtests").select("*").order("created_at", { ascending: false });
  if (backtestsMissing(error)) return null;
  if (error) throw error;
  return (data ?? []).map(toBacktest);
}

export async function getBacktest(supabase: SupabaseClient, id: string): Promise<Backtest | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await supabase.from("backtests").select("*").eq("id", id).maybeSingle();
  if (error && !backtestsMissing(error)) throw error;
  return data ? toBacktest(data) : null;
}

/** A short-lived link to a screenshot in the private bucket. */
export async function screenshotUrl(supabase: SupabaseClient, path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("screenshots").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}
