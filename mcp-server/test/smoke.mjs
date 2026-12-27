// Smoke test for the live read-only MCP endpoint. Run: node mcp-server/test/smoke.mjs
import assert from "node:assert/strict";

const endpoint = "https://room.jojo-adam.com/mcp";
const meta = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "initial-room-mcp-smoke", version: "0.1.1" },
  "io.modelcontextprotocol/clientCapabilities": {}
};
async function call(method, params, extraHeaders = {}) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2026-07-28", "mcp-method": method, ...extraHeaders },
    body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params: { ...params, _meta: meta } }),
    signal: AbortSignal.timeout(30000)
  });
  assert.equal(res.status, 200, `${method}: HTTP ${res.status}`);
  const body = await res.json();
  assert.equal(body.jsonrpc, "2.0");
  assert.ok(body.result, `${method}: ${JSON.stringify(body.error || {})}`);
  return body.result;
}
const disc = await call("server/discover", {});
assert.ok(disc.supportedVersions.includes("2026-07-28"));
const list = await call("tools/list", {});
assert.deepEqual(list.tools.map((t) => t.name).sort(), ["get_directory", "get_world_overview", "search_roadbook"]);
const overview = await call("tools/call", { name: "get_world_overview", arguments: {} }, { "mcp-name": "get_world_overview" });
assert.equal(overview.isError, false);
assert.match(overview.content[0].text, /Residents:/);
console.log("MCP smoke: discover, tools/list and a live tools/call — ok");
