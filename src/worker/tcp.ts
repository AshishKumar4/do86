// TCP connections from outside: the first line names a machine and, optionally, a port of its
// guest. Without a port, the connection is the serial console of the machine.
//
//   $ nc tcp.example.com 2323
//   machine[:port]> my-machine

import type { Env } from "./env";

const PROMPT = "machine[:port]> ";
const MAX_LINE_BYTES = 128;
const TARGET = /^([a-z0-9][a-z0-9-]{3,63})(?::(\d{1,5}))?$/;

export async function connectTcp(socket: Socket, env: Env): Promise<void> {
  const writer = socket.writable.getWriter();
  const reader = socket.readable.getReader();
  const say = (text: string) => writer.write(new TextEncoder().encode(text));
  await say(PROMPT);

  let received = new Uint8Array(0);
  let lineEnd = -1;
  while (lineEnd < 0 && received.length <= MAX_LINE_BYTES) {
    const { done, value } = await reader.read();
    if (done) return;
    const joined = new Uint8Array(received.length + value.length);
    joined.set(received);
    joined.set(value, received.length);
    received = joined;
    lineEnd = received.indexOf(0x0a);
  }

  const line = lineEnd < 0 || lineEnd > MAX_LINE_BYTES ? "" : new TextDecoder().decode(received.subarray(0, lineEnd));
  const target = TARGET.exec(line.trim());
  const port = target?.[2] === undefined ? null : Number(target[2]);
  if (!target || target[1] === undefined || (port !== null && (port < 1 || port > 65535))) {
    await say("Expected the name of a machine, or name:port.\r\n");
    return socket.close();
  }
  const rest = received.subarray(lineEnd + 1);

  // What came after the first line, then everything that follows
  const input = new ReadableStream<Uint8Array>({
    start(controller) {
      if (rest.length > 0) controller.enqueue(rest);
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel: (reason) => reader.cancel(reason),
  });

  try {
    const output = await env.MACHINES.getByName(target[1]).tcp(port, input);
    writer.releaseLock();
    await output.pipeTo(socket.writable);
  } catch (error) {
    writer.releaseLock();
    const message = error instanceof Error ? error.message : String(error);
    await socket.writable.getWriter().write(new TextEncoder().encode(`${message}\r\n`));
    await socket.close();
  }
}
