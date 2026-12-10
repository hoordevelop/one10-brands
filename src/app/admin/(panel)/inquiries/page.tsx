import { AdminFrame } from "@/components/admin-shell";
import { sql } from "@/lib/db";

export const metadata = { title: "Inquiries" };

type Inquiry = {
  id: string;
  created_at: string | Date;
  full_name: string;
  business_name: string;
  email: string;
  whatsapp: string;
  service: string;
  budget: string | null;
  description: string;
  email_status: string;
};

function when(value: string | Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date)} UTC`;
}

export default async function InquiriesPage() {
  const inquiries = await sql<Inquiry>(
    `select id, created_at, full_name, business_name, email, whatsapp, service, budget, description, email_status
     from inquiries order by created_at desc limit 200`,
  );
  return (
    <AdminFrame
      title="Inquiries"
      lede={
        inquiries.length === 0
          ? "No inquiries yet. Contact form submissions and HAIDER leads stay here even when email is not connected."
          : `${inquiries.length} saved. The newest 200 are shown. HAIDER leads are marked Via HAIDER.`
      }
    >
      {inquiries.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-panel px-5 py-8 text-sm text-mist">The inbox is empty.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[68rem] text-left text-sm">
            <thead className="border-b border-white/10 bg-panel text-xs tracking-[0.14em] text-mist uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Received</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Business</th>
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">WhatsApp</th>
                <th className="px-4 py-3 font-medium">Budget</th>
                <th className="px-4 py-3 font-medium">Notice</th>
                <th className="px-4 py-3 font-medium">Message</th>
              </tr>
            </thead>
            <tbody>
              {inquiries.map((item) => (
                <tr key={item.id} className="border-b border-white/10 align-top last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap text-mist">
                    <time dateTime={new Date(item.created_at).toISOString()}>{when(item.created_at)}</time>
                  </td>
                  <td className="px-4 py-3">{item.full_name}</td>
                  <td className="px-4 py-3">{item.business_name}</td>
                  <td className="px-4 py-3">{item.service}</td>
                  <td className="px-4 py-3">{item.email}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{item.whatsapp}</td>
                  <td className="px-4 py-3">{item.budget || "—"}</td>
                  <td className="px-4 py-3 uppercase">{item.email_status}</td>
                  <td className="max-w-sm px-4 py-3 whitespace-pre-wrap text-mist">{item.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminFrame>
  );
}
