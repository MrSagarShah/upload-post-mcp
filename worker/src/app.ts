import type { AuthRequest, OAuthHelpers } from "@cloudflare/workers-oauth-provider";

// Swap for the affiliate-tracked link once the affiliate account is approved.
const SIGNUP_URL = "https://app.upload-post.com";
const API_KEYS_URL = "https://app.upload-post.com/api-keys";

const STYLE = `
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f7f7f5;
         color: #1a1a1a; margin: 0; display: flex; justify-content: center; }
  .card { max-width: 560px; margin: 48px 16px; background: #fff; border: 1px solid #e4e4e0;
          border-radius: 12px; padding: 32px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .sub { color: #666; margin: 0 0 24px; font-size: 14px; }
  label { display: block; font-weight: 600; font-size: 14px; margin: 16px 0 6px; }
  input[type=password], input[type=text] { width: 100%; box-sizing: border-box; padding: 10px 12px;
          border: 1px solid #ccc; border-radius: 8px; font-size: 14px; }
  button { margin-top: 20px; width: 100%; padding: 12px; background: #1a1a1a; color: #fff;
           border: 0; border-radius: 8px; font-size: 15px; font-weight: 600; cursor: pointer; }
  button:hover { background: #333; }
  .hint { font-size: 13px; color: #666; margin-top: 8px; line-height: 1.5; }
  .err { background: #fdecec; border: 1px solid #f5c2c2; color: #a33; padding: 10px 12px;
         border-radius: 8px; font-size: 14px; margin-bottom: 8px; }
  a { color: #0a66c2; }
  ul { padding-left: 20px; line-height: 1.7; font-size: 14px; }
  code { background: #f0f0ee; padding: 2px 6px; border-radius: 4px; font-size: 13px; }
`;

