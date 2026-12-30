"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, LayoutDashboard, FileCheck2 } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export function KlplHeader({ rightSlot }: { rightSlot?: React.ReactNode }) {
  const pathname = usePathname();

  const navLinks = [
    { href: "/apply", label: "Vendor Onboarding", icon: FileCheck2 },
    { href: "/track", label: "Track Status", icon: Search },
    { href: "/admin", label: "Credit Desk", icon: LayoutDashboard },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/apply" className="flex items-center gap-3 group">
            <div
              className="rounded-md px-1.5 py-0.5 shadow-2xs"
              style={{ backgroundColor: "#FFFFFF" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/klpl-logo.jpg"
                alt="Kangaroo Logistics Pvt. Ltd. logo"
                className="h-8 w-auto object-contain"
              />
            </div>
            <div className="leading-tight border-l border-[#E4E7EC] pl-3">
              <span className="block text-sm font-bold tracking-tight text-[#0F172A]">
                Kangaroo Logistics
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                KLPL Vendor &amp; Credit Portal
              </span>
            </div>
          </Link>

          <nav aria-label="Portal navigation" className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const active = pathname?.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {rightSlot}
          <ThemeToggle />
          <Link
            href="/login"
            className="rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50 transition-colors"
          >
            KLPL Staff Login
          </Link>
        </div>
      </div>
    </header>
  );
}
