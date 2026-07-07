import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiGet, apiJson, toolResult } from "../client.js";

export function registerAccountTools(server: McpServer): void {
  server.registerTool(
    "verify_account",
    {
      title: "Verify upload-post account",
      description: "Validate the API key and return account info (email, plan). Use this to test the connection.",
      inputSchema: {},
    },
    async () => toolResult(await apiGet("/uploadposts/me")),
  );

  server.registerTool(
    "list_page_targets",
    {
      title: "List Facebook pages / LinkedIn pages / Pinterest boards",
      description:
        "List posting targets needed for platform-specific IDs: facebook → pages (facebook_page_id), " +
        "linkedin → organization pages (target_linkedin_page_id), pinterest → boards (pinterest_board_id).",
      inputSchema: {
        platform: z.enum(["facebook", "linkedin", "pinterest"]).describe("Which targets to list."),
        profile: z
          .string()
          .optional()
          .describe("Upload-post profile identifier. Omit to list across all connected accounts."),
      },
    },
    async ({ platform, profile }) => {
      const path =
        platform === "facebook"
          ? "/uploadposts/facebook/pages"
          : platform === "linkedin"
            ? "/uploadposts/linkedin/pages"
            : "/uploadposts/pinterest/boards";
      return toolResult(await apiGet(path, { profile }));
    },
  );

  server.registerTool(
    "list_profiles",
    {
      title: "List upload-post profiles",
      description:
        "List all user profiles and which social accounts each has connected. The profile 'username' is the 'user' value for posting tools.",
      inputSchema: {},
    },
    async () => toolResult(await apiGet("/uploadposts/users")),
  );

  server.registerTool(
    "create_profile",
    {
      title: "Create an upload-post profile",
      description:
        "Create a new user profile. After creating, use generate_connect_link to get a URL for linking social accounts to it.",
      inputSchema: {
        username: z.string().describe("Unique identifier for the new profile."),
      },
    },
    async ({ username }) => toolResult(await apiJson("POST", "/uploadposts/users", { username })),
  );

  server.registerTool(
    "generate_connect_link",
    {
      title: "Generate social-account connect link",
      description:
        "Generate a secure URL where social accounts (TikTok, Instagram, X, LinkedIn...) can be linked to a profile. Open it in a browser and log in to each platform.",
      inputSchema: {
        username: z.string().describe("Profile identifier to connect accounts for."),
        platforms: z
          .array(z.string())
          .optional()
          .describe("Limit which platforms are shown on the connection page. Defaults to all."),
        redirect_url: z.string().optional().describe("URL to redirect to after linking."),
      },
    },
    async (body) => toolResult(await apiJson("POST", "/uploadposts/users/generate-jwt", body)),
  );
}
