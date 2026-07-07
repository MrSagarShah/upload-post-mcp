import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiGet, apiJson, toolResult } from "../client.js";

export function registerEngageTools(server: McpServer): void {
  server.registerTool(
    "get_comments",
    {
      title: "Get Instagram post comments",
      description:
        "Retrieve comments on an Instagram post/reel. Provide post_id or post_url. Paginate with the returned next_cursor.",
      inputSchema: {
        user: z.string().describe("Upload-post profile identifier."),
        post_id: z.string().optional().describe("Numeric Instagram media ID."),
        post_url: z.string().optional().describe("Full Instagram post or reel URL (alternative to post_id)."),
        limit: z.number().int().min(1).max(50).optional().describe("Comments per page (max 50)."),
        after: z.string().optional().describe("Pagination cursor from the previous response."),
      },
    },
    async (args) =>
      toolResult(await apiGet("/uploadposts/comments", { platform: "instagram", ...args })),
  );

  server.registerTool(
    "reply_to_comment",
    {
      title: "Reply to an Instagram comment (private DM)",
      description:
        "Send a private reply DM to the author of an Instagram comment (comment_id comes from get_comments).",
      inputSchema: {
        user: z.string().describe("Upload-post profile identifier."),
        comment_id: z.string().describe("ID of the comment to reply to."),
        message: z.string().describe("The private reply message text."),
      },
    },
    async ({ user, comment_id, message }) =>
      toolResult(
        await apiJson("POST", "/uploadposts/comments/reply", {
          platform: "instagram",
          user,
          comment_id,
          message,
        }),
      ),
  );
}
