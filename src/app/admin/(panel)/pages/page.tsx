import Link from "next/link";
import { AdminFrame } from "@/components/admin-shell";
import { publicPages } from "@/lib/admin-pages";
import { getSiteUrl } from "@/lib/site-url";

export const metadata = { title: "Pages" };

export default async function PagesAdminPage() {
  const siteUrl = await getSiteUrl();
  const pages = publicPages();
  return (
    <AdminFrame
      title="Pages"
      lede="Every public page. Sections this panel can save open on the right. About, privacy, and terms stay in the repository."
    >
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-white/10 text-xs tracking-[0.14em] text-mist uppercase">
            <tr>
              <th className="px-4 py-3 font-normal">Page</th>
              <th className="px-4 py-3 font-normal">Where the copy lives</th>
              <th className="px-4 py-3 font-normal">Edit</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((page) => (
              <tr key={page.path} className="border-b border-white/10 last:border-0">
                <td className="px-4 py-3">
                  <a className="text-white underline" href={`${siteUrl}${page.path === "/" ? "/" : page.path}`}>
                    {page.title}
                  </a>
                  <p className="mt-1 text-xs text-mist">{page.path}</p>
                </td>
                <td className="px-4 py-3 text-mist">{page.source}</td>
                <td className="px-4 py-3">
                  {page.editHref ? (
                    <Link href={page.editHref} className="text-white underline">
                      Open
                    </Link>
                  ) : (
                    <span className="text-mist">In the repository</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminFrame>
  );
}
