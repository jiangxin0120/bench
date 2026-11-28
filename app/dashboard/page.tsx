import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "All nine Bench tools in one place. Search and launch PDF, image, text, video, GIF, and art-lookup utilities.",
};

export default function DashboardPage() {
  return <DashboardClient />;
}
