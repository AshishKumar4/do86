// The entry of the worker: the pages, the API of machines, and TCP connections to them.

import type { Env } from "./env";
import { ACTIONS, type Action } from "./machine";
import { specFromRequest } from "./spec";
import { connectTcp } from "./tcp";

export { EngineLog } from "./engine-log";
export { Images } from "./images";
export { MachineDO } from "./machine";

const MACHINE_ID = /^[a-z0-9][a-z0-9-]{3,63}$/;

const isAction = (name: string): name is Action => ACTIONS.some((action) => action === name);

async function api(request: Request, env: Env, id: string, action: string | undefined): Promise<Response> {
  if (!MACHINE_ID.test(id)) return Response.json({ error: "Not a machine id" }, { status: 400 });
  const machine = env.MACHINES.getByName(id);

  if (action === undefined) {
    switch (request.method) {
      case "POST": {
        const requested = await specFromRequest(request);
        if ("error" in requested) return Response.json(requested, { status: 400 });
        return Response.json({ spec: await machine.create(requested.spec) });
      }
      case "GET": {
        const info = await machine.info();
        return info ? Response.json(info) : Response.json({ error: "There is no such machine" }, { status: 404 });
      }
      case "DELETE":
        await machine.destroy();
        return new Response(null, { status: 204 });
    }
  } else if (action === "socket" && request.method === "GET") {
    return machine.fetch(request);
  } else if (isAction(action) && request.method === "POST") {
    await machine.act(action);
    return new Response(null, { status: 204 });
  }
  return Response.json({ error: "No such operation" }, { status: 404 });
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const [, area, ...path] = url.pathname.split("/");

    if (area === "api") {
      const [collection, id, action, ...rest] = path;
      if (collection !== "machines" || id === undefined || rest.length > 0) {
        return Response.json({ error: "No such operation" }, { status: 404 });
      }
      return api(request, env, id, action);
    }
    if (area === "m" && path.length === 1) {
      return env.ASSETS.fetch(new Request(new URL("/machine", url), request));
    }
    return env.ASSETS.fetch(request);
  },

  connect: connectTcp,
} satisfies ExportedHandler<Env>;
