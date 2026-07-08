import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  apiGet,
  apiJson,
  apiUpload,
  appendFields,
  appendMedia,
  toolResult,
  type FormValue,
} from "./client";

const ALL_PLATFORMS = [
  "tiktok",
  "instagram",
  "linkedin",
  "youtube",
  "facebook",
  "x",
  "threads",
  "pinterest",
  "bluesky",
  "reddit",
  "discord",
  "telegram",
  "google_business",
] as const;

const extraParams = z
  .record(z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]))
  .optional()
  .describe(
    "Any additional platform-specific form fields from the upload-post API docs, passed through verbatim. " +
      "Examples: {linkedin_title: '...'}, {privacy_level: 'PUBLIC_TO_EVERYONE'}, {media_type: 'REELS'}, " +
      "{poll_options: ['a','b'], poll_duration: 1440}, {'tags[]': ['tag1','tag2']}.",
  );

const commonShape = {
  user: z
    .string()
    .describe("Upload-post profile identifier whose connected social accounts will be used."),
  platforms: z.array(z.enum(ALL_PLATFORMS)).min(1).describe("Target platform(s)."),
  title: z
    .string()
    .optional()
    .describe(
      "Default post text / title / caption. Required for YouTube and Reddit; for text posts this IS the post content.",
    ),
  description: z
    .string()
    .optional()
    .describe(
      "Extended text (LinkedIn commentary, Facebook/YouTube/Pinterest/TikTok descriptions, Reddit body).",
    ),
  scheduled_date: z
    .string()
    .optional()
    .describe(
      "ISO-8601 date/time to schedule publishing (must be in the future, ≤365 days). Omit to publish now.",
    ),
  timezone: z
    .string()
    .optional()
    .describe("IANA timezone for scheduled_date (e.g. 'America/New_York'). Defaults to UTC."),
  add_to_queue: z
    .boolean()
    .optional()
    .describe(
      "Schedule into the next available queue slot instead. Cannot combine with scheduled_date.",
    ),
  async_upload: z
    .boolean()
    .optional()
    .describe(
      "Return immediately with a request_id and process in background (poll with get_upload_status).",
    ),
  first_comment: z
    .string()
    .optional()
    .describe("Automatically post this as the first comment after publishing."),
  facebook_page_id: z
    .string()
    .optional()
    .describe(
      "Facebook Page ID — required when platforms includes facebook (auto-detected if only one page). Use list_page_targets to find it.",
    ),
  subreddit: z
    .string()
    .optional()
    .describe("Subreddit name without 'r/' — required when platforms includes reddit."),
  pinterest_board_id: z
    .string()
    .optional()
    .describe(
      "Pinterest board ID — required when platforms includes pinterest. Use list_page_targets to find it.",
    ),
  target_linkedin_page_id: z
    .string()
    .optional()
    .describe(
      "LinkedIn organization page ID to post as a company page instead of the personal profile.",
    ),
  extra_params: extraParams,
};

type CommonArgs = {
  user: string;
  platforms: string[];
  title?: string;
  description?: string;
  scheduled_date?: string;
  timezone?: string;
  add_to_queue?: boolean;
  async_upload?: boolean;
  first_comment?: string;
  facebook_page_id?: string;
  subreddit?: string;
  pinterest_board_id?: string;
  target_linkedin_page_id?: string;
  extra_params?: Record<string, FormValue>;
};

function buildCommonForm(args: CommonArgs): FormData {
  const form = new FormData();
  for (const p of args.platforms) form.append("platform[]", p);
  appendFields(form, {
    user: args.user,
    title: args.title,
    description: args.description,
    scheduled_date: args.scheduled_date,
    timezone: args.timezone,
    add_to_queue: args.add_to_queue,
    async_upload: args.async_upload,
    first_comment: args.first_comment,
    facebook_page_id: args.facebook_page_id,
    subreddit: args.subreddit,
    pinterest_board_id: args.pinterest_board_id,
    target_linkedin_page_id: args.target_linkedin_page_id,
  });
  appendFields(form, args.extra_params ?? {});
  return form;
}

