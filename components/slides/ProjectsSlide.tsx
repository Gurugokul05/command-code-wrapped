"use client";

import { motion } from "framer-motion";

import { CountUp } from "../CountUp";
import { Reveal } from "../Reveal";
import { useReducedMotion } from "../ReducedMotion";
import { SlideShell } from "./SlideShell";
import { PixelIcon } from "../pixel/PixelIcon";
import type { Wrapped } from "@/lib/types";
import { COLORS, PALETTES } from "@/lib/palettes";

export function ProjectsSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.projects;
  const reduced = useReducedMotion();
  const projects = (data.topProjects ?? []).slice(0, 3);
  const rankColors = [COLORS.cyan, COLORS.amber, COLORS.pink];

  return (
    <SlideShell palette={palette} index={index} total={total} title="Projects">
      <div className="space-y-5">
        <Reveal>
          <h2 className="pixel-h2 text-[#d8f3c8]">Your top projects.</h2>
        </Reveal>

        <ol className="space-y-3">
          {projects.map((project, i) => (
            <motion.li
              key={project.name}
              className="flex items-center gap-3 border-[3px] px-3 py-3"
              style={{
                borderColor: rankColors[i],
                boxShadow: "4px 4px 0 #000",
                background: "#0c120d",
              }}
              initial={reduced ? false : { opacity: 0, x: -24 }}
              animate={
                reduced
                  ? undefined
                  : { opacity: 1, x: [-24, 4, 0] }
              }
              transition={{
                duration: 0.3,
                delay: 0.12 + i * 0.14,
                times: [0, 0.7, 1],
                ease: "linear",
              }}
            >
              <span
                className="pixel-num flex h-9 w-9 flex-none items-center justify-center border-[3px] text-sm"
                style={{ borderColor: rankColors[i], color: rankColors[i] }}
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="pixel-label break-anywhere text-[#d8f3c8]" style={{ overflowWrap: "anywhere" }}>
                  {project.name}
                </p>
                <p className="term-body text-[#9fbf98]">
                  <CountUp
                    value={project.count}
                    accent={rankColors[i]}
                    ariaLabel={`${project.count} sessions`}
                  />{" "}
                  sessions
                </p>
              </div>
              {i === 0 && <PixelIcon name="trophy" color={COLORS.yellow} size={26} title="Top project trophy" />}
            </motion.li>
          ))}
        </ol>
      </div>
    </SlideShell>
  );
}
