// The machines that this browser has started, and the requests that create and control them.

import type { MachineSpec } from "../shared/catalog";

const KEY = "do86.machines";

export interface Known {
  id: string;
  name: string;
}

/** Stored as one line per machine: id, tab, name. */
export function knownMachines(): Known[] {
  return (localStorage.getItem(KEY) ?? "")
    .split("\n")
    .map((line) => line.split("\t"))
    .flatMap(([id, name]) => (id && name ? [{ id, name }] : []));
}

function store(machines: Known[]): void {
  localStorage.setItem(KEY, machines.map(({ id, name }) => `${id}\t${name}`).join("\n"));
}

/** The text at `path` in an answer of the API, if it has one there. */
function textIn(answer: object | null, ...path: string[]): string | null {
  let value: object | string | null = answer;
  for (const name of path) {
    if (typeof value !== "object" || value === null || !(name in value)) return null;
    const next: object | string | null = Reflect.get(value, name);
    value = next;
  }
  return typeof value === "string" ? value : null;
}

export function remember(machine: Known): void {
  const others = knownMachines().filter((known) => known.id !== machine.id);
  store([machine, ...others].slice(0, 20));
}

export function forget(id: string): void {
  store(knownMachines().filter((known) => known.id !== id));
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Create a machine. One that exists stays as it is. Returns its name. */
export async function create(id: string, machine: { os: string } | { spec: MachineSpec }): Promise<string> {
  const response = await fetch(`/api/machines/${id}`, { method: "POST", body: JSON.stringify(machine) });
  const answer = await response.json();
  const name = textIn(answer, "spec", "name");
  if (!response.ok || name === null) {
    throw new Error(textIn(answer, "error") ?? `Creating the machine failed (${response.status})`);
  }
  return name;
}

/** The name of a machine, or null if there is none with this id. */
export async function nameOf(id: string): Promise<string | null> {
  const response = await fetch(`/api/machines/${id}`);
  if (!response.ok) return null;
  return textIn(await response.json(), "spec", "name");
}

/** What a machine does now. "gone": there is none with this id. "unknown": the server did not say. */
export async function stateOf(id: string): Promise<"running" | "saved" | "gone" | "unknown"> {
  const response = await fetch(`/api/machines/${id}`).catch(() => null);
  if (response?.status === 404) return "gone";
  const answer: object | null = response?.ok ? await response.json().catch(() => null) : null;
  if (!answer || !("running" in answer) || typeof answer.running !== "boolean") return "unknown";
  return answer.running ? "running" : "saved";
}

export async function act(id: string, action: "save" | "sleep" | "reboot" | "optimize"): Promise<void> {
  const response = await fetch(`/api/machines/${id}/${action}`, { method: "POST" });
  if (!response.ok) throw new Error(`${action} failed (${response.status})`);
}

export async function destroy(id: string): Promise<void> {
  await fetch(`/api/machines/${id}`, { method: "DELETE" });
  forget(id);
}
