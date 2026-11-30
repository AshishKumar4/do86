// The page of one machine: its screen, keyboard and mouse, and the controls around them.

import {
  ALIVE_INTERVAL_MS,
  decodeServerMessage,
  encodeClientMessage,
  type ClientMessage,
  type MachineState,
  type Stats,
} from "../shared/protocol";
import { act, create, nameOf, remember } from "./machines";
import { SCANCODES, US_KEYS } from "./scancodes";
import { Screen } from "./screen";

function required<T extends Element>(selector: string, type: new () => T): T {
  const node = document.querySelector(selector);
  if (!(node instanceof type)) throw new Error(`The page has no ${selector}`);
  return node;
}

const canvas = required("#screen", HTMLCanvasElement);
const display = required("#display", HTMLElement);
const statusPill = required("#status", HTMLElement);
const speed = required("#speed", HTMLElement);
const overlay = required("#overlay", HTMLElement);
const overlaySpinner = required("#overlay-spinner", HTMLElement);
const overlayTitle = required("#overlay-title", HTMLElement);
const overlayDetail = required("#overlay-detail", HTMLElement);
const overlayAction = required("#overlay-action", HTMLButtonElement);
const statsPanel = required("#stats", HTMLElement);
const serialPanel = required("#serial", HTMLElement);
const serialOutput = required("#serial-output", HTMLElement);
const serialInput = required("#serial-input", HTMLInputElement);

const id = location.pathname.split("/")[2] ?? "";
const SERIAL_SCROLLBACK = 64 * 1024;
const RECONNECT_MS = [300, 1000, 2000, 5000];

let socket: WebSocket | null = null;
let reconnects = 0;
let absolutePointer = false;
let buttons = 0;
let state: MachineState = "starting";
const utf8 = new TextDecoder();

function send(message: ClientMessage): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(encodeClientMessage(message));
}

const screen = new Screen(canvas, () => send({ type: "ack" }));

function showOverlay(title: string, detail: string, action: { label: string; run: () => void } | null): void {
  overlay.hidden = false;
  overlayTitle.textContent = title;
  overlayDetail.textContent = detail;
  overlaySpinner.hidden = action !== null;
  overlayAction.hidden = action === null;
  overlayAction.textContent = action?.label ?? "";
  overlayAction.onclick = action?.run ?? null;
}

const reboot = () => void act(id, "reboot").catch((error: Error) => showOverlay("Reboot failed", error.message, null));

function setStatus(next: MachineState, detail: string): void {
  state = next;
  statusPill.dataset.state = next;
  statusPill.textContent = next;

  switch (next) {
    case "running":
      overlay.hidden = true;
      break;
    case "starting":
      showOverlay("Starting", detail, null);
      break;
    case "restoring":
      showOverlay("Continuing where it stopped", detail, null);
      break;
    case "saving":
      // The screen stays visible: a save takes a moment
      break;
    case "optimizing":
      showOverlay("Loading compiled code", detail, null);
      break;
    case "stopped":
      // A machine that was saved continues when someone connects; one that switched itself off boots
      if (detail) showOverlay("Stopped", detail, { label: "Start", run: connect });
      break;
    case "failed":
      showOverlay("The machine failed", detail, { label: "Reboot", run: reboot });
      break;
  }
}

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const megabytes = (bytes: number) => `${number.format(bytes / 1048576)} MB`;

