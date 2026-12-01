// The landing page: the systems of the catalog with what the last test saw of them, the
// machines that this browser has started, and a form for a machine from any image.

import { CATALOG, DEFAULT_MACHINE, SPEC_LIMITS, type CatalogEntry, type MachineSpec } from "../shared/catalog";
import { create, destroy, knownMachines, newId, stateOf } from "./machines";
import { PREVIEWS } from "./previews";

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]>,
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function required<T extends Element>(selector: string, type: new () => T): T {
  const node = document.querySelector(selector);
  if (!(node instanceof type)) throw new Error(`The page has no ${selector}`);
  return node;
}

const start = (key: string) => (location.href = `/m/${newId(key)}?os=${key}`);

/** The systems that have a snapshot: a new machine continues from it instead of booting. */
const snapshots: Promise<Set<string>> = fetch("/api/snapshots")
  .then((response) => response.json())
  .then((names: object) => new Set(Array.isArray(names) ? names.filter((name) => typeof name === "string") : []))
  .catch(() => new Set<string>());

function duration(seconds: number): string {
  return seconds < 90 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
}

function hardware(entry: CatalogEntry): string {
  const boot = entry.kernel ? "kernel" : { floppy: "floppy", cdrom: "CD", disk: "disk" }[entry.boot];
  const memory = entry.memoryMb >= 1024 ? `${entry.memoryMb / 1024} GB` : `${entry.memoryMb} MB`;
  return [memory, boot, entry.cpus > 1 ? `${entry.cpus} processors` : ""].filter(Boolean).join(" · ");
}

/** The screen of a system as the last test saw it. */
function screenOf(key: string, name: string): HTMLElement {
  const preview = PREVIEWS[key];
  if (preview?.picture) {
    return element("img", { src: `/shots/${key}.png`, alt: `The screen of ${name}`, loading: "lazy" });
  }
  if (preview?.text) return element("pre", { textContent: preview.text.join("\n") });
  return element("div", { className: "no-screen", textContent: "No screen yet" });
}

function systemCard(key: string, entry: CatalogEntry): HTMLElement {
  const preview = PREVIEWS[key];
  const ready = element("span", {
    className: preview?.bootSeconds == null ? "badge warn" : "badge",
    textContent: preview?.bootSeconds == null ? "Does not boot yet" : `Boots in ${duration(preview.bootSeconds)}`,
  });
  void snapshots.then((names) => {
    if (!names.has(key)) return;
    ready.className = "badge good";
    ready.textContent = "Ready in seconds";
  });

  const card = element(
    "button",
    { className: "system", type: "button", title: `Start ${entry.name}` },
    element("div", { className: "screen" }, screenOf(key, entry.name)),
    element(
      "div",
      { className: "system-text" },
      element("h3", { textContent: entry.name }),
      element("p", { textContent: entry.description }),
      element("div", { className: "system-meta" }, ready, element("span", { textContent: hardware(entry) })),
    ),
  );
  if (preview?.bootSeconds == null) card.classList.add("unready");
  card.dataset.group = entry.group;
  card.dataset.search = `${entry.name} ${entry.description} ${entry.group}`.toLowerCase();
  card.addEventListener("click", () => {
    card.disabled = true;
    start(key);
  });
  return card;
}

function renderCatalog(): void {
  const catalog = required("#catalog", HTMLElement);
  const groups = required("#groups", HTMLElement);
  const search = required("#search", HTMLInputElement);
  const noMatch = required("#no-match", HTMLElement);
  // Systems that booted in the last test come first, in the order of the catalog
  const boots = (key: string) => PREVIEWS[key]?.bootSeconds != null;
  const entries = Object.entries(CATALOG).sort(([a], [b]) => Number(boots(b)) - Number(boots(a)));
  const cards = entries.map(([key, entry]) => systemCard(key, entry));
  catalog.append(...cards);
  required("#fact-systems", HTMLElement).textContent = String(entries.length);

  let group = "All";
  const filter = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const card of cards) {
      const matches =
        (group === "All" || card.dataset.group === group) && words.every((word) => card.dataset.search?.includes(word));
      card.hidden = !matches;
      if (matches) shown++;
    }
    noMatch.hidden = shown > 0;
  };

  const names = ["All", ...new Set(entries.map(([, entry]) => entry.group))];
  const chips = names.map((name) => {
    const chip = element("button", { className: "chip", type: "button", textContent: name });
    chip.setAttribute("aria-pressed", String(name === group));
    chip.addEventListener("click", () => {
      group = name;
      for (const other of chips) other.setAttribute("aria-pressed", String(other === chip));
      filter();
    });
    return chip;
  });
  groups.append(...chips);
  search.addEventListener("input", filter);
}

