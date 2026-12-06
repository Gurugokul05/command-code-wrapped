"use client";

import { useCallback, useRef, useState } from "react";

import { PixelButton } from "./pixel/PixelButton";
import { PixelIcon } from "./pixel/PixelIcon";
import { StarField } from "./pixel/StarField";
import { COLORS } from "@/lib/palettes";

type Props = {
  onLoad: (raw: unknown) => boolean;
  error?: string | null;
};

/**
 * Fallback screen shown when no `wrapped.json` is available at runtime. Parses
 * the dropped/selected file entirely client-side — the file never leaves the
 * browser.
 */
export function DropZone({ onLoad, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const readFile = useCallback(
    async (file: File) => {
      setLocalError(null);
      try {
        const text = await file.text();
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch {
          setLocalError("That file isn't valid JSON.");
          return;
        }
        const ok = onLoad(parsed);
        if (!ok) setLocalError("That file didn't contain any Wrapped data.");
      } catch {
        setLocalError("Couldn't read that file.");
      }
    },
    [onLoad],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) void readFile(file);
    },
    [readFile],
  );

  const shown = localError ?? error ?? null;

  return (
    <main className="relative mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col items-center justify-center overflow-hidden bg-[#070b08] px-5 text-center">
      <StarField color={COLORS.green} seed={9} count={48} />
      <div className="relative z-10 flex w-full flex-col items-center">
        <PixelIcon name="terminal" color={COLORS.green} size={40} />
        <p className="pixel-label mt-3 text-[#4ade80]">Command Code Wrapped</p>
        <h1 className="pixel-h2 mt-3 text-[#d8f3c8]">Drop your wrapped.json here</h1>
        <p className="term-body mt-3 max-w-xs text-[#9fbf98]">
          This page has no data — it only ever shows the wrap you give it. Build
          yours from your own Command Code sessions with{" "}
          <code className="border-[2px] border-[#4ade80] px-1 text-[#4ade80]">
            npx command-code-wrapped --out wrapped.json
          </code>{" "}
          then drop the resulting file below.
        </p>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className="mt-6 flex w-full flex-col items-center justify-center border-[3px] border-dashed px-5 py-8"
          style={{
            borderColor: dragging ? COLORS.green : "#2a3a2c",
            background: dragging ? "rgba(74,222,128,0.1)" : "#0c120d",
          }}
        >
          <PixelIcon name="diamond" color={dragging ? COLORS.green : COLORS.paper} size={32} />
          <p className="pixel-label mt-3 text-[#d8f3c8]">Drag &amp; drop wrapped.json</p>
          <p className="pixel-label mt-1 text-[#6f8c6a]">or</p>
          <div className="mt-2">
            <PixelButton variant="solid" accent={COLORS.green} onClick={() => inputRef.current?.click()}>
              Choose a file
            </PixelButton>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
            }}
          />
        </div>

        {shown && (
          <p role="alert" className="pixel-label mt-4 text-[#ff5252]">
            {shown}
          </p>
        )}
        <p className="pixel-label mt-6 text-[#6f8c6a]">
          Parsed in your browser. Nothing is uploaded.
        </p>
      </div>
    </main>
  );
}
