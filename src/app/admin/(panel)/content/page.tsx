import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "Content" };

export default async function ContentAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame
      title="Content"
      lede="The same saves as the separate sections: contact, services, FAQs, portfolio, and testimonials."
    >
      <StudioEditor {...data} />
    </AdminFrame>
  );
}
