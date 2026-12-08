import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "Portfolio" };

export default async function PortfolioAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame title="Portfolio" lede="Projects on the work page. Keep Sample checked until a card is a real project.">
      <StudioEditor only={["portfolio"]} {...data} />
    </AdminFrame>
  );
}
