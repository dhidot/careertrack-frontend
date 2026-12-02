import { AdminPage } from "@/features/auth/components/admin-page";

export default function HomePage() {
  return (
    <AdminPage>
      <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold">Panel admin</h1>
        <p className="mt-2 text-muted-foreground">
          Kamu sudah masuk. Daftar user akan tampil di sini.
        </p>
      </main>
    </AdminPage>
  );
}
