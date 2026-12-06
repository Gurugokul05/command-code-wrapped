import { WrappedApp } from "@/components/WrappedApp";

// The app is a fully client-rendered SPA so it can be statically exported and
// served by the CLI from any directory. Data is fetched at runtime from
// `/wrapped.json` (with a client-side drop-zone fallback), never at build time.
export default function Page() {
  return <WrappedApp />;
}
