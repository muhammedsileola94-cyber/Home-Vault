import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-forest lg:grid lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col justify-between gap-8 px-6 pb-9 pt-10 text-cream lg:p-14">
        <Logo />
        <p className="max-w-md text-3xl font-bold leading-tight tracking-tight lg:text-5xl">
          Every Collection. Every Record. Accounted For.
        </p>
        <p className="hidden text-sage lg:block">The family record book for the shop.</p>
      </div>
      <div className="flex flex-1 justify-center rounded-t-[2rem] bg-cream px-6 py-9 lg:items-center lg:rounded-l-[2.5rem] lg:rounded-tr-none">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </main>
  );
}
