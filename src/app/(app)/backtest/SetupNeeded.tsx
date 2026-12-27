"use client";

import { useState } from "react";
import { BACKTESTS_SQL } from "@/lib/backtests-sql";

/** Shown until the backtests table exists. */
export function SetupNeeded({ editorUrl }: { editorUrl: string }) {
  const [copied, setCopied] = useState(false);
  const [show, setShow] = useState(false);
  return (
    <div className="card">
      <span className="h2">One quick step first</span>
      <span className="muted" style={{ lineHeight: 1.5 }}>
        Backtests need their own space in your database, so they stay out of your real stats. You only do this once.
      </span>
      <ol className="list" style={{ listStyle: "decimal" }}>
        <li>Press Copy code.</li>
        <li>Open Supabase, paste it into the empty box and press Run. It should say “Success”.</li>
        <li>Come back here and refresh the page.</li>
      </ol>
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          className="btn pri"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(BACKTESTS_SQL);
              setCopied(true);
            } catch {
              setShow(true);
            }
          }}
        >
          {copied ? "Copied" : "Copy code"}
        </button>
        <a className="btn sec" href={editorUrl} target="_blank" rel="noreferrer">
          Open Supabase
        </a>
      </div>
      {show && (
        <div className="field">
          <label htmlFor="sql">Copy was blocked. Select all of this and copy it.</label>
          <textarea id="sql" readOnly value={BACKTESTS_SQL} rows={8} onFocus={(e) => e.target.select()} />
        </div>
      )}
    </div>
  );
}
