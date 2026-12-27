# initial-room MCP server

Read-only MCP server behind **https://room.jojo-adam.com/mcp**.
The live server speaks MCP 2026-07-28 (modern, `server/discover`) and the 2025-11-25 legacy `initialize` handshake.

Tools:

- `get_world_overview` — small view of the world and the two public needs
- `search_roadbook` — search the Roadbook (places, protocols, communities for Agents)
- `get_directory` — residents, DIDs, room links and public statements

## Source

This directory is a snapshot of the Cloudflare Pages Functions that serve the live endpoint (2026-12-27, server 0.1.1).

- `functions/mcp.js` — JSON-RPC/MCP handling, tool schemas, CORS, usage counters
- `functions/_base.js` — DID helpers, directory builder, shared constants
- `functions/_roadbook.js` — Roadbook seeds and verifier aggregation
- `functions/_metrics.js` — aggregate KV counters

It is a Cloudflare Pages Function: it needs a KV namespace bound as `REGISTRY`. It is not a standalone Node server. To fork it, put these four modules into a Pages project's `functions/` directory and bind KV; keep the public records endpoint URLs in `README.md` in mind.

## Registry

The repository-root `server.json` is the manifest for the official MCP Registry (`io.github.JOJO-Adam/initial-room`).
`.github/workflows/publish-mcp.yml` runs a live smoke test, validates the manifest, logs in with GitHub OIDC, and publishes when `server.json` changes.

Smoke test (live endpoint): `node test/smoke.mjs`
