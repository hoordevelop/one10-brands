import Link from "next/link";
import { AdminNav } from "@/components/admin-nav";
import { SignOut } from "@/components/studio";

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink md:grid md:grid-cols-[16.5rem_minmax(0,1fr)]">
      <AdminNav />
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-white/10 bg-ink/95 px-5 backdrop-blur">
          <p className="text-sm text-mist">One10 Brands</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-sm text-mist hover:text-white">
              View site
            </Link>
            <SignOut />
          </div>
        </header>
        {children}
      </div>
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
    <div className="px-5 py-8 md:px-8 lg:px-10">
      <h1 className="font-display text-4xl tracking-tight text-white sm:text-5xl">{title}</h1>
      {lede ? <p className="mt-3 max-w-2xl text-sm leading-6 text-mist">{lede}</p> : null}
      <div className="mt-8">{children}</div>
    </div>
  );
}
