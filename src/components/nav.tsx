"use client";

import {
  Banknote, ChartColumn, HandCoins, History, LayoutDashboard, LogOut, Menu, Settings, ShoppingBasket, Users, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/lib/actions";
import type { Role } from "@/lib/types";
import { Modal } from "./client-ui";
import { Logo } from "./logo";

type Item = { href: string; label: string; icon: LucideIcon };

const MAIN: Item[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/record/cash", label: "Record Cash", icon: Banknote },
  { href: "/record/food", label: "Record Food Item", icon: ShoppingBasket },
  { href: "/transactions", label: "Transaction History", icon: History },
  { href: "/payments", label: "Payments", icon: HandCoins },
  { href: "/reports", label: "Reports", icon: ChartColumn },
];
const FAMILY: Item = { href: "/family", label: "Family Members", icon: Users };
const SETTINGS: Item = { href: "/settings", label: "Settings", icon: Settings };

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Sidebar({ name, role }: { name: string; role: Role }) {
  const path = usePathname();
  const link = ({ href, label, icon: Icon }: Item) => (
    <Link key={href} href={href} aria-current={isActive(path, href) ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 font-medium transition-colors ${
        isActive(path, href) ? "bg-cream text-deep" : "text-white/85 hover:bg-white/10 hover:text-white"
      }`}>
      <Icon className="size-5 shrink-0" aria-hidden /> {label}
    </Link>
  );
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-66 flex-col overflow-y-auto bg-forest p-4 lg:flex">
      <Link href="/" className="mb-7 mt-2 rounded-lg px-2"><Logo /></Link>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {MAIN.map(link)}
        <p className="mb-1 mt-5 px-3.5 text-sm text-sage">{role === "admin" ? "Administration" : "Account"}</p>
        {role === "admin" && link(FAMILY)}
        {link(SETTINGS)}
      </nav>
      <div className="mt-auto border-t border-white/15 pt-4">
        <p className="px-3.5 font-semibold text-white">{name}</p>
        <p className="px-3.5 text-sm text-sage">{role === "admin" ? "Administrator" : "Family member"}</p>
        <form action={signOut}>
          <button className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 font-medium text-white/85 hover:bg-white/10 hover:text-white">
            <LogOut className="size-5" aria-hidden /> Logout
          </button>
        </form>
      </div>
    </aside>
  );
}

export function MobileNav({ name, role }: { name: string; role: Role }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const tab = (href: string, label: string, Icon: LucideIcon) => (
    <Link href={href} aria-current={isActive(path, href) ? "page" : undefined}
      className={`flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
        isActive(path, href) ? "text-forest" : "text-muted"
      }`}>
      <Icon className="size-6" aria-hidden /> {label}
    </Link>
  );
  // The two recording actions stand out: filled, and in the middle of the bar.
  const action = (href: string, label: string, name: string, Icon: LucideIcon, colour: string) => (
    <Link href={href} aria-label={name} aria-current={isActive(path, href) ? "page" : undefined}
      className={`mx-0.5 flex flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold text-white ${colour}`}>
      <Icon className="size-6" aria-hidden /> {label}
    </Link>
  );

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between bg-forest px-4 py-3 lg:hidden">
        <Link href="/" aria-label="HOMEVAULT dashboard"><Logo /></Link>
        <span className="truncate pl-4 text-sm font-medium text-white/90">{name}</span>
      </header>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-beige bg-white px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto grid h-14 max-w-md grid-cols-5">
          {tab("/", "Home", LayoutDashboard)}
          {action("/record/cash", "+ Cash", "Record Cash", Banknote, "bg-forest")}
          {action("/record/food", "+ Food", "Record Food Item", ShoppingBasket, "bg-warm")}
          {tab("/transactions", "History", History)}
          <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
            className={`flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              ["/payments", "/reports", "/family", "/settings"].some((p) => path.startsWith(p)) ? "text-forest" : "text-muted"
            }`}>
            <Menu className="size-6" aria-hidden /> More
          </button>
        </div>
      </nav>
      {open && (
        <Modal title="More" onClose={() => setOpen(false)}>
          <div className="-mx-2 flex flex-col">
            {[...MAIN.slice(4), ...(role === "admin" ? [FAMILY] : []), SETTINGS].map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)}
                className="flex min-h-14 items-center gap-3.5 rounded-xl px-3 text-lg font-medium hover:bg-cream">
                <Icon className="size-5.5 text-forest" aria-hidden /> {label}
              </Link>
            ))}
            <form action={signOut} className="mt-1 border-t border-beige pt-1">
              <button className="flex min-h-14 w-full items-center gap-3.5 rounded-xl px-3 text-lg font-medium text-danger hover:bg-cream">
                <LogOut className="size-5.5" aria-hidden /> Logout
              </button>
            </form>
          </div>
        </Modal>
      )}
    </>
  );
}
