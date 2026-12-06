"use client";

import { useCallback, useEffect, useState } from "react";

import { normalizeWrapped } from "@/lib/data";
import { hasAnyData } from "@/lib/slides";
import type { Wrapped } from "@/lib/types";

export type DataStatus = "loading" | "ready" | "needs-file" | "error";

export type WrappedData = {
  data: Wrapped | null;
  status: DataStatus;
  error: string | null;
  source: "remote" | "dropped" | null;
};

/**
 * Load `wrapped.json` at runtime from the site root. If it 404s (e.g. the CLI
 * served an instance without data), fall back to the "needs-file" state so the
 * UI can show the drop zone. Nothing here runs at build time.
 */
export function useWrappedData(): WrappedData & {
  loadFromJson: (raw: unknown, source: "dropped") => boolean;
} {
  const [state, setState] = useState<WrappedData>({
    data: null,
    status: "loading",
    error: null,
    source: null,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/wrapped.json", { cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) {
            setState({ data: null, status: "needs-file", error: null, source: null });
          }
          return;
        }
        const json: unknown = await res.json();
        const normalized = normalizeWrapped(json);
        if (cancelled) return;
        setState({
          data: normalized,
          status: "ready",
          error: null,
          source: "remote",
        });
      } catch {
        if (!cancelled) {
          setState({
            data: null,
            status: "needs-file",
            error: null,
            source: null,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadFromJson = useCallback((raw: unknown, source: "dropped") => {
    const normalized = normalizeWrapped(raw);
    if (!hasAnyData(normalized)) {
      setState({
        data: null,
        status: "error",
        error: "That file didn't contain any Recognized Wrapped data.",
        source,
      });
      return false;
    }
    setState({ data: normalized, status: "ready", error: null, source });
    return true;
  }, []);

  return { ...state, loadFromJson };
}
