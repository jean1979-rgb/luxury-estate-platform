import "server-only";

const ALLOWED_ORIGINS = new Set([
  "https://privateestatesmexico.com",
  "https://www.privateestatesmexico.com",
]);

export const INTELLIGENCE_MAX_BODY_BYTES = 16384;

export class IntelligenceRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "IntelligenceRequestError";
  }
}

export function requireIntelligenceOrigin(
  request: Request
): void {
  const origin = request.headers.get("origin");

  const localAllowed =
    process.env.NODE_ENV === "development" &&
    (
      origin === "http://localhost:3000" ||
      origin === "http://127.0.0.1:3000"
    );

  if (
    !origin ||
    (!ALLOWED_ORIGINS.has(origin) && !localAllowed)
  ) {
    throw new IntelligenceRequestError(
      403,
      "INVALID_ORIGIN"
    );
  }

  const fetchSite =
    request.headers.get("sec-fetch-site");

  if (
    fetchSite &&
    fetchSite !== "same-origin"
  ) {
    throw new IntelligenceRequestError(
      403,
      "INVALID_FETCH_SITE"
    );
  }
}

export async function readIntelligenceJson(
  request: Request,
  maxBytes: number = INTELLIGENCE_MAX_BODY_BYTES
): Promise<unknown> {
  const contentType =
    request.headers.get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

  if (contentType !== "application/json") {
    throw new IntelligenceRequestError(
      415,
      "INVALID_CONTENT_TYPE"
    );
  }

  const declaredLength =
    request.headers.get("content-length");

  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) {
      throw new IntelligenceRequestError(
        400,
        "INVALID_CONTENT_LENGTH"
      );
    }

    if (Number(declaredLength) > maxBytes) {
      throw new IntelligenceRequestError(
        413,
        "BODY_TOO_LARGE"
      );
    }
  }

  if (!request.body) {
    throw new IntelligenceRequestError(
      400,
      "EMPTY_BODY"
    );
  }

  const reader = request.body.getReader();

  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      total += value.byteLength;

      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);

        throw new IntelligenceRequestError(
          413,
          "BODY_TOO_LARGE"
        );
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder(
      "utf-8",
      { fatal: true }
    ).decode(bytes);

    return JSON.parse(text) as unknown;

  } catch {
    throw new IntelligenceRequestError(
      400,
      "INVALID_JSON"
    );
  }
}

export function intelligenceResponseHeaders() {
  return {
    "Cache-Control": "no-store, private",
    "X-Content-Type-Options": "nosniff",
  };
}
