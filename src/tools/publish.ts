import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  apiUpload,
  appendFields,
  appendMedia,
  toolResult,
  type FormValue,
} from "../client.js";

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
  platforms: z
    .array(z.enum(ALL_PLATFORMS))
    .min(1)
    .describe("Target platform(s)."),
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
    .describe("Schedule into the next available queue slot instead. Cannot combine with scheduled_date."),
  async_upload: z
    .boolean()
    .optional()
    .describe("Return immediately with a request_id and process in background (poll with get_upload_status)."),
  first_comment: z
    .string()
    .optional()
    .describe("Automatically post this as the first comment after publishing."),
  facebook_page_id: z
    .string()
    .optional()
    .describe("Facebook Page ID — required when platforms includes facebook (auto-detected if only one page). Use list_page_targets to find it."),
  subreddit: z
    .string()
    .optional()
    .describe("Subreddit name without 'r/' — required when platforms includes reddit."),
  pinterest_board_id: z
    .string()
    .optional()
    .describe("Pinterest board ID — required when platforms includes pinterest. Use list_page_targets to find it."),
  target_linkedin_page_id: z
    .string()
    .optional()
    .describe("LinkedIn organization page ID to post as a company page instead of the personal profile."),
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

export function registerPublishTools(server: McpServer): void {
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
      return toolResult(await apiUpload("/upload_text", form));
    },
  );

  server.registerTool(
    "post_photos",
    {
      title: "Post photos to social platforms",
      description:
        "Publish photo(s) — including carousels — to instagram, tiktok, linkedin, facebook, x, threads, pinterest, bluesky, discord, telegram. " +
        "Each photo can be a local file path or a public http(s) URL.",
      inputSchema: {
        ...commonShape,
        photos: z
          .array(z.string())
          .min(1)
          .describe("Photo(s): local file paths or public URLs. Multiple items become a carousel where supported."),
      },
    },
    async ({ photos, ...args }) => {
      const form = buildCommonForm(args as CommonArgs);
      for (const photo of photos) await appendMedia(form, "photos[]", photo);
      return toolResult(await apiUpload("/upload_photos", form));
    },
  );

  server.registerTool(
    "post_video",
    {
      title: "Post a video to social platforms",
      description:
        "Publish a video to tiktok, instagram (reels/stories), youtube, linkedin, facebook, x, threads, pinterest, bluesky, discord, telegram. " +
        "The video can be a local file path or a public http(s) URL. 'title' is required for YouTube and Reddit. " +
        "YouTube extras (tags, categoryId, privacyStatus...), Instagram media_type, TikTok privacy etc. go in extra_params.",
      inputSchema: {
        ...commonShape,
        video: z.string().describe("Video: local file path or public URL."),
        youtube_privacy: z
          .enum(["public", "unlisted", "private"])
          .optional()
          .describe("YouTube privacyStatus."),
        thumbnail: z
          .string()
          .optional()
          .describe("YouTube custom thumbnail: local file path or public URL (max 2MB)."),
      },
    },
    async ({ video, youtube_privacy, thumbnail, ...args }) => {
      const form = buildCommonForm(args as CommonArgs);
      await appendMedia(form, "video", video);
      appendFields(form, { privacyStatus: youtube_privacy });
      if (thumbnail) {
        if (/^https?:\/\//i.test(thumbnail)) appendFields(form, { thumbnail_url: thumbnail });
        else await appendMedia(form, "thumbnail", thumbnail);
      }
      return toolResult(await apiUpload("/upload", form));
    },
  );
}
