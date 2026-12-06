import { spawn } from "node:child_process";

/**
 * Open a URL in the user's default browser, cross-platform. Returns true if a
 * launcher was spawned. Never throws — the caller can always print the URL.
 */
export function openBrowser(url: string): boolean {
  try {
    const platform = process.platform;
    if (platform === "darwin") {
      spawn("open", [url], { stdio: "ignore", detached: true }).unref();
      return true;
    }
    if (platform === "win32") {
      // `start` is a cmd builtin; the empty title arg avoids quoting issues
      // when the URL contains `&`.
      spawn("cmd", ["/c", "start", "", url], {
        stdio: "ignore",
        detached: true,
        windowsVerbatimArguments: true,
      }).unref();
      return true;
    }
    // Linux / other: try xdg-open, then gio.
    const child = spawn("xdg-open", [url], {
      stdio: "ignore",
      detached: true,
    });
    child.on("error", () => {
      spawn("gio", ["open", url], { stdio: "ignore", detached: true }).unref();
    });
    child.unref();
    return true;
  } catch {
    return false;
  }
}
