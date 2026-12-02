import { z } from "zod";

export const meResponseSchema = z.object({
  code: z.literal("200"),
  data: z.object({
    id: z.string().uuid(),
    username: z.string(),
    email: z.string(),
    roles: z.array(z.enum(["USER", "ADMIN"])),
    permissions: z.array(z.string()),
  }),
});

export type AdminUser = z.infer<typeof meResponseSchema>["data"];

export type SessionResult =
  | { status: "authenticated"; user: AdminUser }
  | { status: "unauthenticated" | "forbidden" | "unavailable" };

export function isAdmin(user: AdminUser): boolean {
  return user.roles.length === 1 && user.roles[0] === "ADMIN";
}
