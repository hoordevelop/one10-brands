import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "Portfolio" };

export default async function PortfolioAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame title="Portfolio" lede="Add, edit, or delete a project. Upload an image, then save. Hide a card to take it off the public site. Keep Sample checked until the work is real.">
      <StudioEditor only={["portfolio"]} {...data} />
    </AdminFrame>
  );
}
