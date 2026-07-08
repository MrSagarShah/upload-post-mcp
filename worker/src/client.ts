const BASE_URL = "https://api.upload-post.com/api";

export class UploadPostError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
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
    throw new UploadPostError(message, res.status);
  }
  return body;
}

export async function apiGet(
  apiKey: string,
  path: string,
  query?: Record<string, string | number | undefined>,
): Promise<unknown> {
  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: { Authorization: `Apikey ${apiKey}` },
  });
  return handleResponse(res);
}

export async function apiJson(
  apiKey: string,
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: Record<string, unknown>,
): Promise<unknown> {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: {
      Authorization: `Apikey ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return handleResponse(res);
}

export type FormValue = string | number | boolean | string[] | undefined;

/**
 * The hosted connector runs in Cloudflare's cloud and has no access to the
 * user's filesystem — media must be public http(s) URLs (upload-post fetches
 * them server-side). Local file paths are only supported by the local npm
 * connector (upload-post-mcp).
 */
export function appendMedia(form: FormData, field: string, value: string): void {
  if (!/^https?:\/\//i.test(value)) {
    throw new Error(
      `'${field}' must be a public http(s) URL in the hosted connector. ` +
        "Local file paths only work with the local connector (npm: upload-post-mcp).",
    );
  }
  form.append(field, value);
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

export async function apiUpload(apiKey: string, path: string, form: FormData): Promise<unknown> {
  const res = await fetch(BASE_URL + path, {
    method: "POST",
    headers: {
      Authorization: `Apikey ${apiKey}`,
      "Idempotency-Key": crypto.randomUUID(),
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
