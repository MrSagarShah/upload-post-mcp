import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiGet, toolResult } from "../client.js";

export function registerInsightTools(server: McpServer): void {
  server.registerTool(
    "get_upload_status",
    {
      title: "Get upload status",
      description:
        "Check the progress/result of an async upload (by request_id) or a scheduled post (by job_id). Provide one of the two.",
      inputSchema: {
        request_id: z.string().optional().describe("request_id returned when async_upload=true."),
        job_id: z.string().optional().describe("job_id returned for scheduled posts."),
      },
    },
    async ({ request_id, job_id }) =>
      toolResult(await apiGet("/uploadposts/status", { request_id, job_id })),
  );

  server.registerTool(
    "get_history",
    {
      title: "Get upload history",
      description: "Retrieve paginated history of past uploads with their platforms, status, and post URLs.",
      inputSchema: {
        page: z.number().int().min(1).optional().describe("Page number (default 1)."),
        limit: z.number().int().min(1).max(100).optional().describe("Items per page."),
      },
    },
    async ({ page, limit }) => toolResult(await apiGet("/uploadposts/history", { page, limit })),
  );

  server.registerTool(
    "get_profile_analytics",
    {
      title: "Get profile analytics",
      description:
        "Fetch account-level metrics (followers, reach, views, likes, comments, shares...) for a profile's connected platforms.",
      inputSchema: {
        profile_username: z.string().describe("Upload-post profile identifier."),
        platforms: z
          .string()
          .describe(
            "Comma-separated platforms: instagram, tiktok, linkedin, facebook, x, youtube, threads, pinterest, reddit.",
          ),
        page_id: z.string().optional().describe("Facebook Page ID — required for Facebook analytics."),
        page_urn: z
          .string()
          .optional()
          .describe("LinkedIn organization URN/ID for page analytics (defaults to personal profile)."),
      },
    },
    async ({ profile_username, ...query }) =>
      toolResult(await apiGet(`/analytics/${encodeURIComponent(profile_username)}`, query)),
  );

  server.registerTool(
    "list_media",
    {
      title: "List recent posts on a platform",
      description:
        "List recent posts/media published on a connected platform account (instagram, tiktok, youtube, linkedin, facebook, x, threads, pinterest, bluesky, reddit).",
      inputSchema: {
        platform: z.string().describe("Platform to list media from."),
        user: z.string().describe("Upload-post profile identifier."),
        page_urn: z
          .string()
          .optional()
          .describe("LinkedIn only: organization ID to fetch a company page's posts."),
      },
    },
    async (query) => toolResult(await apiGet("/uploadposts/media", query)),
  );
}
