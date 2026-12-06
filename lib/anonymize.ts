import type { Wrapped } from "./types";

/**
 * Replace project names with stable "Project #N" labels, numbered by the
 * order they appear in `topProjects` (already sorted by session count).
 * Used by both the CLI (`--anonymize`) and the in-app toggle, so the mapping
 * is identical across slides, exports, and share text.
 *
 * Also anonymizes `biggestSession.project`: if that project isn't among the
 * top projects, it still gets a stable label so no real name leaks.
 */
export function anonymizeWrapped(data: Wrapped): Wrapped {
  const projects = data.topProjects;

  const map = new Map<string, string>();
  projects?.forEach((p, i) => {
    if (!map.has(p.name)) map.set(p.name, `Project #${i + 1}`);
  });

  const label = (name: string): string => {
    const existing = map.get(name);
    if (existing) return existing;
    const next = `Project #${map.size + 1}`;
    map.set(name, next);
    return next;
  };

  const topProjects = projects
    ? projects.map((p) => ({ name: label(p.name), count: p.count }))
    : null;

  const biggestSession =
    data.biggestSession && data.biggestSession.project
      ? { ...data.biggestSession, project: label(data.biggestSession.project) }
      : data.biggestSession;

  return { ...data, topProjects, biggestSession };
}