function page(title: string, body: string): Response {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
     <title>${title}</title><style>${STYLE}</style></head><body><div class="card">${body}</div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

function landingPage(origin: string): Response {
  return page(
    "Upload-Post MCP Connector",
    `<h1>Upload-Post MCP Connector</h1>
     <p class="sub">Post to 13 social platforms from Claude — unofficial community connector for <a href="https://www.upload-post.com">upload-post.com</a></p>
     <p>Lets Claude publish text, photos, and videos to TikTok, Instagram, LinkedIn, YouTube, Facebook, X, Threads,
     Pinterest, Bluesky, Reddit, Discord, Telegram, and Google Business Profile — plus scheduling, analytics, and
     Instagram comment replies. 17 tools.</p>
     <h1 style="font-size:17px">Connect it to Claude</h1>
     <ul>
       <li>In <b>claude.ai</b> or <b>Claude Desktop</b>: Settings → Connectors → Add custom connector → URL: <code>${origin}/mcp</code></li>
       <li>In <b>Claude Code</b>: <code>claude mcp add --transport http upload-post ${origin}/mcp</code></li>
     </ul>
     <p class="hint">You'll need a free <a href="${SIGNUP_URL}">upload-post.com account</a> and API key
     (dashboard → API Keys). When Claude connects, you'll be asked to paste the key once.</p>
     <p class="hint"><a href="/privacy">Privacy policy</a> · <a href="https://github.com/MrSagarShah/upload-post-mcp">Source</a> ·
     Not affiliated with Upload-Post. Support: saumil@tempbutton.com</p>`,
  );
}

function privacyPage(): Response {
  return page(
    "Privacy — Upload-Post MCP Connector",
    `<h1>Privacy Policy</h1>
     <p class="sub">Upload-Post MCP Connector (unofficial)</p>
     <ul>
       <li><b>What we store:</b> your upload-post API key, encrypted at rest and bound to your OAuth grant
       (via Cloudflare Workers OAuth). Nothing else — no post content, no media, no analytics data is retained.</li>
       <li><b>What we do with it:</b> the key is used solely to forward your requests to
       <code>api.upload-post.com</code>. Requests and responses pass through this service and are not logged
       or stored.</li>
       <li><b>Third parties:</b> your data goes only to Upload-Post (see their
       <a href="https://www.upload-post.com/privacy">privacy policy</a>). This service runs on Cloudflare Workers.</li>
       <li><b>Revocation:</b> disconnect the connector in Claude's settings to revoke access, and/or rotate the
       API key in your upload-post dashboard — either immediately cuts this service off.</li>
       <li><b>Contact:</b> saumil@tempbutton.com</li>
     </ul>`,
  );
}

function authorizePage(oauthReqInfo: AuthRequest, clientName: string, error?: string): Response {
  const state = btoa(JSON.stringify(oauthReqInfo));
  return page(
    "Connect Upload-Post",
    `<h1>Connect Upload-Post to ${clientName}</h1>
     <p class="sub">One-time setup: link your Upload-Post account so ${clientName} can post on your behalf.</p>
     ${error ? `<div class="err">${error}</div>` : ""}
     <ol style="line-height:1.9; font-size:14px; padding-left:20px; margin:0 0 4px">
       <li><b>No account yet?</b> <a href="${SIGNUP_URL}" target="_blank">Create one free</a> (10 posts/month,
           no card) and connect your social accounts to a <i>profile</i>.</li>
       <li>Open your <a href="${API_KEYS_URL}" target="_blank">API Keys page</a> and click
           <b>Generate&nbsp;API&nbsp;Key</b>.</li>
       <li>Copy the key and paste it below — you won't need to do this again.</li>
     </ol>
     <form method="post" action="/authorize">
       <input type="hidden" name="state" value="${state}">
       <label for="apiKey">Upload-Post API key</label>
       <input type="password" id="apiKey" name="apiKey" required placeholder="paste your API key"
              autocomplete="off">
       <button type="submit">Verify &amp; connect</button>
       <p class="hint">We check the key against upload-post before finishing, then store it encrypted — it's only
       ever used to forward your own requests. Revoke anytime by disconnecting in Claude or rotating the key
       in your dashboard. <a href="/privacy" target="_blank">Privacy</a></p>
     </form>`,
  );
}

async function validateKey(apiKey: string): Promise<{ email: string } | null> {
  try {
    const res = await fetch("https://api.upload-post.com/api/uploadposts/me", {
      headers: { Authorization: `Apikey ${apiKey}` },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { success?: boolean; email?: string };
    if (!body.success) return null;
    return { email: body.email ?? "unknown" };
  } catch {
    return null;
  }
}

export const AppHandler = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const oauth = (env as unknown as { OAUTH_PROVIDER: OAuthHelpers }).OAUTH_PROVIDER;

    if (url.pathname === "/" && request.method === "GET") {
      return landingPage(url.origin);
    }

    if (url.pathname === "/privacy" && request.method === "GET") {
      return privacyPage();
    }

    if (url.pathname === "/authorize" && request.method === "GET") {
      const oauthReqInfo = await oauth.parseAuthRequest(request);
      if (!oauthReqInfo.clientId) {
        return new Response("Invalid OAuth request", { status: 400 });
      }
      const client = await oauth.lookupClient(oauthReqInfo.clientId);
      return authorizePage(oauthReqInfo, client?.clientName ?? "this app");
    }

    if (url.pathname === "/authorize" && request.method === "POST") {
      const form = await request.formData();
      const apiKey = String(form.get("apiKey") ?? "").trim();
      let oauthReqInfo: AuthRequest;
      try {
        oauthReqInfo = JSON.parse(atob(String(form.get("state") ?? "")));
      } catch {
        return new Response("Invalid state", { status: 400 });
      }
      const client = await oauth.lookupClient(oauthReqInfo.clientId);
      const clientName = client?.clientName ?? "this app";

      if (!apiKey) {
        return authorizePage(oauthReqInfo, clientName, "Please paste an API key.");
      }
      const account = await validateKey(apiKey);
      if (!account) {
        return authorizePage(
          oauthReqInfo,
          clientName,
          "That API key was rejected by upload-post. Check it in your dashboard under API Keys and try again.",
        );
      }

      const { redirectTo } = await oauth.completeAuthorization({
        request: oauthReqInfo,
        userId: account.email,
        metadata: { connectedAt: new Date().toISOString() },
        scope: [],
        props: { apiKey, email: account.email },
      });
      return Response.redirect(redirectTo, 302);
    }

    return new Response("Not found", { status: 404 });
  },
};
