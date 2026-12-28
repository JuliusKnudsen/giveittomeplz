import type { Metadata } from "next";
import { ControlPanel } from "@/components/admin/control-panel";
import { RequireAuth } from "@/components/require-auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <RequireAuth>
      <ControlPanel />
    </RequireAuth>
  );
}
