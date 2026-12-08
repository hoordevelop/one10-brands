import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "FAQs" };

export default async function FaqsAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame title="FAQs" lede="Add, edit, delete, or reorder questions. Turn one off to hide it. Save to update the public FAQ. An empty save brings back the built-in questions.">
      <StudioEditor only={["faqs"]} {...data} />
    </AdminFrame>
  );
}
