import type { Part } from "./arrange";

type Role = Part["role"];

export interface Cast {
  parts: Part[];
  ids: ReadonlyMap<Role, number>;
  nextId: number;
}

const find = (parts: Part[], role: Role) => parts.find((p) => p.role === role);

function promoted(before: Part[], after: Part[]): boolean {
  const next = find(before, "next");
  return Boolean(next && !find(after, "next") && next.version === find(after, "worker")?.version);
}

export function recast({ parts: before, ids, nextId }: Cast, parts: Part[]): Cast {
  const promotes = promoted(before, parts);
  let unused = nextId;
  const assigned = parts.map(({ role }): [Role, number] => {
    const kept = ids.get(promotes && role === "worker" ? "next" : role);
    return [role, kept ?? unused++];
  });
  return { parts, ids: new Map(assigned), nextId: unused };
}

export function open(parts: Part[]): Cast {
  return recast({ parts: [], ids: new Map(), nextId: 0 }, parts);
}
