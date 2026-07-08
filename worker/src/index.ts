import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { UploadPostMCP } from "./mcp";
import { AppHandler } from "./app";

export { UploadPostMCP };

export default new OAuthProvider({
  apiHandlers: {
    // Streamable HTTP (what claude.ai / Claude Code use)
    "/mcp": UploadPostMCP.serve("/mcp"),
    // Legacy SSE transport for older MCP clients
    "/sse": UploadPostMCP.serveSSE("/sse"),
  },
  defaultHandler: AppHandler,
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/token",
  clientRegistrationEndpoint: "/register",
});
