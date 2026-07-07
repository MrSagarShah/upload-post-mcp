import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiGet, apiJson, toolResult } from "../client.js";

export function registerScheduleTools(server: McpServer): void {
  server.registerTool(
    "list_scheduled_posts",
    {
      title: "List scheduled posts",
      description: "List all posts scheduled for future publishing, with their job_ids.",
      inputSchema: {},
    },
    async () => toolResult(await apiGet("/uploadposts/schedule")),
  );

  server.registerTool(
    "edit_scheduled_post",
    {
      title: "Edit a scheduled post",
      description: "Change the publish time, title, or caption of a scheduled post by job_id.",
      inputSchema: {
        job_id: z.string().describe("Job ID from list_scheduled_posts or the scheduling response."),
        scheduled_date: z
          .string()
          .optional()
          .describe("New ISO-8601 date/time in UTC (future, within 1 year)."),
        title: z.string().optional().describe("New post title/caption."),
        caption: z.string().optional().describe("New caption/description."),
      },
    },
    async ({ job_id, ...body }) =>
      toolResult(await apiJson("PATCH", `/uploadposts/schedule/${encodeURIComponent(job_id)}`, body)),
  );

  server.registerTool(
    "cancel_scheduled_post",
    {
      title: "Cancel a scheduled post",
      description: "Cancel (delete) a scheduled post by job_id so it will not be published.",
      inputSchema: {
        job_id: z.string().describe("Job ID of the scheduled post to cancel."),
      },
    },
    async ({ job_id }) =>
      toolResult(await apiJson("DELETE", `/uploadposts/schedule/${encodeURIComponent(job_id)}`)),
  );
}
