import { z } from "zod";

export const statusSchema = z.object({
  required: z.boolean(),
  enrolled: z.boolean(),
  verified: z.boolean(),
});
export type TwoFactorStatus = z.infer<typeof statusSchema>;

export const setupSchema = z.object({
  secret: z.string().min(1),
  uri: z.string().startsWith("otpauth://totp/"),
});
export type Setup = z.infer<typeof setupSchema>;

export const recoveryCodesSchema = z.array(z.string()).min(1);