function showStats(stats: Stats): void {
  speed.textContent = `${number.format(stats.instructionsPerSecond / 1e6)} MIPS · ${number.format(stats.framesPerSecond)} fps`;
  if (statsPanel.hidden) return;

  const sections: Array<[string, Array<[string, string]>]> = [
    [
      "CPU",
      [
        ["Speed", `${number.format(stats.instructionsPerSecond / 1e6)} MIPS`],
        ["Uptime", `${Math.round(stats.uptimeSeconds)} s`],
        ["Engine generation", String(stats.generation)],
        ["Compiled modules", String(stats.jitModulesLoaded)],
        ["Modules used", String(stats.jitHits)],
        ["Modules missing", String(stats.jitMisses)],
      ],
    ],
    [
      "Memory",
      [
        ["Resident", megabytes((stats.ramPoolExtents - stats.ramFreeExtents) * 65536)],
        ["Pool", megabytes(stats.ramPoolExtents * 65536)],
        ["Paged in", String(stats.ramLoads)],
        ["Paged out", String(stats.ramEvictions)],
      ],
    ],
    [
      "Disk",
      [
        ["Read", megabytes(stats.diskReadBytes)],
        ["Written", megabytes(stats.diskWrittenBytes)],
        ["Fetched from image", megabytes(stats.diskFetchedBytes)],
      ],
    ],
    [
      "Network",
      [
        ["Packets out", String(stats.netPacketsOut)],
        ["Packets in", String(stats.netPacketsIn)],
        ["Connections", String(stats.netConnections)],
      ],
    ],
    [
      "Display",
      [
        ["Frames", `${number.format(stats.framesPerSecond)} /s`],
        ["Data", `${number.format(stats.frameBytesPerSecond / 1024)} KB/s`],
      ],
    ],
    [
      "Checkpoints",
      [
        ["Taken", String(stats.checkpoints)],
        ["Last", `${Math.round(stats.lastCheckpointMs)} ms`],
        ["Last size", megabytes(stats.lastCheckpointExtents * 65536)],
      ],
    ],
  ];

  statsPanel.replaceChildren(
    ...sections.flatMap(([title, rows]) => {
      const heading = document.createElement("h3");
      heading.textContent = title;
      return [
        heading,
        ...rows.map(([label, value]) => {
          const row = document.createElement("div");
          const name = document.createElement("span");
          const text = document.createElement("span");
          name.textContent = label;
          text.textContent = value;
          row.append(name, text);
          return row;
        }),
      ];
    }),
  );
}

function appendSerial(data: Uint8Array): void {
  const text = serialOutput.textContent + utf8.decode(data, { stream: true }).replaceAll("\r", "");
  serialOutput.textContent = text.slice(-SERIAL_SCROLLBACK);
  serialOutput.scrollTop = serialOutput.scrollHeight;
}

