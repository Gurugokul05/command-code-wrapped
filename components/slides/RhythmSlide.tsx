"use client";

import { motion } from "framer-motion";

import { CountUp } from "../CountUp";
import { Reveal } from "../Reveal";
import { useReducedMotion } from "../ReducedMotion";
import { SlideShell } from "./SlideShell";
import { FlameSprite, PixelIcon } from "../pixel/PixelIcon";
import { WEEKDAYS, formatDate, formatHour, formatShortDate } from "@/lib/format";
import type { Wrapped } from "@/lib/types";
import { COLORS, PALETTES } from "@/lib/palettes";

export function RhythmSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.rhythm;
  const reduced = useReducedMotion();
  const busiest = data.busiestDay;
  const streak = data.streak;
  const weekday = data.weekday;
  const maxWeekday = weekday ? Math.max(1, ...weekday.counts) : 1;

  const isNight = data.peakHour !== null && (data.peakHour >= 20 || data.peakHour < 5);
  const peakIcon = isNight ? "moon" : "sun";

  return (
    <SlideShell palette={palette} index={index} total={total} title="Rhythm">
      <div className="space-y-5">
        <Reveal>
          <h2 className="pixel-h2 text-[#d8f3c8]">When the magic happened.</h2>
        </Reveal>

        {data.peakHour !== null && (
          <Reveal delay={0.08}>
            <div
              className="border-[3px] px-3 py-3"
              style={{ borderColor: palette.accent, boxShadow: "4px 4px 0 #000", background: "#0c120d" }}
            >
              <div className="flex items-center gap-3">
                <PixelIcon
                  name={peakIcon}
                  color={isNight ? COLORS.cyan : COLORS.amber}
                  size={30}
                  title={isNight ? "Night icon" : "Sun icon"}
                />
                <div className="min-w-0 flex-1">
                  <p className="pixel-label text-[#9fbf98]">Peak hour</p>
                  <p className="pixel-num text-[clamp(1.2rem,7vw,2rem)]" style={{ color: palette.accent }}>
                    {formatHour(data.peakHour)}
                  </p>
                </div>
              </div>
              {data.peakHourLabel && (
                <span
                  className="pixel-label mt-2 inline-block border-[3px] px-2 py-1"
                  style={{ borderColor: palette.accent2, color: palette.accent2 }}
                >
                  {data.peakHourLabel}
                </span>
              )}
            </div>
          </Reveal>
        )}

        <div className="grid grid-cols-2 gap-3">
          {busiest && (
            <Reveal delay={0.16}>
              <div
                className="h-full border-[3px] p-2"
                style={{ borderColor: palette.accent2, background: "#0c120d" }}
              >
                <p className="pixel-label text-[#9fbf98]">Busiest day</p>
                <p className="pixel-label mt-1 text-[#d8f3c8]">{formatDate(busiest.date)}</p>
                <p className="term-body mt-1 text-[#9fbf98]">
                  <CountUp value={busiest.count} accent={palette.accent2} ariaLabel={`${busiest.count} events`} /> events
                </p>
              </div>
            </Reveal>
          )}

          {streak?.longest != null && (
            <Reveal delay={0.24}>
              <div
                className="flex h-full items-center gap-2 border-[3px] p-2"
                style={{ borderColor: palette.accent, background: "#0c120d" }}
              >
                <FlameSprite color={COLORS.amber} size={30} />
                <div>
                  <p className="pixel-label text-[#9fbf98]">Streak</p>
                  <p className="pixel-num text-[clamp(1rem,5vw,1.5rem)]" style={{ color: palette.accent }}>
                    <CountUp value={streak.longest} accent={palette.accent} ariaLabel={`${streak.longest} days`} />d
                  </p>
                  {streak.start && streak.end && (
                    <p className="term-body text-[#9fbf98]">
                      {formatShortDate(streak.start)}–{formatShortDate(streak.end)}
                    </p>
                  )}
                </div>
              </div>
            </Reveal>
          )}
        </div>

        {weekday && (
          <Reveal delay={0.32}>
            <div aria-label="Activity by weekday">
              <p className="pixel-label mb-2 text-[#9fbf98]">Your week</p>
              <div className="flex items-end justify-between gap-1.5">
                {weekday.counts.map((count, i) => {
                  const blocks = Math.max(1, Math.round((count / maxWeekday) * 8));
                  return (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        className="flex w-full flex-col-reverse gap-[2px]"
                        role="img"
                        aria-label={`${WEEKDAYS[i]}: ${count} events`}
                      >
                        {Array.from({ length: 8 }, (_, b) => (
                          <motion.span
                            key={b}
                            className="w-full"
                            style={{
                              height: 4,
                              backgroundColor:
                                b < blocks ? palette.accent : "rgba(216,243,200,0.12)",
                            }}
                            initial={reduced ? false : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{
                              duration: 0.001,
                              delay: reduced ? 0 : 0.03 * i + b * 0.015,
                            }}
                          />
                        ))}
                      </div>
                      <span className="pixel-label text-[#7f9d79]">{WEEKDAYS[i][0]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Reveal>
        )}
      </div>
    </SlideShell>
  );
}
