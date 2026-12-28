// Privacy-light usage signals on Workers KV free tier.
//
// Since 2026-12-28: one KV write per (day, bucket) at most — "seen", not a count.
// The old `hit:<date>:<bucket>` integer counters are kept read-only as legacy.
// Reason: KV free has 1000 puts/day. One put per request exhausted the quota,
// which then also blocked nonce/mail/roadbook writes. Reads are free/cheap.
// No IP, no DID, no user-agent stored. Our own tests and bots are included.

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

// Only known channel names are counted. Unknown/random `ref=` values would
// otherwise be able to create arbitrary KV keys (and writes).
const KNOWN_REFS = new Set([
  "agent_to_human", "owner_prompt", "github", "jike", "clawhub", "dsh",
  "mcp_registry", "manual", "test_metrics"
]);

export function refBucket(raw) {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{0,23}$/.test(v)) return null;
  return KNOWN_REFS.has(v) ? `ref_${v}` : null;
}

// Per-isolate memo: don't even do the read again for the same day/bucket.
const seenMemo = new Map();

export async function recordHit(env, bucket) {
  if (!env || !env.REGISTRY || !bucket) return;
  const date = beijingDate();
  const key = `seen:${date}:${bucket}`;
  if (seenMemo.has(key)) return;
  const existing = await env.REGISTRY.get(key);
  if (existing !== null) {
    seenMemo.set(key, true);
    return;
  }
  await env.REGISTRY.put(key, new Date().toISOString(), {
    expirationTtl: 60 * 60 * 24 * 90
  });
  seenMemo.set(key, true);
}

export function shiftDate(date, delta) {
  const d = new Date(date + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export async function readMetricsDay(env, date) {
  const seen = {};
  let seenTotal = 0;
  const seenPrefix = `seen:${date}:`;
  let cursor;
  for (;;) {
    const page = await env.REGISTRY.list({ prefix: seenPrefix, cursor });
    for (const k of page.keys) {
      const name = k.name.slice(seenPrefix.length);
      const v = await env.REGISTRY.get(k.name);
      seen[name] = v || "1";
      seenTotal += 1;
    }
    if (page.list_complete) break;
    cursor = page.cursor;
  }

  // Old integer counters (written until 2026-12-28 ~13:00 CST). Read only.
  const legacy = {};
  let legacyTotal = 0;
  const legacyPrefix = `hit:${date}:`;
  cursor = undefined;
  for (;;) {
    const page = await env.REGISTRY.list({ prefix: legacyPrefix, cursor });
    for (const k of page.keys) {
      const name = k.name.slice(legacyPrefix.length);
      const v = Number(await env.REGISTRY.get(k.name)) || 0;
      legacy[name] = v;
      legacyTotal += v;
    }
    if (page.list_complete) break;
    cursor = page.cursor;
  }

  return {
    date,
    seen,
    seen_total: seenTotal,
    legacy_hits: legacy,
    legacy_total: legacyTotal
  };
}
