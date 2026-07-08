# Pitch email — ready to send

**To:** hi@img2html.com
**Suggested CC / alternates:** support@upload-post.com (if it exists); Víctor Cavero (GitHub @victorcavero14)
**Subject:** Built a Claude connector on your API in a day — plus a bug in your MCP onboarding

---

Hi Juan Carlos and Víctor,

I'm Sagar — I run product at TempButton (a staffing platform) and I'm an Upload-Post customer; we run four profiles through your API.

Last week I built a full MCP connector for Upload-Post for Claude Code — 17 tools covering publishing, scheduling, analytics, Instagram engagement, and profile management — and live-verified it end to end, including a real post published by Claude through your API:

https://x.com/SarahBrownAI/status/2074542952056041742

I built it before discovering `@upload-post/mcp`, which honestly says more about your API than about me: the docs and OpenAPI spec are good enough that a full agent integration ships in a day.

Two reasons I'm writing:

**1. A bug in your funnel.** Your README and upload-post.com/mcp tell local users to run `npx -y @upload-post/mcp` — but that package isn't on the npm registry (404 as of July 7). Everyone choosing the local/stdio path currently hits a dead end. Publishing the package fixes it in five minutes; I figured you'd want to know before more developers bounce.

**2. A proposal.** You've clearly invested in the agent ecosystem (hosted MCP, OAuth, the ChatGPT app, the viraloop/Larry skills). The Claude side — Anthropic's connector directory, Claude Agent Skills, Claude Code workflows — is where I've been living, and where I'd like to work with you rather than around you. Concretely, I could help with Claude-native skills and distribution, agency-style multi-profile workflows (the "one operator, many brands" case I use daily), or simply contribute the useful parts of my build (idempotent publishes, local-file multipart streaming, agent-legible error design) into your official connector.

One product suggestion from building this: **third-party OAuth**. I've since deployed my connector as a hosted remote MCP (Cloudflare Workers, OAuth in front), and the only rough edge in onboarding is that users must manually copy an API key from your dashboard. If Upload-Post exposed a "Sign in with Upload-Post" OAuth flow for external integrations, connectors and tools like mine could onboard your users in one click — every integration built on you gets better, and you keep control of scopes and revocation.

I've attached a one-page demo document with the full verification transcript. Happy to jump on a call, or just start with a PR — whichever is more useful to you.

Best,
Sagar Shah
saumil@tempbutton.com · github.com/MrSagarShah

---

*Attachment: DEMO.pdf*

## Notes before sending (not part of the email)

- `hi@img2html.com` is the maintainer email on their official npm SDK (`upload-post` package) — likely Juan Carlos's; img2html appears to be their parent project/company.
- Verify the npm 404 is still true right before sending (`npm view @upload-post/mcp`) — if they've published in the meantime, drop point 1 and lead with the demo.
- The X post is on the "Sarah" test account — if you'd rather the proof post live on a more real-looking account, publish one via the tempbutton profile first and swap the link.
