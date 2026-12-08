import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { adminConfigured, readSession } from "@/lib/auth";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!adminConfigured() || !(await readSession())) redirect("/admin/login");
  return <AdminShell>{children}</AdminShell>;
}
