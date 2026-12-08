import { z } from "zod";

import { emailField, passwordField } from "./register-schema";

// Auth gives the same answer whether or not the email has an account.
export const FORGOT_PASSWORD_SENT =
  "If an account exists for this email, we sent a link to reset the password.";

// Auth's answer for a used, expired, replaced, or unknown link.
export const INVALID_RESET_LINK = "This reset link is invalid or has expired.";

/** Reset tokens are 32 random bytes as unpadded Base64URL: 43 characters. */
export const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

// "Forgot password" form and BFF payload.
export const forgotPasswordSchema = z.strictObject({
  email: emailField,
});

// Payload accepted by the BFF. No confirmPassword.
export const resetPasswordRequestSchema = z.strictObject({
  token: z.string().regex(RESET_TOKEN_PATTERN, "Invalid reset link"),
  newPassword: passwordField,
});

// "New password" form.
export const resetPasswordFormSchema = z
  .strictObject({
    newPassword: passwordField,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;
