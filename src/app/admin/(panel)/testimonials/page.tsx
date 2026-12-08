import { AdminFrame } from "@/components/admin-shell";
import { StudioEditor } from "@/components/studio";
import { loadStudioEditor } from "@/lib/studio-data";

export const metadata = { title: "Testimonials" };

export default async function TestimonialsAdminPage() {
  const data = await loadStudioEditor();
  return (
    <AdminFrame title="Testimonials" lede="A quote appears on the site only after a real client has approved it.">
      <StudioEditor only={["testimonials"]} {...data} />
    </AdminFrame>
  );
}