export function registerTools(server: McpServer, getKey: () => string): void {
  // ---- Publishing ----

  server.registerTool(
    "post_text",
    {
      title: "Post text to social platforms",
      description:
        "Publish a text-only post to one or more platforms (x, linkedin, facebook, threads, reddit, bluesky, discord, telegram, google_business). " +
        "'title' is the post content. Supports scheduling, queueing, link previews (link_url), X polls via extra_params.",
      inputSchema: {
        ...commonShape,
        title: z.string().describe("The post text content."),
        link_url: z
          .string()
          .optional()
          .describe("URL to include as a link preview card (LinkedIn, Bluesky, Facebook, Reddit)."),
      },
    },
    async ({ link_url, ...args }) => {
      const form = buildCommonForm(args as CommonArgs);
      appendFields(form, { link_url });
      return toolResult(await apiUpload(getKey(), "/upload_text", form));
    },
  );

  server.registerTool(
    "post_photos",
    {
      title: "Post photos to social platforms",
      description:
        "Publish photo(s) — including carousels — to instagram, tiktok, linkedin, facebook, x, threads, pinterest, bluesky, discord, telegram. " +
        "Each photo must be a public http(s) URL.",
      inputSchema: {
        ...commonShape,
        photos: z
          .array(z.string())
          .min(1)
          .describe("Photo URL(s) — public http(s) URLs. Multiple items become a carousel where supported."),
      },
    },
    async ({ photos, ...args }) => {
      const form = buildCommonForm(args as CommonArgs);
      for (const photo of photos) appendMedia(form, "photos[]", photo);
      return toolResult(await apiUpload(getKey(), "/upload_photos", form));
    },
  );

  server.registerTool(
    "post_video",
    {
      title: "Post a video to social platforms",
      description:
        "Publish a video to tiktok, instagram (reels/stories), youtube, linkedin, facebook, x, threads, pinterest, bluesky, discord, telegram. " +
        "The video must be a public http(s) URL. 'title' is required for YouTube and Reddit. " +
        "YouTube extras (tags, categoryId...), Instagram media_type, TikTok privacy etc. go in extra_params.",
      inputSchema: {
        ...commonShape,
        video: z.string().describe("Video URL — a public http(s) URL."),
        youtube_privacy: z
          .enum(["public", "unlisted", "private"])
          .optional()
          .describe("YouTube privacyStatus."),
        thumbnail_url: z
          .string()
          .optional()
          .describe("YouTube custom thumbnail as a public URL (max 2MB)."),
      },
    },
    async ({ video, youtube_privacy, thumbnail_url, ...args }) => {
      const form = buildCommonForm(args as CommonArgs);
      appendMedia(form, "video", video);
      appendFields(form, { privacyStatus: youtube_privacy, thumbnail_url });
      return toolResult(await apiUpload(getKey(), "/upload", form));
    },
  );

  // ---- Scheduling ----

  server.registerTool(
    "list_scheduled_posts",
    {
      title: "List scheduled posts",
      description: "List all posts scheduled for future publishing, with their job_ids.",
      inputSchema: {},
    },
    async () => toolResult(await apiGet(getKey(), "/uploadposts/schedule")),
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
      toolResult(
        await apiJson(getKey(), "PATCH", `/uploadposts/schedule/${encodeURIComponent(job_id)}`, body),
      ),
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
      toolResult(
        await apiJson(getKey(), "DELETE", `/uploadposts/schedule/${encodeURIComponent(job_id)}`),
      ),
  );

  // ---- Status & insights ----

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
      toolResult(await apiGet(getKey(), "/uploadposts/status", { request_id, job_id })),
  );

  server.registerTool(
    "get_history",
    {
      title: "Get upload history",
      description:
        "Retrieve paginated history of past uploads with their platforms, status, and post URLs.",
      inputSchema: {
        page: z.number().int().min(1).optional().describe("Page number (default 1)."),
        limit: z.number().int().min(1).max(100).optional().describe("Items per page."),
      },
    },
    async ({ page, limit }) =>
      toolResult(await apiGet(getKey(), "/uploadposts/history", { page, limit })),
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
      toolResult(await apiGet(getKey(), `/analytics/${encodeURIComponent(profile_username)}`, query)),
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
    async (query) => toolResult(await apiGet(getKey(), "/uploadposts/media", query)),
  );

  // ---- Engagement ----

  server.registerTool(
    "get_comments",
    {
      title: "Get Instagram post comments",
      description:
        "Retrieve comments on an Instagram post/reel. Provide post_id or post_url. Paginate with the returned next_cursor.",
      inputSchema: {
        user: z.string().describe("Upload-post profile identifier."),
        post_id: z.string().optional().describe("Numeric Instagram media ID."),
        post_url: z
          .string()
          .optional()
          .describe("Full Instagram post or reel URL (alternative to post_id)."),
        limit: z.number().int().min(1).max(50).optional().describe("Comments per page (max 50)."),
        after: z.string().optional().describe("Pagination cursor from the previous response."),
      },
    },
    async (args) =>
      toolResult(await apiGet(getKey(), "/uploadposts/comments", { platform: "instagram", ...args })),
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
        await apiJson(getKey(), "POST", "/uploadposts/comments/reply", {
          platform: "instagram",
          user,
          comment_id,
          message,
        }),
      ),
  );

  // ---- Account ----

  server.registerTool(
    "verify_account",
    {
      title: "Verify upload-post account",
      description:
        "Validate the API key and return account info (email, plan). Use this to test the connection.",
      inputSchema: {},
    },
    async () => toolResult(await apiGet(getKey(), "/uploadposts/me")),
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
      return toolResult(await apiGet(getKey(), path, { profile }));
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
    async () => toolResult(await apiGet(getKey(), "/uploadposts/users")),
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
    async ({ username }) =>
      toolResult(await apiJson(getKey(), "POST", "/uploadposts/users", { username })),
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
    async (body) =>
      toolResult(await apiJson(getKey(), "POST", "/uploadposts/users/generate-jwt", body)),
  );
}
