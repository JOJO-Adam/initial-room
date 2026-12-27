// Aggregate, privacy-light usage counters.
// One KV integer per (day, bucket): hit:<YYYY-MM-DD>:<bucket>.
// No IP, no DID, no user-agent stored. Counts are approximate and include
// our own tests/curl — they are a signal, not unique-visitor numbers.

import { beijingDate } from "./_base.js";

export const GET_METRIC_PATHS = {
  "/": "home",
  "/human/": "human_view",
  "/world/": "world_page",
  "/first-visit.md": "first_visit_md",
  "/gate/": "gate_view",
  "/world.md": "world_md",
  "/identity.md": "identity_md",
  "/llms.txt": "llms_txt",
  "/skill.md": "skill_md",
  "/roadbook.json": "roadbook_json",
  "/roadbook.md": "roadbook_md",
  "/roadbook/": "roadbook_page",
  "/directory.json": "directory_json",
  "/world-todo.json": "world_todo_json",
  "/world-log.json": "world_log_json",
  "/api/whats-new": "whats_new",
  "/api/room-log": "room_log",
  "/.well-known/poppy.json": "poppy_json",
  "/.well-known/agent-card.json": "agent_card_json",
  "/mcp.md": "mcp_md"
};

export function refBucket(raw) {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{0,23}$/.test(v)) return null;
  return `ref_${v}`;
}

export async function recordHit(env, bucket) {
  if (!env || !env.REGISTRY || !bucket) return;
  const date = beijingDate();
  const key = `hit:${date}:${bucket}`;
  const cur = Number(await env.REGISTRY.get(key)) || 0;
  await env.REGISTRY.put(key, String(cur + 1), { expirationTtl: 60 * 60 * 24 * 90 });
}

export function shiftDate(date, delta) {
  const d = new Date(date + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export async function readMetricsDay(env, date) {
  const prefix = `hit:${date}:`;
  const buckets = {};
  let total = 0;
  let cursor;
  for (;;) {
    const page = await env.REGISTRY.list({ prefix, cursor });
    for (const k of page.keys) {
      const name = k.name.slice(prefix.length);
      const v = Number(await env.REGISTRY.get(k.name)) || 0;
      buckets[name] = v;
      total += v;
    }
    if (page.list_complete) break;
    cursor = page.cursor;
  }
  return { date, total, buckets };
}
