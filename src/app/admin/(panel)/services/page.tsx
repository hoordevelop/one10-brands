import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "Services" };

export default async function ServicesAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame
      title="Services"
      lede="Summary, outcome, and opening paragraph. The rest of each service page stays in the content file."
    >
      <StudioEditor only={["services"]} {...data} />
    </AdminFrame>
  );
}
