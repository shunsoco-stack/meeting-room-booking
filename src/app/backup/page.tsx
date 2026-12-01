import type { Metadata } from "next";
import { BackupView } from "@/components/backup-view";

export const metadata: Metadata = { title: "バックアップ" };

export default function BackupPage() {
  return <BackupView />;
}
