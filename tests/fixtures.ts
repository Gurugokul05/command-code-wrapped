import { mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

/** A minimal transcript line shape used by the fixtures. */
export type Line = Record<string, unknown>;

export function sessionRecord(cwd: string, timestamp: string): Line {
  return { type: "session", version: 3, id: "s", timestamp, cwd };
}

export function userMessage(timestamp: string, text: string): Line {
  return {
    type: "message",
    timestamp,
    message: { role: "user", content: [{ type: "text", text }] },
  };
}

export function toolResult(timestamp: string): Line {
  return {
    type: "message",
    timestamp,
    message: {
      role: "user",
      content: [{ type: "tool_result", tool_use_id: "x", content: [] }],
    },
  };
}

export function writeTool(
  timestamp: string,
  filePath: string,
  content: string,
): Line {
  return {
    type: "message",
    timestamp,
    message: {
      role: "assistant",
      content: [
        {
          type: "tool_use",
          id: "t",
          name: "write_file",
          input: { file_path: filePath, content },
        },
      ],
    },
  };
}

export function editTool(
  timestamp: string,
  filePath: string,
  oldStr: string,
  newStr: string,
): Line {
  return {
    type: "message",
    timestamp,
    message: {
      role: "assistant",
      content: [
        {
          type: "tool_use",
          id: "t",
          name: "edit_file",
          input: { file_path: filePath, old_string: oldStr, new_string: newStr },
        },
      ],
    },
  };
}

/**
 * Assistant message carrying `model` + `usage` (the real Command Code shape).
 * `id` is the message id used for usage dedupe.
 */
export function usageMessage(
  id: string,
  timestamp: string,
  model: string,
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
  },
): Line {
  return {
    type: "message",
    id,
    timestamp,
    model,
    message: { role: "assistant", content: [{ type: "text", text: "ok" }] },
    usage: {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cacheReadTokens: usage.cacheReadTokens ?? 0,
      cacheWriteTokens: usage.cacheWriteTokens ?? 0,
    },
  };
}

export async function writeTranscript(
  root: string,
  projectSlug: string,
  fileName: string,
  lines: Line[],
): Promise<string> {
  const dir = path.join(root, "projects", projectSlug);
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, fileName);
  await writeFile(file, lines.map((l) => JSON.stringify(l)).join("\n") + "\n", "utf8");
  return file;
}

export async function makeTempDir(prefix: string): Promise<string> {
  const dir = path.join(
    tmpdir(),
    `cc-wrapped-test-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
  await mkdir(dir, { recursive: true });
  return dir;
}

export async function cleanup(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
}
