import "server-only";

import { cookies } from "next/headers";

import type { SessionResult } from "./types";
import { ACCESS_COOKIE, fetchSession } from "./upstream";

export async function getServerSession(): Promise<SessionResult> {
  return fetchSession((await cookies()).get(ACCESS_COOKIE)?.value);
}
