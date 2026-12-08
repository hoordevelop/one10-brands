import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "FAQs" };

export default async function FaqsAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame title="FAQs" lede="Questions on the FAQ page. Saving an empty list brings back the built-in questions.">
      <StudioEditor only={["faqs"]} {...data} />
    </AdminFrame>
  );
}
