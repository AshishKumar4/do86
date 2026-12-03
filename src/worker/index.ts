// The entry of the worker: the pages, the API of machines, and TCP connections to them.

import { z } from "zod";
import { snapshotFormat } from "../../dist/engine/manifest.json";
import { CATALOG } from "../shared/catalog";
import type { Env } from "./env";
import { readSnapshotManifest } from "./images";
import { ACTIONS, type Action } from "./machine";
import { publishedSpec, specFromRequest } from "./spec";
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
        // A machine that continues from a snapshot is the machine that the snapshot was
        // published as. The catalog can say another one since: that one boots from its
        // images, and is what new machines are once its snapshot is published
        const snapshot = requested.os === null || requested.cold ? null : await readSnapshotManifest(env.BUCKET, snapshotFormat, requested.os);
        const spec = (snapshot && publishedSpec(snapshot.spec)) ?? requested.spec;
        return Response.json({ spec: await machine.create(spec, requested.os, requested.cold) });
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
  } else if (action === "publish" && request.method === "POST") {
    return isAdmin(request, env) ? Response.json(await machine.publish()) : notAdmin();
  } else if (isAction(action) && request.method === "POST") {
    await machine.act(action);
    return new Response(null, { status: 204 });
  }
  return Response.json({ error: "No such operation" }, { status: 404 });
}

const notAdmin = () => Response.json({ error: "This needs the admin token" }, { status: 403 });
const isAdmin = (request: Request, env: Env) =>
  env.ADMIN_TOKEN !== undefined && request.headers.get("Authorization") === `Bearer ${env.ADMIN_TOKEN}`;

const IMAGE_FILE = /^[\w][\w.-]{0,120}$/;
const copyRequest = z.object({ url: z.url({ protocol: /^https?$/ }) });

/**
 * Copy an image from a URL into the bucket, where the catalog reads it as `images/<file>`.
 * For images that are too large to upload with wrangler (scripts/images.ts).
 */
async function copyImage(request: Request, env: Env, file: string): Promise<Response> {
  if (!isAdmin(request, env)) return notAdmin();
  const parsed = copyRequest.safeParse(await request.json().catch(() => null));
  if (!IMAGE_FILE.test(file) || !parsed.success) return Response.json({ error: "Expected a file name and { url }" }, { status: 400 });
  const source = await fetch(parsed.data.url, { cache: "no-store" });
  // 200: the whole image, not a part of it
  if (source.status !== 200 || !source.body) {
    await source.body?.cancel();
    return Response.json({ error: `${parsed.data.url}: status ${source.status}` }, { status: 502 });
  }
  // An image never changes under its name: snapshots hold only what a guest wrote over it
  const object = await env.BUCKET.put(`images/${file}`, source.body, { onlyIf: new Headers({ "If-None-Match": "*" }) });
  if (!object) return Response.json({ error: `There is an image ${file} already. Give a changed image a new name.` }, { status: 409 });
  return Response.json({ key: object.key, size: object.size });
}

/**
 * The systems of the catalog that a new machine continues from a snapshot of: one of this format
 * and of the machine as the catalog has it now. Reading the manifests takes a second or two: the
 * answer is cached for a minute.
 */
async function snapshots(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  // Under a name of its own: the headers of a request, like Range, change what the cache answers
  const key = new URL("/api/snapshots", request.url).href;
  const cached = await caches.default.match(key);
  if (cached) return cached;
  const names = Object.keys(CATALOG);
  const manifests = await Promise.all(names.map((name) => readSnapshotManifest(env.BUCKET, snapshotFormat, name)));
  const response = Response.json(
    names.filter((_, i) => manifests[i] !== null),
    { headers: { "Cache-Control": "public, max-age=60" } },
  );
  ctx.waitUntil(caches.default.put(key, response.clone()));
  return response;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    const [, area, ...path] = url.pathname.split("/");

    if (area === "api" && path.join("/") === "snapshots" && request.method === "GET") return snapshots(request, env, ctx);
    if (area === "api" && path[0] === "images" && path.length === 2 && path[1] !== undefined && request.method === "PUT") {
      return copyImage(request, env, path[1]);
    }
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
