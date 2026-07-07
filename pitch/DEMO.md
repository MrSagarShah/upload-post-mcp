# Claude × Upload-Post: A Working MCP Connector, Built and Live-Tested in One Day

**Sagar Shah** · saumil@tempbutton.com · [github.com/MrSagarShah](https://github.com/MrSagarShah) · July 2026

---

## What this is

I built a complete MCP (Model Context Protocol) connector for the Upload-Post API, wired it into Claude Code, and verified it end-to-end against a live Upload-Post account — including a real published post. This document is the demo: what was built, the verification transcript, and what I'd like to explore with the Upload-Post team.

I built this independently, before discovering `@upload-post/mcp` — which is itself the strongest signal I can offer: your API is clean enough that a motivated developer can ship a full agent integration against it in a single day, purely from your public docs and OpenAPI spec.

## What was built

A TypeScript MCP server (stdio transport, `@modelcontextprotocol/sdk`) exposing 17 tools over the Upload-Post REST API:

| Group | Tools |
|---|---|
| Publishing | `post_text`, `post_photos`, `post_video` — full platform-specific parameter support via typed schemas + passthrough |
| Scheduling | `list_scheduled_posts`, `edit_scheduled_post`, `cancel_scheduled_post` |
| Status | `get_upload_status`, `get_history` |
| Analytics | `get_profile_analytics`, `list_media` |
| Engagement | `get_comments`, `reply_to_comment` (Instagram private replies) |
| Account | `verify_account`, `list_page_targets` (FB pages / LinkedIn orgs / Pinterest boards) |
| Profiles | `list_profiles`, `create_profile`, `generate_connect_link` |

Implementation details that matter for agent use:

- **Idempotency**: every publish call sends an auto-generated `Idempotency-Key`, so an agent retry never double-posts.
- **Media flexibility**: photo/video/thumbnail params accept either a local file path (streamed as multipart) or a public URL (passed through for server-side fetch) — the agent doesn't need to care.
- **Agent-legible errors**: non-2xx responses map to readable tool errors; 429 surfaces the usage counters so the model can explain quota state to the user instead of failing opaquely.

## Live verification transcript (2026-07-07)

Run against a real Basic-plan account with 4 profiles, from a Claude Code session:

**1. Auth** — `verify_account` → `{"success": true, "email": "…", "plan": "Basic"}`

**2. Reads** — `list_profiles` → all 4 profiles with connected socials (LinkedIn, X, Instagram, Google Business) returned correctly.

**3. Scheduling round-trip** — `post_text` with `scheduled_date` T+24h → `{"job_id": "7d1d8715…"}` → `cancel_scheduled_post` → `"Job cancelled and assets deleted"` → schedule list empty. Full write path proven without publishing anything.

**4. Live publish** — `post_text` to X:

```json
{
  "success": true,
  "results": {
    "x": {
      "success": true,
      "post_id": "2074542952056041742",
      "url": "https://x.com/SarahBrownAI/status/2074542952056041742",
      "status": "completed",
      "attempts": 1
    }
  }
}
```

The post is live at [x.com/SarahBrownAI/status/2074542952056041742](https://x.com/SarahBrownAI/status/2074542952056041742) — published by Claude, through this connector, on the first attempt.

The result: in any Claude session I can now say *"schedule these three posts across the week"* or *"how did last week's posts perform?"* and it happens.

## A bug you'll want to know about

While comparing my build with your official `@upload-post/mcp`, I found that your documented local install path is currently broken: both the GitHub README and upload-post.com/mcp instruct users to run `npx -y @upload-post/mcp`, but that package is **not on the npm registry** (404 as of 2026-07-07). Every developer who chooses the local/stdio path today hits a dead end. Your hosted endpoint works; the local funnel doesn't.

## What I'd like to explore

You've built the hard parts — hosted multi-tenant MCP, OAuth, ChatGPT app. Where I think I can add value is the **Claude-side distribution and vertical use cases**:

1. **Claude ecosystem presence** — Anthropic's connector directory, Claude Agent Skills (your org is already experimenting there with viraloop and the Larry skill — I can build and maintain Claude-native equivalents), MCP registry listings.
2. **Agency / multi-profile workflows** — I run product for a multi-brand staffing platform and use Upload-Post across 4 profiles. The "one operator, many brands" workflow inside Claude (bulk scheduling, per-brand queues, cross-brand analytics) is underserved and is exactly what your profiles + JWT system enables.
3. **Whatever's useful from my build** — happy to PR the idempotency handling, local-file multipart streaming, or agent-facing error design into `@upload-post/mcp`, or simply hand over the repo.

I'm not looking to compete with your official connector — I'm looking to build *on* Upload-Post, visibly and well, in the fastest-growing agent ecosystem.

---

*Demo repo (private, available on request): github.com/MrSagarShah/upload-post-mcp*
