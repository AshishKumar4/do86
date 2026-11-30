import { CATALOG, SPEC_LIMITS, type CatalogEntry, type MachineSpec } from "../shared/catalog";
import { create, destroy, knownMachines, newId } from "./machines";

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]>,
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function media(entry: CatalogEntry): string {
  const boot = entry.kernel ? "Kernel" : { floppy: "Floppy", cdrom: "CD-ROM", disk: "Hard disk" }[entry.boot];
  const memory = entry.memoryMb >= 1024 ? `${entry.memoryMb / 1024} GB` : `${entry.memoryMb} MB`;
  const cpus = entry.cpus > 1 ? ` · ${entry.cpus} CPUs` : "";
  return `${boot} · ${memory} RAM${cpus}`;
}

function card(title: string, description: string, meta: string, ...buttons: HTMLButtonElement[]): HTMLElement {
  return element(
    "div",
    { className: "card" },
    element(
      "div",
      { className: "card-body" },
      element("h3", { textContent: title }),
      element("p", { textContent: description }),
      element("div", { className: "card-meta", textContent: meta }),
    ),
    ...buttons,
  );
}

function renderCatalog(): void {
  const catalog = document.querySelector("#catalog");
  if (!catalog) return;

  const groups = Map.groupBy(Object.entries(CATALOG), ([, entry]) => entry.group);
  for (const [group, entries] of groups) {
    const grid = element("div", { className: "grid" });
    for (const [key, entry] of entries) {
      const launch = element("button", { className: "primary", textContent: "Launch" });
      launch.addEventListener("click", () => {
        launch.disabled = true;
        location.href = `/m/${newId(key)}?os=${key}`;
      });
      grid.append(card(entry.name, entry.description, media(entry), launch));
    }
    catalog.append(element("h2", { textContent: group }), grid);
  }
}

function renderMine(): void {
  const section = document.querySelector<HTMLElement>("#mine");
  const grid = document.querySelector("#mine-grid");
  if (!section || !grid) return;

  const known = knownMachines();
  section.hidden = known.length === 0;
  grid.replaceChildren(
    ...known.map(({ id, name }) => {
      const resume = element("button", { className: "primary", textContent: "Continue" });
      resume.addEventListener("click", () => (location.href = `/m/${id}`));
      const remove = element("button", { className: "danger", textContent: "Delete" });
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        await destroy(id);
        renderMine();
      });
      return card(name, "Continues where it stopped.", id, resume, remove);
    }),
  );
}

function customSpec(form: FormData): MachineSpec | string {
  const url = String(form.get("url"));
  const memoryMb = Number(form.get("memory"));
  const drive = form.get("drive");
  if (!url.startsWith("https://")) return "The image URL has to start with https://";
  if (!Number.isInteger(memoryMb) || memoryMb < SPEC_LIMITS.memoryMb.min || memoryMb > SPEC_LIMITS.memoryMb.max) {
    return `Memory has to be between ${SPEC_LIMITS.memoryMb.min} and ${SPEC_LIMITS.memoryMb.max} MB`;
  }
  if (drive !== "cdrom" && drive !== "disk" && drive !== "floppy") return "Choose how to attach the image";

  const name = new URL(url).pathname.split("/").pop() || "Custom machine";
  return {
    name: name.slice(0, 60),
    memoryMb,
    videoMemoryMb: 8,
    cpus: 1,
    acpi: true,
    network: "ne2k",
    boot: drive,
    [drive]: { kind: "url", url },
  };
}

document.querySelector<HTMLFormElement>("#custom")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = document.querySelector("#custom-error");
  if (!(event.currentTarget instanceof HTMLFormElement) || !error) return;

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

renderMine();
renderCatalog();
