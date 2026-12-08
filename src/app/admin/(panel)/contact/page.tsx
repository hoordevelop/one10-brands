import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "Contact" };

export default async function ContactAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame title="Contact" lede="WhatsApp, the public email, and social links. Blank fields keep the current published values.">
      <StudioEditor only={["contact"]} {...data} />
    </AdminFrame>
  );
}
