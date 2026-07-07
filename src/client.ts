import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { randomUUID } from "node:crypto";

const BASE_URL = "https://api.upload-post.com/api";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".heic": "image/heic",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".m4v": "video/x-m4v",
  ".webm": "video/webm",
  ".avi": "video/x-msvideo",
  ".mkv": "video/x-matroska",
};

export class UploadPostError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
  }
}

function apiKey(): string {
  const key = process.env.UPLOAD_POST_API_KEY;
  if (!key) {
    throw new Error(
      "UPLOAD_POST_API_KEY is not set. Get an API key from https://app.upload-post.com (Settings → API Keys) " +
        "and register the server with it, e.g.: claude mcp add upload-post --scope user " +
        "--env UPLOAD_POST_API_KEY=<key> -- node <path>/dist/index.js",
    );
  }
  return key;
}

async function handleResponse(res: Response): Promise<unknown> {
  const text = await res.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  if (!res.ok) {
    let message = `upload-post API error ${res.status}`;
    if (body && typeof body === "object") {
      const b = body as Record<string, unknown>;
      if (typeof b.message === "string") message += `: ${b.message}`;
      else if (typeof b.error === "string") message += `: ${b.error}`;
      if (res.status === 429 && b.usage) {
        message += ` — monthly quota exhausted (usage: ${JSON.stringify(b.usage)})`;
      }
    } else if (typeof body === "string" && body) {
      message += `: ${body.slice(0, 300)}`;
    }
    throw new UploadPostError(message, res.status, body);
  }
  return body;
}

export async function apiGet(
  path: string,
  query?: Record<string, string | number | undefined>,
): Promise<unknown> {
  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: { Authorization: `Apikey ${apiKey()}` },
  });
  return handleResponse(res);
}

export async function apiJson(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: Record<string, unknown>,
): Promise<unknown> {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: {
      Authorization: `Apikey ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return handleResponse(res);
}

export type FormValue = string | number | boolean | string[] | undefined;

/**
 * Media params accept either an http(s) URL (passed through as a string field,
 * upload-post fetches it server-side) or a local file path (streamed as a file part).
 */
export async function appendMedia(
  form: FormData,
  field: string,
  value: string,
): Promise<void> {
  if (/^https?:\/\//i.test(value)) {
    form.append(field, value);
    return;
  }
  const buf = await readFile(value);
  const mime = MIME_BY_EXT[extname(value).toLowerCase()] ?? "application/octet-stream";
  form.append(field, new Blob([buf], { type: mime }), basename(value));
}

export function appendFields(form: FormData, fields: Record<string, FormValue>): void {
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      for (const item of v) form.append(k, item);
    } else {
      form.append(k, String(v));
    }
  }
}

export async function apiUpload(path: string, form: FormData): Promise<unknown> {
  const res = await fetch(BASE_URL + path, {
    method: "POST",
    headers: {
      Authorization: `Apikey ${apiKey()}`,
      "Idempotency-Key": randomUUID(),
    },
    body: form,
  });
  return handleResponse(res);
}

export function toolResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}
