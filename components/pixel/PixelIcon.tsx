"use client";

import { useReducedMotion } from "../ReducedMotion";

/**
 * 8-bit icons rendered from a boolean pixel grid. Each character maps to one
 * cell; `#` = filled with the given color. This keeps icons crisp at any size
 * and avoids any rounded/vector look.
 */
type Grid = string[];

/** Scale a grid string[] into a <rect>-per-pixel SVG. */
function PixelArt({
  grid,
  color,
  size = 48,
  className,
  title,
}: {
  grid: Grid;
  color: string;
  size?: number;
  className?: string;
  title?: string;
}) {
  const rows = grid.length;
  const cols = Math.max(...grid.map((r) => r.length));
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${cols} ${rows}`}
      className={className}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ imageRendering: "pixelated" }}
    >
      {grid.flatMap((row, y) =>
        row.split("").map((ch, x) =>
          ch === "#" ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} />
          ) : null,
        ),
      )}
    </svg>
  );
}

const GRIDS = {
  trophy: [
    "..#####..",
    ".#.....#.",
    "#..###..#",
    "#..###..#",
    ".#.....#.",
    "..#####..",
    "....#....",
    "...###...",
    "..#####..",
  ],
  flame: [
    "....#....",
    "...###...",
    "..##.##..",
    ".#.###.#.",
    ".#.#####.",
    ".##.####.",
    "..######.",
    "...####..",
    "....##...",
  ],
  moon: [
    "...####..",
    "..##..##.",
    ".##.....#",
    ".##......",
    ".##......",
    ".##.....#",
    "..##..##.",
    "...####..",
        ],
  sun: [
    "#...#...#",
    ".#.....#.",
    "..#####..",
    ".##...##.",
    "..#...#..",
    ".##...##.",
    "..#####..",
    ".#.....#.",
    "#...#...#",
  ],
  star: [
    "....#....",
    "....#....",
    "...###...",
    "#########",
    "...###...",
    "....#....",
    "....#....",
  ],
  bolt: [
    "....##...",
    "...#.....",
    "..#......",
    ".#####...",
    "....#....",
    "...#.....",
    "..#......",
  ],
  terminal: [
    "#########",
    "#.......#",
    "#.#.....#",
    "#..#....#",
    "#.#.....#",
    "#.....#.#",
    "#.......#",
    "#########",
  ],
  cart: [
    "##.......",
    ".#######.",
    ".#.....#.",
    ".#.....#.",
    ".#######.",
    "..#####..",
    "..#...#..",
  ],
  diamond: [
    "...###...",
    "..#####..",
    ".#######.",
    "#########",
    ".#######.",
    "..#####..",
    "...###...",
  ],
  heart: [
    ".##...##.",
    "####.####",
    "#########",
    "#########",
    ".#######.",
    "..#####..",
    "...###...",
    "....#....",
  ],
  chip: [
    "#.#.#.#.#",
    ".........",
    ".#######.",
    "#.#...#.#",
    "#.......#",
    "#.#...#.#",
    ".#######.",
    ".........",
    "#.#.#.#.#",
  ],
  skull: [
    ".#######.",
    "#########",
    "##.###.##",
    "##.###.##",
    "#########",
    ".#######.",
    ".#.#.#.#.",
    ".#######.",
  ],
  // --- Archetype icons ---
  rocket: [
    "....#....",
    "...###...",
    "...###...",
    "..#####..",
    "..#.#.#..",
    "..#####..",
    "...#.#...",
    "..#...#..",
    ".#.....#.",
  ],
  hammer: [
    "..#####..",
    ".#######.",
    ".##...##.",
    "..#...#..",
    "...#.#...",
    "....#....",
    "....#....",
    "....#....",
    "....#....",
  ],
  cartBox: [
    "#########",
    "#.......#",
    "#.##.##.#",
    "#.##.##.#",
    "#.......#",
    "#.......#",
    "#########",
    "..#...#..",
    ".#.....#.",
  ],
  compass: [
    "...###...",
    "..#...#..",
    ".#..#..#.",
    "#...#...#",
    "#...#...#",
    ".#..#..#.",
    "..#...#..",
    "...###...",
    "....#....",
  ],
  blueprint: [
    "#########",
    "#.......#",
    "#.#####.#",
    "#.#...#.#",
    "#.#...#.#",
    "#.#####.#",
    "#.......#",
    "#.......#",
    "#########",
  ],
  magnifier: [
    "..###....",
    ".#...#...",
    "#.....#..",
    "#.....#..",
    ".#...#...",
    "..###....",
    ".....###.",
    "......##.",
    ".......#.",
  ],
  speed: [
    "....#....",
    "...##....",
    "..##.....",
    ".######..",
    "#######..",
    "..#####..",
    "....###..",
    ".....##..",
    ".....#...",
  ],
  globe: [
    "..#####..",
    ".#.....#.",
    "#..#....#",
    "#..#....#",
    "#.......#",
    "#..#....#",
    ".#..#..#.",
    "..#####..",
    "....#....",
  ],
  target: [
    "..#####..",
    ".#.....#.",
    "#..#.#..#",
    "#...#...#",
    "#..#.#..#",
    "#.....#.#",
    ".#.....#.",
    "..#####..",
    "....#....",
  ],
  // --- Extra icons ---
  tea: [
    "..#####..",
    ".#.....#.",
    "#.....#.#",
    "#.....#.#",
    ".#...#..#",
    "..###...#",
    "....#####",
    ".........",
    "...###...",
  ],
  check: [
    ".......##",
    "......##.",
    ".....##..",
    "##..##...",
    ".##.#....",
    "..##.....",
    ".........",
    ".........",
    ".........",
  ],
  cake: [
    "..#####..",
    "..#####..",
    ".#.#.#.#.",
    "#########",
    "#.......#",
    "#.......#",
    "#########",
    "..#...#..",
    ".........",
  ],
  wave: [
    ".........",
    "#........",
    "##...#...",
    ".###..#..",
    "...####..",
    ".....##..",
    ".........",
    ".........",
    ".........",
  ],
  scribe: [
    "..######.",
    "..#....#.",
    "..#....#.",
    "..#....#.",
    "..#....#.",
    "..######.",
    "....#....",
    "...##....",
    "..#......",
  ],
} satisfies Record<string, Grid>;

export type IconName = keyof typeof GRIDS;

export function PixelIcon({
  name,
  color,
  size = 40,
  title,
  className,
}: {
  name: IconName;
  color: string;
  size?: number;
  title?: string;
  className?: string;
}) {
  return (
    <PixelArt
      grid={GRIDS[name]}
      color={color}
      size={size}
      title={title}
      className={className}
    />
  );
}

/** Multi-frame sprite for the streak flame; cycles 3 frames with steps(). */
export function FlameSprite({ color, size = 44 }: { color: string; size?: number }) {
  const reduced = useReducedMotion();
  return (
    <span
      className="inline-block"
      style={{
        animation: reduced ? undefined : "px-flame 0.6s steps(1, end) infinite",
        transformOrigin: "bottom center",
      }}
      aria-hidden="true"
    >
      <PixelArt grid={GRIDS.flame} color={color} size={size} />
    </span>
  );
}
