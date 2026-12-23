import { ToastProvider } from "@/components/client-ui";
import { MobileNav, Sidebar } from "@/components/nav";
import { requireProfile } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { full_name, role } = await requireProfile();
  return (
    <ToastProvider>
      <Sidebar name={full_name} role={role} />
      <MobileNav name={full_name} role={role} />
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:ml-66 lg:w-[calc(100%-16.5rem)] lg:px-9 lg:pb-12 lg:pt-9">
        {children}
      </main>
    </ToastProvider>
  );
}
