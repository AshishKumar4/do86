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
const hint = required("#hint", HTMLElement);
const softKeyboard = required("#soft-keyboard", HTMLTextAreaElement);

const id = location.pathname.split("/")[2] ?? "";
const SERIAL_SCROLLBACK = 64 * 1024;
const RECONNECT_MS = [300, 1000, 2000, 5000];

let socket: WebSocket | null = null;
let reconnects = 0;
let absolutePointer = false;
let buttons = 0;
let state: MachineState = "starting";
const utf8 = new TextDecoder();

/**
 * The machine is away for a moment: its engine is being loaded again with compiled code, or the
 * platform has reset it and it continues from its last save. Both take a second or two.
 *
 * `away`: until the machine runs again, the keys that are pressed are kept and sent then.
 * `quiet`: for the first seconds of that, the screen stays as it is. After them the page says
 * what is going on.
 */
let away = false;
let quiet = false;
const QUIET_MS = 4000;
let quietTimer: ReturnType<typeof setTimeout> | undefined;
/** Presses are kept up to this many. A release is always kept: its press may be among them. */
const KEY_PRESSES_KEPT = 32;
const keptKeys: Array<Extract<ClientMessage, { type: "key" }>> = [];

function send(message: ClientMessage): void {
  if (away && message.type === "key") {
    const pressesKept = keptKeys.filter((key) => key.down).length;
    if (!message.down || pressesKept < KEY_PRESSES_KEPT) keptKeys.push(message);
  } else if (socket?.readyState === WebSocket.OPEN) {
    socket.send(encodeClientMessage(message));
  }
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

/** The machine is away. After a while the page shows what it does. */
function goAway(): void {
  if (away) return;
  away = true;
  quiet = true;
  quietTimer = setTimeout(() => {
    quiet = false;
    if (socket?.readyState === WebSocket.OPEN) setStatus(state, lastDetail);
    else showOverlay("Reconnecting", "Connection lost.", null);
  }, QUIET_MS);
}

let lastDetail = "";

function setStatus(next: MachineState, detail: string): void {
  lastDetail = detail;
  state = next;
  // An engine that was just loaded says "stopped" without a reason before it starts its machine
  if (next === "optimizing") goAway();
  else if (next === "running" || next === "failed" || (next === "stopped" && detail !== "")) {
    away = false;
    quiet = false;
    clearTimeout(quietTimer);
    // The keys were for a machine that runs
    if (next !== "running") keptKeys.length = 0;
  }
  statusPill.dataset.state = quiet ? "optimizing" : next;
  statusPill.textContent = quiet ? "one moment" : next;
  showHint();

  switch (next) {
    case "running":
      overlay.hidden = true;
      for (const key of keptKeys.splice(0)) send(key);
      break;
    case "starting":
      if (!quiet) showOverlay("Starting", detail, null);
      break;
    case "restoring":
      if (!quiet) showOverlay("Resuming", detail, null);
      break;
    case "saving":
      // The screen stays visible: a save takes a moment
      break;
    case "optimizing":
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
        ["CPU busy", `${Math.round(stats.busyShare * 100)} %`],
        ["Uptime", `${Math.round(stats.uptimeSeconds)} s`],
        ["Engine generation", String(stats.generation)],
        ["JIT modules", `${stats.jitModulesLoaded} (${(stats.jitModuleBytes / 1048576).toFixed(1)} MB)`],
        ["JIT modules run", megabytes(stats.jitRanBytes)],
        ["JIT hits", String(stats.jitHits)],
        ["JIT misses", String(stats.jitMisses)],
      ],
    ],
    [
      "Memory",
      [
        ["Resident", megabytes((stats.ramPoolBlocks - stats.ramFreeBlocks) * 65536)],
        ["Pool", megabytes(stats.ramPoolBlocks * 65536)],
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
        ["Last pause", `${Math.round(stats.lastCheckpointMs)} ms`],
        ["Last size", megabytes(stats.lastCheckpointBlocks * 65536)],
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
  // Until the machine says what it does
  state = "starting";
  lastDetail = "";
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
        // A machine that copies its snapshot shows its screen before it answers
        if (state === "restoring") overlay.hidden = true;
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
        showHint();
        break;
    }
  });
  next.addEventListener("close", () => {
    if (socket !== next) return;
    socket = null;
    // A machine that failed, or stopped and said why, stays that way until the user starts it.
    // An engine that was just loaded also says "stopped", without a reason, before it starts
    if (state === "failed" || (state === "stopped" && lastDetail !== "")) return;
    // It was running a moment ago: most likely it is back in one
    if (state === "running" || away) goAway();
    else showOverlay("Reconnecting", "Connection lost.", null);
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
/** Type text on a US keyboard, which is what a guest expects unless it was told otherwise. */
function type(text: string): void {
  for (const character of text) {
    const typed = US_KEYS.get(character);
    if (!typed) continue;
    const shift = SCANCODES.ShiftLeft;
    if (typed.shift && shift !== undefined) send({ type: "key", down: true, scancode: shift });
    send({ type: "key", down: true, scancode: typed.scancode });
    send({ type: "key", down: false, scancode: typed.scancode });
    if (typed.shift && shift !== undefined) send({ type: "key", down: false, scancode: shift });
  }
}
canvas.addEventListener("paste", (event) => type(event.clipboardData?.getData("text") ?? ""));

// A phone has no keys that say which they are. What its keyboard does to the hidden field
// is done to the machine: text is typed, deleting is Backspace, a new line is Enter.
function press(scancode: number | undefined): void {
  if (scancode === undefined) return;
  send({ type: "key", down: true, scancode });
  send({ type: "key", down: false, scancode });
}
softKeyboard.addEventListener("beforeinput", (event) => {
  if (event.inputType === "deleteContentBackward") press(SCANCODES.Backspace);
  else if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") press(SCANCODES.Enter);
  else if (event.inputType === "insertText" && event.data) type(event.data);
  else return;
  event.preventDefault();
});
// Text that a keyboard composes arrives in the field without asking
softKeyboard.addEventListener("input", () => {
  type(softKeyboard.value);
  softKeyboard.value = "";
});
const keyboardButton = required("#keyboard", HTMLButtonElement);
keyboardButton.addEventListener("click", () => softKeyboard.focus());
softKeyboard.addEventListener("focus", () => keyboardButton.setAttribute("aria-pressed", "true"));
softKeyboard.addEventListener("blur", () => keyboardButton.setAttribute("aria-pressed", "false"));

/** The guest wants the mouse captured, and it is not. */
function showHint(): void {
  hint.hidden = absolutePointer || document.pointerLockElement === canvas || state !== "running";
}
document.addEventListener("pointerlockchange", showHint);

canvas.addEventListener("click", () => {
  canvas.focus();
  if (!absolutePointer && document.pointerLockElement !== canvas) void canvas.requestPointerLock();
});

/** Tell a guest with an absolute pointing device where on its screen a point of the page is. */
function pointAt(clientX: number, clientY: number): void {
  const bounds = canvas.getBoundingClientRect();
  const fraction = (position: number, size: number) => Math.round(Math.min(Math.max(position / size, 0), 1) * 0xffff);
  send({ type: "mousePosition", x: fraction(clientX - bounds.left, bounds.width), y: fraction(clientY - bounds.top, bounds.height) });
}
canvas.addEventListener("mousemove", (event) => {
  if (absolutePointer) pointAt(event.clientX, event.clientY);
  else if (document.pointerLockElement === canvas) send({ type: "mouseMove", dx: event.movementX, dy: event.movementY });
});

// A finger is the mouse. With an absolute pointing device it presses the left button where it
// touches. Otherwise the screen is a trackpad: moving the finger moves the pointer, a tap clicks.
const TAP_MS = 250;
const TAP_PIXELS = 8;
/** The finger that began the gesture. Others that touch meanwhile do nothing. */
let finger: { id: number; x: number; y: number; startedAt: number; moved: number } | null = null;
const leftButton = (pressed: boolean) => send({ type: "mouseButtons", buttons: pressed ? 1 : 0 });
/** The touch of the gesture among those that an event is about. */
const ofGesture = (touches: TouchList) => Array.from(touches).find((touch) => touch.identifier === finger?.id);

canvas.addEventListener(
  "touchstart",
  (event) => {
    event.preventDefault();
    const touched = event.changedTouches[0];
    if (finger || !touched) return;
    finger = { id: touched.identifier, x: touched.clientX, y: touched.clientY, startedAt: performance.now(), moved: 0 };
    if (absolutePointer) {
      pointAt(touched.clientX, touched.clientY);
      leftButton(true);
    }
  },
  { passive: false },
);
canvas.addEventListener(
  "touchmove",
  (event) => {
    event.preventDefault();
    const touched = ofGesture(event.changedTouches);
    if (!touched || !finger) return;
    const dx = touched.clientX - finger.x;
    const dy = touched.clientY - finger.y;
    finger.moved += Math.abs(dx) + Math.abs(dy);
    finger.x = touched.clientX;
    finger.y = touched.clientY;
    if (absolutePointer) pointAt(touched.clientX, touched.clientY);
    else send({ type: "mouseMove", dx, dy });
  },
  { passive: false },
);
/** The finger of the gesture is gone. `tapped`: it left the screen itself, the system did not take it away. */
function touchEnded(event: TouchEvent, tapped: boolean): void {
  event.preventDefault();
  const ended = finger;
  if (!ended || !ofGesture(event.changedTouches)) return;
  finger = null;
  if (absolutePointer) {
    leftButton(false);
  } else if (tapped && performance.now() - ended.startedAt < TAP_MS && ended.moved < TAP_PIXELS) {
    leftButton(true);
    leftButton(false);
  }
}
canvas.addEventListener("touchend", (event) => touchEnded(event, true), { passive: false });
canvas.addEventListener("touchcancel", (event) => touchEnded(event, false), { passive: false });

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
    showOverlay("Machine not found", "It was deleted, or the link is wrong.", {
      label: "All systems",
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