function renderHero(): void {
  const entry = CATALOG[DEFAULT_MACHINE];
  if (!entry) return;
  const primary = element("button", { className: "primary large", textContent: `Start ${entry.name}` });
  primary.addEventListener("click", () => start(DEFAULT_MACHINE));
  const browse = element("a", { className: "button large", href: "#systems", textContent: "All systems" });
  required("#hero-actions", HTMLElement).append(primary, browse);
  required("#hero-monitor", HTMLElement).append(
    element("div", { className: "screen" }, screenOf(DEFAULT_MACHINE, entry.name)),
    element("figcaption", { textContent: `${entry.name}, as the last test run saw it` }),
  );
}

function renderMine(): void {
  const section = required("#mine", HTMLElement);
  const list = required("#mine-list", HTMLElement);
  const known = knownMachines();
  section.hidden = known.length === 0;

  list.replaceChildren(
    ...known.map(({ id, name }) => {
      const state = element("span", { className: "badge", textContent: "…" });
      void stateOf(id).then((found) => {
        state.textContent = found;
        state.className = found === "running" ? "badge good" : "badge";
      });
      const resume = element("a", { className: "button primary", href: `/m/${id}`, textContent: "Open" });
      const remove = element("button", { className: "danger", type: "button", textContent: "Delete" });
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        await destroy(id);
        renderMine();
      });
      return element(
        "div",
        { className: "mine-row" },
        element("div", { className: "mine-name" }, element("b", { textContent: name }), element("code", { textContent: id })),
        state,
        resume,
        remove,
      );
    }),
  );
}

function customSpec(form: FormData): MachineSpec | string {
  const url = String(form.get("url"));
  const memoryMb = Number(form.get("memory"));
  const cpus = Number(form.get("cpus"));
  const drive = form.get("drive");
  const within = (value: number, { min, max }: { min: number; max: number }) =>
    Number.isInteger(value) && value >= min && value <= max;

  if (!url.startsWith("https://")) return "The image URL has to start with https://";
  if (!within(memoryMb, SPEC_LIMITS.memoryMb)) {
    return `Memory has to be between ${SPEC_LIMITS.memoryMb.min} and ${SPEC_LIMITS.memoryMb.max} MB`;
  }
  if (!within(cpus, SPEC_LIMITS.cpus)) {
    return `Processors have to be between ${SPEC_LIMITS.cpus.min} and ${SPEC_LIMITS.cpus.max}`;
  }
  if (drive !== "cdrom" && drive !== "disk" && drive !== "floppy") return "Choose how to attach the image";

  const name = new URL(url).pathname.split("/").pop() || "Custom machine";
  return {
    name: name.slice(0, 60),
    memoryMb,
    videoMemoryMb: 8,
    cpus,
    acpi: form.get("acpi") === "on",
    network: "ne2k",
    boot: drive,
    [drive]: { kind: "url", url },
  };
}

required("#custom", HTMLFormElement).addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = required("#custom-error", HTMLElement);
  if (!(event.currentTarget instanceof HTMLFormElement)) return;

  const spec = customSpec(new FormData(event.currentTarget));
  if (typeof spec === "string") {
    error.textContent = spec;
    return;
  }
  try {
    const id = newId("custom");
    await create(id, { spec });
    location.href = `/m/${id}`;
  } catch (failure) {
    error.textContent = failure instanceof Error ? failure.message : String(failure);
  }
});

renderHero();
renderMine();
renderCatalog();
