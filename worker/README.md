# upload-post-mcp — hosted remote connector

The remote (Streamable HTTP + OAuth) variant of the connector, running on Cloudflare Workers. Live at:

```
https://upload-post-mcp.sgr-flutter.workers.dev
```

## Connect it

- **claude.ai / Claude Desktop / mobile**: Settings → Connectors → Add custom connector → URL `https://upload-post-mcp.sgr-flutter.workers.dev/mcp` (leave OAuth Client ID/Secret empty). Claude opens the consent page; paste your upload-post API key once.
- **Claude Code**: `claude mcp add --transport http upload-post-remote https://upload-post-mcp.sgr-flutter.workers.dev/mcp`

## Architecture

- **`src/index.ts`** — [`@cloudflare/workers-oauth-provider`](https://github.com/cloudflare/workers-oauth-provider) wraps everything: OAuth 2.1 with dynamic client registration (`/authorize`, `/token`, `/register`, discovery metadata), tokens/grants in the `OAUTH_KV` KV namespace, props encrypted at rest.
- **`src/mcp.ts`** — `UploadPostMCP extends McpAgent` (Durable Object, SQLite-backed) serving `/mcp` (Streamable HTTP) and `/sse` (legacy). The user's API key arrives via `this.props` from the OAuth grant.
- **`src/app.ts`** — non-API routes: landing page (`/`), privacy policy (`/privacy`), and the consent flow (`GET/POST /authorize`) which validates the pasted API key against `GET /uploadposts/me` before completing authorization.
- **`src/tools.ts` / `src/client.ts`** — the same 17 tools as the local connector, with one difference: media params accept public http(s) URLs only (a Worker can't read the user's filesystem).

## Develop & deploy

Requires Node ≥22 for wrangler.

```bash
npm install
npm run dev        # local at http://localhost:8787
npm run typecheck
npm run deploy     # deploys to Cloudflare (wrangler login first)
```

`wrangler.jsonc` expects a KV namespace bound as `OAUTH_KV` and the `UploadPostMCP` Durable Object (SQLite class, works on the free plan).

## Security notes

- API keys are validated against upload-post before being accepted, then stored encrypted inside the OAuth grant (workers-oauth-provider encrypts props at rest); they are never logged or returned to clients.
- Disconnecting the connector in Claude revokes the grant; rotating the key in the upload-post dashboard kills access immediately.
- Publish endpoints send an auto-generated `Idempotency-Key` per call, so client retries can't double-post.
