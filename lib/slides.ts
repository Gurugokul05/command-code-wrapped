import type { Wrapped } from "./types";

export type SlideId =
  | "intro"
  | "activity"
  | "lines"
  | "languages"
  | "rhythm"
  | "projects"
  | "model"
  | "boss"
  | "taste"
  | "archetype"
  | "summary"
  | "promo";

export type Slide = { id: SlideId };

export type WrappedSlide = Slide & { index: number; total: number };

/**
 * Derive the ordered list of slides the user should see, dropping any slide
 * whose underlying data is null. This is the single source of truth for both
 * navigation and the progress bar. The final "promo" slide ("Run your own")
 * is always shown.
 */
export function deriveSlides(data: Wrapped): Slide[] {
  const slides: Slide[] = [{ id: "intro" }];

  const hasActivity =
    data.totals.sessions !== null ||
    data.totals.prompts !== null ||
    data.totals.activeHours !== null;
  if (hasActivity) slides.push({ id: "activity" });

  const hasLines = data.lines !== null || data.filesTouched !== null;
  if (hasLines) slides.push({ id: "lines" });

  if (data.topLanguages && data.topLanguages.length > 0) {
    slides.push({ id: "languages" });
  }

  const hasRhythm =
    data.busiestDay !== null ||
    (data.streak?.longest ?? null) !== null ||
    data.peakHour !== null;
  if (hasRhythm) slides.push({ id: "rhythm" });

  if (data.topProjects && data.topProjects.length > 0) {
    slides.push({ id: "projects" });
  }

  if (data.modelUsage && data.modelUsage.length > 0) {
    slides.push({ id: "model" });
  }

  if (data.biggestSession) {
    slides.push({ id: "boss" });
  }

  if (data.taste && data.taste.length > 0) {
    slides.push({ id: "taste" });
  }

  if (data.archetype) slides.push({ id: "archetype" });

  slides.push({ id: "summary" });
  slides.push({ id: "promo" });

  return slides;
}

/**
 * True when there is at least one substantive data slide beyond the always-on
 * intro, summary, and promo cards.
 */
export function hasAnyData(data: Wrapped): boolean {
  return deriveSlides(data).some(
    (s) => s.id !== "intro" && s.id !== "summary" && s.id !== "promo",
  );
}
