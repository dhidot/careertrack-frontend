import { ThemeToggle } from "@careertrack/ui/components/theme-toggle";

const LABELS = {
  toLight: "Ganti ke mode terang",
  toDark: "Ganti ke mode gelap",
  loading: "Ganti tema warna",
};

export function AdminThemeToggle() {
  return <ThemeToggle labels={LABELS} />;
}
