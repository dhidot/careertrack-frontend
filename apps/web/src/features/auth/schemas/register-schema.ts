
import { z } from "zod";

import { TERMS_VERSION } from "@/features/legal/terms-version";

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
    "Please enter a valid email address"
  );

// Same rules as Auth Service. Auth also refuses common passwords
// and passwords that contain the username or email.
export const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(100, "Password must not exceed 100 characters")
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).*$/,
    "Password must contain uppercase, lowercase, and a number"
  );

const registerFields = {
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(50, "Username must not exceed 50 characters"),

  email: emailField,

  password: passwordField,
};

// Payload accepted by the Next.js BFF.
// No confirmPassword or role field.
// termsVersion is the policy date the user agreed to; Auth Service
// stores it with the account as proof of consent.
export const registerRequestSchema = z.strictObject({
  ...registerFields,
  termsVersion: z.literal(TERMS_VERSION, {
    message: "Please accept the latest Terms and Privacy Policy",
  }),
  // Cloudflare Turnstile token. Auth Service checks it.
  captchaToken: z.string().min(1).max(2048).optional(),
});

// Frontend form validation.
export const registerSchema = z
  .strictObject({
    ...registerFields,

    confirmPassword: z
      .string()
      .min(1, "Please confirm your password"),

    acceptTerms: z
      .boolean()
      .refine((accepted) => accepted, {
        message: "Please accept the Terms and Privacy Policy",
      }),
  })
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    }
  );

export type RegisterRequestValues = z.infer<
  typeof registerRequestSchema
>;

export type RegisterFormValues = z.infer<
  typeof registerSchema
>;
