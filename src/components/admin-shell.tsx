import { AdminNav } from "@/components/admin-nav";

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="md:flex">
      <AdminNav />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function AdminFrame({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="px-5 py-8 md:px-10">
      <h1 className="font-display text-5xl">{title}</h1>
      {lede ? <p className="mt-3 max-w-2xl text-sm leading-6 text-mist">{lede}</p> : null}
      <div className="mt-8">{children}</div>
    </div>
  );
}
