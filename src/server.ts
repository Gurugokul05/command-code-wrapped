import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";

import type { Wrapped } from "../lib/types";

export type ServeOptions = {
  /** Directory containing the static UI (index.html, assets, …). */
  root: string;
  /** Data to serve at `/wrapped.json`. */
  wrapped: Wrapped;
  /** Preferred port; falls forward to the next free port if taken. */
  port: number;
  host?: string;
};

export type ServeResult = {
  server: Server;
  url: string;
  port: number;
};

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

function contentType(file: string): string {
  return MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}

/** Resolve a URL pathname to a file inside `root`, preventing traversal. */
function safeResolve(root: string, pathname: string): string | null {
  const decoded = decodeURIComponent(pathname.split("?")[0]);
  const rel = decoded.replace(/^\/+/, "");
  const target = path.resolve(root, rel);
  const rootResolved = path.resolve(root);
  if (target !== rootResolved && !target.startsWith(rootResolved + path.sep)) {
    return null;
  }
  if (existsSync(target) && statSync(target).isDirectory()) {
    const idx = path.join(target, "index.html");
    return existsSync(idx) ? idx : null;
  }
  return target;
}

/**
 * Serve the prebuilt static UI plus a generated `/wrapped.json` on localhost.
 * Only binds to the loopback interface. Falls forward across a few ports if the
 * requested one is busy.
 */
export async function serve(options: ServeOptions): Promise<ServeResult> {
  const host = options.host ?? "127.0.0.1";
  const dataJson = JSON.stringify(options.wrapped);

  const server = createServer((req, res) => {
    const pathname = req.url ?? "/";

    if (pathname === "/wrapped.json" || pathname.startsWith("/wrapped.json?")) {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(dataJson);
      return;
    }

    let filePath = safeResolve(options.root, pathname === "/" ? "/index.html" : pathname);

    // SPA fallback: unknown non-asset paths render index.html.
    if (!filePath || !existsSync(filePath)) {
      const isAsset = /\.[a-z0-9]+$/i.test(pathname);
      if (isAsset) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      filePath = path.join(options.root, "index.html");
    }

    if (!existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    res.writeHead(200, { "Content-Type": contentType(filePath) });
    createReadStream(filePath)
      .on("error", () => {
        res.destroy();
      })
      .pipe(res);
  });

  const port = await listenWithFallback(server, options.port, host);
  const url = `http://${host}:${port}/`;
  return { server, url, port };
}

function listenWithFallback(
  server: Server,
  startPort: number,
  host: string,
): Promise<number> {
  return new Promise((resolve, reject) => {
    let attempt = 0;
    const maxAttempts = 20;

    const tryListen = (port: number) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.removeListener("error", onError);
        if (err.code === "EADDRINUSE" && attempt < maxAttempts) {
          attempt += 1;
          // Prefer sequential ports, then fall back to an ephemeral port.
          tryListen(port + 1 <= 65535 ? port + 1 : 0);
          return;
        }
        reject(err);
      };
      server.once("error", onError);
      server.listen(port, host, () => {
        server.removeListener("error", onError);
        const addr = server.address();
        if (addr && typeof addr === "object") resolve(addr.port);
        else resolve(port);
      });
    };

    tryListen(startPort);
  });
}
