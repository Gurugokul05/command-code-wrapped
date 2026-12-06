"use client";

import { motion, type PanInfo } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ReducedMotionProvider, useReducedMotion } from "./ReducedMotion";
import { deriveSlides } from "@/lib/slides";
import type { SlideId } from "@/lib/slides";
import type { Wrapped } from "@/lib/types";
import { anonymizeWrapped } from "@/lib/anonymize";
import { COLORS, PALETTES } from "@/lib/palettes";
import { ShareControls } from "./ShareControls";
import { PixelProgress } from "./pixel/PixelProgress";
import { PixelButton } from "./pixel/PixelButton";
import { BlockWipe } from "./pixel/BlockWipe";
import { StarField } from "./pixel/StarField";

import { IntroSlide } from "./slides/IntroSlide";
import { ActivitySlide } from "./slides/ActivitySlide";
import { LinesSlide } from "./slides/LinesSlide";
import { LanguagesSlide } from "./slides/LanguagesSlide";
import { RhythmSlide } from "./slides/RhythmSlide";
import { ProjectsSlide } from "./slides/ProjectsSlide";
import { TasteSlide } from "./slides/TasteSlide";
import { ArchetypeSlide } from "./slides/ArchetypeSlide";
import { ModelSlide } from "./slides/ModelSlide";
import { BossSlide } from "./slides/BossSlide";
import { SummaryCard } from "./slides/SummaryCard";
import { PromoSlide } from "./slides/PromoSlide";

const SLIDE_TITLES: Record<SlideId, string> = {
  intro: "Intro",
  activity: "Activity",
  lines: "Diff",
  languages: "Languages",
  rhythm: "Rhythm",
  projects: "Projects",
  model: "Loadout",
  boss: "Boss",
  taste: "Taste",
  archetype: "Archetype",
  summary: "Summary",
  promo: "Run your own",
};

export function Story({ data }: { data: Wrapped }) {
  return (
    <ReducedMotionProvider>
      <StoryInner data={data} />
    </ReducedMotionProvider>
  );
}

