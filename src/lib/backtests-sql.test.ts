import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { BACKTESTS_SQL } from "./backtests-sql";

it("matches the migration file", () => {
  expect(BACKTESTS_SQL).toBe(readFileSync("supabase/migrations/0003_backtests.sql", "utf8"));
});
