"use client";

import { Story } from "@/components/Story";
import { DropZone } from "@/components/DropZone";
import { StarField } from "@/components/pixel/StarField";
import { useWrappedData } from "@/lib/useWrappedData";
import { hasAnyData } from "@/lib/slides";
import { COLORS } from "@/lib/palettes";

export function WrappedApp() {
  const { data, status, error, source, loadFromJson } = useWrappedData();

  if (status === "loading") {
    return (
      <main
        className="relative mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col items-center justify-center overflow-hidden bg-[#070b08]"
        aria-busy="true"
        aria-label="Loading your wrapped data"
      >
        <StarField color={COLORS.green} seed={3} count={40} />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <p className="pixel-h2 text-[#4ade80]">LOADING</p>
          <div className="flex gap-1">
            {Array.from({ length: 6 }, (_, i) => (
              <span
                key={i}
                className="h-3 w-3 bg-[#4ade80]"
                style={{ animation: `px-blink 0.9s steps(1,end) ${i * 0.12}s infinite` }}
              />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (status === "needs-file" || (status === "error" && !data)) {
    return <DropZone onLoad={(raw) => loadFromJson(raw, "dropped")} error={error} />;
  }

  if (!data || !hasAnyData(data)) {
    return (
      <main className="relative mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col items-center justify-center overflow-hidden bg-[#070b08] px-6 text-center">
        <StarField color={COLORS.amber} seed={11} count={40} />
        <div className="relative z-10 flex flex-col items-center">
          <p className="pixel-label text-[#ffb000]">Command Code Wrapped</p>
          <h1 className="pixel-h2 mt-3 text-[#d8f3c8]">Nothing to wrap yet</h1>
          <p className="term-body mt-3 max-w-xs text-[#9fbf98]">
            No sessions were found for this year. Try a different year, or
            generate a wrap with{" "}
            <code className="border-[2px] border-[#4ade80] px-1 text-[#4ade80]">
              npx command-code-wrapped
            </code>
            .
          </p>
        </div>
      </main>
    );
  }

  return (
    <>
      <Story data={data} />
      {source === "dropped" && (
        <div className="pointer-events-none fixed bottom-2 left-1/2 z-50 -translate-x-1/2 border-[2px] border-[#4ade80] bg-[#070b08] px-2 py-1">
          <span className="pixel-label text-[#4ade80]">LOADED FROM FILE</span>
        </div>
      )}
    </>
  );
}