function StoryInner({ data }: { data: Wrapped }) {
  const reduced = useReducedMotion();
  const [anonymize, setAnonymize] = useState(false);

  const view = useMemo(
    () => (anonymize ? anonymizeWrapped(data) : data),
    [anonymize, data],
  );

  const slides = useMemo(() => deriveSlides(view), [view]);
  const [active, setActive] = useState(0);
  const total = slides.length;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const m = window.location.hash.match(/^#slide-(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n)) setActive(Math.max(0, Math.min(total - 1, n - 1)));
    }
  }, [total]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const target = `#slide-${active + 1}`;
    if (window.location.hash !== target) {
      window.history.replaceState(null, "", target);
    }
  }, [active]);

  useEffect(() => {
    setActive((c) => Math.min(c, Math.max(0, total - 1)));
  }, [total]);

  const next = useCallback(() => setActive((c) => Math.min(total - 1, c + 1)), [total]);
  const prev = useCallback(() => setActive((c) => Math.max(0, c - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        prev();
      } else if (e.key === "Home") {
        e.preventDefault();
        setActive(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setActive(total - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, total]);

  const onDragEnd = useCallback(
    (_: unknown, info: PanInfo) => {
      const threshold = 60;
      if (info.offset.x < -threshold || info.velocity.x < -350) next();
      else if (info.offset.x > threshold || info.velocity.x > 350) prev();
    },
    [next, prev],
  );

  const current = slides[active];
  const palette = PALETTES[current?.id ?? "intro"];

  const renderSlide = (id: SlideId) => {
    const idx = slides.findIndex((s) => s.id === id);
    const common = { data: view, index: idx, total };
    switch (id) {
      case "intro":
        return <IntroSlide {...common} />;
      case "activity":
        return <ActivitySlide {...common} />;
      case "lines":
        return <LinesSlide {...common} />;
      case "languages":
        return <LanguagesSlide {...common} />;
      case "rhythm":
        return <RhythmSlide {...common} />;
      case "projects":
        return <ProjectsSlide {...common} />;
      case "model":
        return <ModelSlide {...common} />;
      case "boss":
        return <BossSlide {...common} />;
      case "taste":
        return <TasteSlide {...common} />;
      case "archetype":
        return <ArchetypeSlide {...common} />;
      case "summary":
        return <SummaryCard data={view} index={idx} total={total} variant="story" />;
      case "promo":
        return <PromoSlide index={idx} total={total} />;
      default:
        return null;
    }
  };

  const anonymizeToggle = (
    <PixelButton
      role="switch"
      aria-checked={anonymize}
      onClick={() => setAnonymize((v) => !v)}
      aria-label="Anonymize project names"
      variant={anonymize ? "solid" : "outline"}
      accent={anonymize ? COLORS.green : COLORS.paper}
      className="!px-2 !py-1 !text-[9px]"
    >
      {anonymize ? "◼ ANON ON" : "◻ ANON OFF"}
    </PixelButton>
  );

  return (
    <main
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#070b08] px-0 py-0 md:px-6 md:py-6"
      aria-roledescription="carousel"
      aria-label={`Command Code Wrapped ${view.meta.year}`}
    >
      {/* Desktop ambient backdrop: star field + dither corners. Never a void. */}
      <div className="pointer-events-none fixed inset-0 hidden md:block" aria-hidden="true">
        <StarField color={COLORS.green} seed={21} count={70} />
        <div className="checker absolute inset-0 opacity-30" />
      </div>

      {/* Arcade cabinet frame (desktop) wrapping the phone-sized screen. */}
      <div className="relative z-10 flex w-full max-w-[1180px] items-center justify-center gap-8">
        {/* Left side: keyboard hints (desktop only) */}
        <aside className="hidden w-40 shrink-0 flex-col gap-3 lg:flex" aria-hidden="true">
          <p className="pixel-label text-[#4ade80]">CONTROLS</p>
          <Hint keys="[←] [→]" label="Move" />
          <Hint keys="[SPACE]" label="Next" />
          <Hint keys="[HOME]" label="Restart" />
          <p className="pixel-label mt-4 text-[#6f8c6a]">CMD_ARCADE v1.0</p>
        </aside>

        {/* The screen: cabinet bezel + 9:16 card */}
        <div
          className="relative w-full md:w-auto md:border-[6px]"
          style={{
            borderColor: "#1b2a1d",
            background: "#0c120d",
            boxShadow:
              "0 0 0 3px #000, 8px 8px 0 0 #000, inset 0 0 0 3px #24372a",
            padding: 0,
          }}
        >
          {/* Top bezel label bar (desktop) */}
          <div className="hidden items-center justify-between border-b-[3px] border-[#24372a] px-3 py-1.5 md:flex">
            <span className="pixel-label text-[#4ade80]">● REC</span>
            <span className="pixel-label text-[#6f8c6a]">
              WRAPPED_{view.meta.year}
            </span>
            <span className="pixel-label text-[#6f8c6a]">CRT-1</span>
          </div>

          {/* Screen */}
          <div
            className="scanlines relative mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col overflow-hidden md:h-[min(84vh,760px)] md:max-h-[760px] md:w-[430px]"
            style={{ backgroundColor: palette.base }}
          >
            {/* Header row: progress + anonymize */}
            <div className="relative z-30 flex items-center gap-2 px-3 pb-1 pt-2">
              <div className="flex-1">
                <PixelProgress total={total} active={active} accent={palette.accent} />
              </div>
              {anonymizeToggle}
            </div>

            {/* Slide area */}
            <div
              className="relative flex-1"
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest("button, a, [role='button'], input, textarea")) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left;
                if (x < rect.width * 0.28) prev();
                else next();
              }}
            >
              <BlockWipe trigger={active} accent={palette.accent}>
                <motion.section
                  key={current?.id ?? "empty"}
                  className="absolute inset-0"
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`Slide ${active + 1} of ${total}: ${
                    SLIDE_TITLES[current?.id ?? "intro"]
                  }`}
                  tabIndex={0}
                  drag={reduced ? false : "x"}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={onDragEnd}
                  initial={reduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reduced ? 0 : 0.12, ease: "linear" }}
                >
                  {current ? renderSlide(current.id) : null}
                </motion.section>
              </BlockWipe>
            </div>

            {/* Bottom controls */}
            <div className="relative z-30 border-t-[3px] px-3 pb-3 pt-2" style={{ borderColor: "#24372a", background: "#0c120d" }}>
              {current?.id === "summary" ? (
                <ShareControls data={view} />
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <PixelButton
                    onClick={prev}
                    disabled={active === 0}
                    aria-label="Previous slide"
                    variant="outline"
                    accent={COLORS.paper}
                  >
                    &lt; Back
                  </PixelButton>
                  <span className="pixel-label text-[#6f8c6a]">
                    {active + 1}/{total}
                  </span>
                  <PixelButton
                    onClick={next}
                    disabled={active === total - 1}
                    aria-label="Next slide"
                    variant="solid"
                    accent={palette.accent}
                  >
                    Next &gt;
                  </PixelButton>
                </div>
              )}
            </div>
          </div>

          {/* Bottom bezel: dither strip (desktop) */}
          <div className="dither hidden h-3 md:block" style={{ color: palette.accent }} />
        </div>

        {/* Right side: current-slide accent panel (desktop) */}
        <aside className="hidden w-40 shrink-0 flex-col gap-2 lg:flex" aria-hidden="true">
          <p className="pixel-label" style={{ color: palette.accent }}>
            NOW PLAYING
          </p>
          <p className="pixel-label text-[#d8f3c8]">
            {SLIDE_TITLES[current?.id ?? "intro"]}
          </p>
          <div className="mt-2 flex flex-col gap-1">
            {slides.map((s, i) => (
              <span
                key={s.id}
                className="h-1.5 w-full"
                style={{
                  backgroundColor: i === active ? palette.accent : "#24372a",
                }}
              />
            ))}
          </div>
          <p className="pixel-label mt-4 text-[#6f8c6a]">100% LOCAL · NO NET</p>
        </aside>
      </div>
    </main>
  );
}

function Hint({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="flex flex-col gap-1 border-[2px] border-[#24372a] px-2 py-1.5">
      <span className="pixel-label text-[#d8f3c8]">{keys}</span>
      <span className="pixel-label text-[#6f8c6a]">{label}</span>
    </div>
  );
}
