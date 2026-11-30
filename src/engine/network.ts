// The network of the guest. The emulated stack of Stratum answers ARP, DHCP, DNS (over HTTPS)
// and ping, and turns HTTP on port 80 into fetch(). Every other TCP connection of the guest is
// a TCP socket of the Worker. Workers cannot reach Cloudflare's own addresses that way, and they
// have no UDP.

import { connect } from "cloudflare:sockets";
import { FetchNetworkAdapter, type Bus, type TCPConnection } from "../../vendor/stratum/libv86.mjs";

/** Data for the guest waits in the connection up to this size before the socket is read again. */
const SEND_BUFFER_HIGH_WATER = 256 * 1024;
const SEND_BUFFER_POLL_MS = 5;

export class Network {
  packetsOut = 0;
  packetsIn = 0;
  connections = 0;

  private readonly adapter: FetchNetworkAdapter;
  /** Frames for the guest that arrived while it must not change (see hold). */
  private held: Uint8Array[] | null = null;

  constructor(bus: Bus) {
    this.adapter = new FetchNetworkAdapter(bus, { dns_method: "doh" });

    const deliver = this.adapter.receive.bind(this.adapter);
    this.adapter.receive = (frame) => {
      if (this.held) {
        this.held.push(frame.slice());
      } else {
        this.packetsIn++;
        deliver(frame);
      }
    };
    this.adapter.on_tcp_connection = (connection) => {
      if (connection.sport !== 80) void this.open(connection);
    };
    bus.register("net0-send", () => this.packetsOut++, this);
  }

  /** Keep frames for the guest back until release, so that a checkpoint sees it at rest. */
  hold(): void {
    this.held ??= [];
  }

  release(): void {
    const held = this.held ?? [];
    this.held = null;
    for (const frame of held) this.adapter.receive(frame);
  }

  /** Open a TCP connection to a port of the guest. */
  dial(port: number): TCPConnection {
    return this.adapter.connect(port);
  }

  destroy(): void {
    for (const connection of Object.values(this.adapter.tcp_conn)) connection.close();
    this.adapter.destroy();
  }

  private async open(connection: TCPConnection): Promise<void> {
    connection.accept();
    this.connections++;

    const socket = connect(
      { hostname: connection.psrc.join("."), port: connection.sport },
      { allowHalfOpen: true, secureTransport: "off" },
    );
    const writer = socket.writable.getWriter();
    const reader = socket.readable.getReader();

    // The data is a view of the transmit buffer of the network card
    connection.on("data", (data) => void writer.write(data.slice()).catch(() => connection.close()));
    connection.on("shutdown", () => void writer.close().catch(() => {}));
    connection.on("close", () => void socket.close().catch(() => {}));

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        connection.write(value);
        while (connection.send_buffer.length > SEND_BUFFER_HIGH_WATER) {
          await scheduler.wait(SEND_BUFFER_POLL_MS);
        }
      }
    } catch {
      // The address refused or cannot be reached from a Worker: the guest sees the connection close
    }
    connection.close();
  }
}
