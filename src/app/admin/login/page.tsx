import { redirect } from "next/navigation";
import { LoginForm } from "@/components/studio";
import { adminConfigured, readSession } from "@/lib/auth";

export default async function LoginPage() {
  if (await readSession()) redirect("/admin");
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-16">
      <div className="rounded-2xl border border-white/10 bg-panel p-6 sm:p-8">
        <p className="text-xs tracking-[0.2em] text-mist uppercase">One10</p>
        <h1 className="mt-3 font-display text-5xl">Admin</h1>
        <p className="mt-3 text-sm leading-6 text-mist">Sign in with the owner email and password.</p>
        <LoginForm locked={!adminConfigured()} />
      </div>
    </div>
  );
}
