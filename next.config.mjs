/** @type {import('next').NextConfig} */
const nextConfig = {
  // Fully static export: `next build` emits `out/` with an index.html the CLI
  // can serve from a temp directory next to the user's wrapped.json.
  output: "export",
  reactStrictMode: true,
  devIndicators: false,
  images: { unoptimized: true },
  // Emit `out/index.html` rather than `out/index` so any static server works.
  trailingSlash: true,
};

export default nextConfig;