function connect(): void {
  if (socket) return;
  state = "starting";
  const next = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/machines/${id}/socket`);
  next.binaryType = "arraybuffer";
  socket = next;

  next.addEventListener("open", () => {
    reconnects = 0;
    serialOutput.textContent = "";
    send({ type: "stats", subscribe: true });
  });
  next.addEventListener("message", (event) => {
    if (!(event.data instanceof ArrayBuffer)) return;
    const message = decodeServerMessage(new Uint8Array(event.data));
    switch (message?.type) {
      case "frame":
      case "text":
        screen.show(message);
        break;
      case "status":
        setStatus(message.state, message.detail);
        break;
      case "serial":
        appendSerial(message.data);
        break;
      case "stats":
        showStats(message.stats);
        break;
      case "pointer":
        absolutePointer = message.absolute;
        if (absolutePointer && document.pointerLockElement === canvas) document.exitPointerLock();
        break;
    }
  });
  next.addEventListener("close", () => {
    if (socket !== next) return;
    socket = null;
    // A machine that stopped or failed stays that way until the user starts it
    if (state === "stopped" || state === "failed") return;
    if (state !== "optimizing") showOverlay("Reconnecting", "The connection to the machine was lost.", null);
    const delay = RECONNECT_MS[Math.min(reconnects++, RECONNECT_MS.length - 1)];
    setTimeout(connect, delay);
  });
}

setInterval(() => send({ type: "alive" }), ALIVE_INTERVAL_MS);

// Keyboard

function key(event: KeyboardEvent, down: boolean): void {
  const scancode = SCANCODES[event.code];
  if (scancode === undefined) return;
  event.preventDefault();
  send({ type: "key", down, scancode });
}
canvas.addEventListener("keydown", (event) => key(event, true));
canvas.addEventListener("keyup", (event) => key(event, false));
canvas.addEventListener("paste", (event) => {
  // Typed on a US keyboard, which is what a guest expects unless it was told otherwise
  for (const character of event.clipboardData?.getData("text") ?? "") {
    const typed = US_KEYS.get(character);
    if (!typed) continue;
    const shift = SCANCODES.ShiftLeft;
    if (typed.shift && shift !== undefined) send({ type: "key", down: true, scancode: shift });
    send({ type: "key", down: true, scancode: typed.scancode });
    send({ type: "key", down: false, scancode: typed.scancode });
    if (typed.shift && shift !== undefined) send({ type: "key", down: false, scancode: shift });
  }
});

// Mouse: a guest with an absolute pointing device follows the cursor; any other needs it captured

canvas.addEventListener("click", () => {
  canvas.focus();
  if (!absolutePointer && document.pointerLockElement !== canvas) void canvas.requestPointerLock();
});
canvas.addEventListener("mousemove", (event) => {
  if (absolutePointer) {
    const bounds = canvas.getBoundingClientRect();
    const fraction = (position: number, size: number) => Math.round(Math.min(Math.max(position / size, 0), 1) * 0xffff);
    send({
      type: "mousePosition",
      x: fraction(event.clientX - bounds.left, bounds.width),
      y: fraction(event.clientY - bounds.top, bounds.height),
    });
  } else if (document.pointerLockElement === canvas) {
    send({ type: "mouseMove", dx: event.movementX, dy: event.movementY });
  }
});
const BUTTON_BITS = [1, 2, 4];
function button(event: MouseEvent, down: boolean): void {
  const bit = BUTTON_BITS[event.button];
  if (bit === undefined) return;
  buttons = down ? buttons | bit : buttons & ~bit;
  send({ type: "mouseButtons", buttons });
}
canvas.addEventListener("mousedown", (event) => button(event, true));
canvas.addEventListener("mouseup", (event) => button(event, false));
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    send({ type: "mouseWheel", dy: -Math.sign(event.deltaY) });
  },
  { passive: false },
);

// Controls

function onClick(selector: string, run: () => void): void {
  required(selector, HTMLButtonElement).addEventListener("click", () => {
    run();
    canvas.focus();
  });
}
onClick("#ctrl-alt-del", () => {
  const keys = [SCANCODES.ControlLeft, SCANCODES.AltLeft, SCANCODES.Delete].filter((code) => code !== undefined);
  for (const scancode of keys) send({ type: "key", down: true, scancode });
  for (const scancode of keys.reverse()) send({ type: "key", down: false, scancode });
});
onClick("#save", () => void act(id, "save"));
onClick("#reboot", reboot);
onClick("#toggle-stats", () => (statsPanel.hidden = !statsPanel.hidden));
onClick("#toggle-serial", () => (serialPanel.hidden = !serialPanel.hidden));
onClick("#fullscreen", () => void display.requestFullscreen());

serialInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  send({ type: "serial", data: new TextEncoder().encode(`${serialInput.value}\n`) });
  serialInput.value = "";
});

// Start: create the machine that the address asks for, or continue the one that exists

async function start(): Promise<void> {
  const os = new URLSearchParams(location.search).get("os");
  const name = os ? await create(id, { os }) : await nameOf(id);
  if (name === null) {
    showOverlay("There is no such machine", "It was deleted, or the address is wrong.", {
      label: "Choose a system",
      run: () => (location.href = "/"),
    });
    return;
  }
  required("#name", HTMLElement).textContent = name;
  document.title = `${name} · do86`;
  remember({ id, name });
  history.replaceState(null, "", location.pathname);
  connect();
}

start().catch((error: Error) => showOverlay("Starting failed", error.message, null));
