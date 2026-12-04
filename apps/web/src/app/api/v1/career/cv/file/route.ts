// CV upload and download, streamed as a PDF instead of JSON. Same rules as
// the career proxy next to it: cookie in, Bearer token out, no refresh here.

import { NextRequest, NextResponse } from "next/server";

import {
  NO_STORE_HEADERS,
  gatewayClientHeaders,
  isSameOrigin,
  isTimeoutError,
  readSessionCookies,
  resolveGatewayEndpoint,
} from "@/features/auth/lib/auth-upstream";
import { MAX_CV_BYTES } from "@/features/cv/lib/cv-rules";

const UPSTREAM_TIMEOUT_MS = 15_000;
const MAX_NAME_HEADER = 2_000;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ code: String(status), message }, { status, headers: NO_STORE_HEADERS });
}

/** Reads at most the size limit, so a huge body is never held in memory. */
async function readLimited(request: NextRequest): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_CV_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_CV_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

/** Errors (and the upload answer) are JSON envelopes with client-safe messages. */
async function passEnvelope(upstream: Response): Promise<NextResponse> {
  if (upstream.status === 401) return errorResponse("Unauthorized", 401);
  if (upstream.status === 403) return errorResponse("Forbidden", 403);

  const raw: unknown = await upstream.json().catch(() => null);
  const isEnvelope =
    raw !== null &&
    typeof raw === "object" &&
    typeof (raw as { code?: unknown }).code === "string" &&
    typeof (raw as { message?: unknown }).message === "string";

  if (!isEnvelope || (upstream.status >= 500 && upstream.status !== 503)) {
    const status = [502, 503, 504].includes(upstream.status) ? upstream.status : 502;
    return errorResponse("CV service is temporarily unavailable", status);
  }
  return NextResponse.json(raw, { status: upstream.status, headers: NO_STORE_HEADERS });
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  if (!isSameOrigin(request)) return errorResponse("Forbidden request origin", 403);
  if (request.headers.get("content-type") !== "application/pdf") {
    return errorResponse("Only PDF files are accepted", 415);
  }

  const { accessToken } = readSessionCookies(request);
  if (!accessToken) return errorResponse("Unauthorized", 401);

  const endpoint = resolveGatewayEndpoint("/api/career/cv/file");
  if (!endpoint) return errorResponse("Career service is not configured", 503);

  const body = await readLimited(request);
  if (body === null) return errorResponse("The file is larger than 2 MB", 413);

  // Percent-encoded by our client; anything else is dropped.
  const name = request.headers.get("x-file-name") ?? "";
  const safeName = name.length <= MAX_NAME_HEADER && /^[A-Za-z0-9\-_.!~*'()%]*$/.test(name) ? name : "";

  try {
    const upstream = await fetch(endpoint, {
      method: "PUT",
      headers: {
        ...gatewayClientHeaders(request),
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/pdf",
        ...(safeName ? { "X-File-Name": safeName } : {}),
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    return await passEnvelope(upstream);
  } catch (error) {
    return isTimeoutError(error)
      ? errorResponse("The upload timed out", 504)
      : errorResponse("Unable to connect to career service", 503);
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Another site must not be able to spend the user's daily downloads.
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return errorResponse("Forbidden request origin", 403);
  }

  const { accessToken } = readSessionCookies(request);
  if (!accessToken) return errorResponse("Unauthorized", 401);

  const endpoint = resolveGatewayEndpoint("/api/career/cv/file");
  if (!endpoint) return errorResponse("Career service is not configured", 503);

  try {
    const upstream = await fetch(endpoint, {
      headers: {
        ...gatewayClientHeaders(request),
        Accept: "application/pdf, application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstream.ok) return await passEnvelope(upstream);
    if (upstream.headers.get("content-type") !== "application/pdf") {
      return errorResponse("Invalid career service response", 502);
    }

    return new NextResponse(await upstream.arrayBuffer(), {
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return isTimeoutError(error)
      ? errorResponse("The download timed out", 504)
      : errorResponse("Unable to connect to career service", 503);
  }
}
