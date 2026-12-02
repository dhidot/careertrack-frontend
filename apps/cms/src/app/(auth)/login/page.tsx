import type { Metadata } from "next";

import { Card, CardContent } from "@careertrack/ui/components/card";

import { AdminBrand } from "@/features/auth/components/admin-brand";
import { AdminThemeToggle } from "@/features/auth/components/admin-theme-toggle";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-8 bg-muted/40 p-6">
      <div className="absolute top-4 right-4">
        <AdminThemeToggle />
      </div>
      <AdminBrand />
      <Card className="w-full max-w-md">
        <CardContent className="space-y-6 py-4">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold">Masuk ke panel admin</h1>
            <p className="text-sm text-muted-foreground">
              Khusus pengelola CareerTrack.
            </p>
          </div>
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
