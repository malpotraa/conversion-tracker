"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { CircleAlert, CircleCheck, Download, FileUp, Upload } from "lucide-react";
import { api, ApiError } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/bits";

type ImportResult = {
  rows: number;
  clientsCreated: number;
  conversionsCreated: number;
  conversionsUpdated: number;
  warnings: string[];
  platformColumnsDetected: string[];
  dryRun: boolean;
};

export default function ImportPage() {
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    const text = await file.text();
    setCsv(text);
    setFileName(file.name);
    setDone(null);
    setBusy(true);
    try {
      const r = await api<ImportResult>("/api/import", {
        method: "POST",
        body: JSON.stringify({ csv: text, dryRun: true }),
      });
      setPreview(r);
    } catch (e) {
      setPreview(null);
      setCsv(null);
      toast.error(e instanceof ApiError ? e.message : "Could not read that CSV.");
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!csv) return;
    setBusy(true);
    try {
      const r = await api<ImportResult>("/api/import", {
        method: "POST",
        body: JSON.stringify({ csv, dryRun: false }),
      });
      setDone(r);
      setPreview(null);
      setCsv(null);
      toast.success("Import complete", {
        description: `${r.clientsCreated} clients created, ${r.conversionsCreated} conversions created, ${r.conversionsUpdated} updated.`,
      });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  const result = done ?? preview;

  return (
    <div className="max-w-3xl">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mb-6"
      >
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-tight">Import / Export</h1>
        <p className="mt-1 text-[14px] text-muted">
          Bring the old sheet in, or take everything out. Imports are safe to re-run — existing conversions are
          updated, never duplicated.
        </p>
      </motion.div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Import */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files[0];
              if (f) handleFile(f);
            }}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all duration-300",
              dragOver
                ? "scale-[1.02] border-accent bg-accent-dim"
                : "border-edge-strong bg-surface/50 hover:border-accent/40 hover:bg-raised/40"
            )}
          >
            <motion.span
              animate={dragOver ? { y: [-2, -8, -2] } : {}}
              transition={{ repeat: Infinity, duration: 1 }}
              className="grid h-12 w-12 place-items-center rounded-xl bg-accent-dim text-accent"
            >
              <Upload size={20} />
            </motion.span>
            <div>
              <p className="font-display text-[15px] font-semibold">
                {fileName ? fileName : "Drop the sheet CSV here"}
              </p>
              <p className="mt-1 text-[12.5px] text-muted">or click to choose a file</p>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
          </div>

          <details className="mt-3 rounded-xl border border-edge bg-surface/50 px-4 py-3 text-[12.5px] text-muted">
            <summary className="cursor-pointer font-medium text-ink">Expected columns</summary>
            <p className="mt-2 leading-relaxed">
              Required: <code className="font-mono text-ink">client</code>,{" "}
              <code className="font-mono text-ink">canonical_name</code>. Optional:{" "}
              <code className="font-mono text-ink">client_type</code>,{" "}
              <code className="font-mono text-ink">account_lead</code>,{" "}
              <code className="font-mono text-ink">is_primary</code>,{" "}
              <code className="font-mono text-ink">in_meta_bundle</code>,{" "}
              <code className="font-mono text-ink">notes</code>, and one column per platform:{" "}
              <code className="font-mono text-ink">meta_name</code>,{" "}
              <code className="font-mono text-ink">google_ads_name</code>,{" "}
              <code className="font-mono text-ink">ga4_name</code>,{" "}
              <code className="font-mono text-ink">linkedin_name</code>,{" "}
              <code className="font-mono text-ink">x_name</code>,{" "}
              <code className="font-mono text-ink">callrail_name</code>. A client automatically gets a platform
              added when a name exists in that column.
            </p>
          </details>
        </motion.section>

        {/* Export */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-edge bg-surface/50 px-6 py-12 text-center"
        >
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-success-dim text-success">
            <Download size={20} />
          </span>
          <div>
            <p className="font-display text-[15px] font-semibold">Export everything</p>
            <p className="mt-1 max-w-60 text-[12.5px] leading-relaxed text-muted">
              One CSV, one row per conversion, one column per platform — the sheet, but always current.
            </p>
          </div>
          <a href="/api/export" download>
            <Button variant="subtle">
              <FileUp size={14} />
              Download CSV
            </Button>
          </a>
        </motion.section>
      </div>

      {/* Result / preview panel */}
      {busy && !result && (
        <div className="mt-6 flex items-center justify-center gap-3 rounded-2xl border border-edge bg-surface/50 py-8 text-muted">
          <Spinner /> Reading CSV…
        </div>
      )}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 rounded-2xl border border-edge bg-surface/60 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-display text-[15px] font-semibold">
              {done ? (
                <>
                  <CircleCheck size={16} className="text-success" /> Import complete
                </>
              ) : (
                <>
                  <FileUp size={16} className="text-accent" /> Preview — nothing written yet
                </>
              )}
            </p>
            {preview && (
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setPreview(null);
                    setCsv(null);
                    setFileName("");
                  }}
                >
                  Cancel
                </Button>
                <Button variant="primary" onClick={commit} disabled={busy}>
                  {busy && <Spinner className="text-[#1a0d08]" />}
                  Import {result.rows} rows
                </Button>
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="rows" value={result.rows} />
            <Stat label="clients created" value={result.clientsCreated} />
            <Stat label="convs created" value={result.conversionsCreated} />
            <Stat label="convs updated" value={result.conversionsUpdated} />
          </div>

          {result.platformColumnsDetected.length > 0 && (
            <p className="mt-3 text-[12.5px] text-muted">
              Platform columns detected: {result.platformColumnsDetected.join(", ")}
            </p>
          )}

          {result.warnings.length > 0 && (
            <div className="mt-4 rounded-xl border border-warning/25 bg-warning-dim p-3.5">
              <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-warning">
                <CircleAlert size={13} />
                {result.warnings.length} warning{result.warnings.length > 1 ? "s" : ""}
              </p>
              <ul className="max-h-40 space-y-1 overflow-y-auto text-[12px] leading-relaxed text-warning/90">
                {result.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-edge bg-raised/50 px-3.5 py-2.5">
      <p className="font-display text-xl font-bold tabular-nums text-ink">{value}</p>
      <p className="text-[10.5px] font-medium uppercase tracking-wider text-faint">{label}</p>
    </div>
  );
}
