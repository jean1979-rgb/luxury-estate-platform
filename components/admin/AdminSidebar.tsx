"use client";

import { useState } from "react";

import Link from "next/link";
import { listingCategoryPath } from "@/lib/listings/category-routes";
import { usePathname } from "next/navigation";

const categories = [
  { label: "Real Estate", href: "/admin/properties" },
  { label: "Yachts", href: listingCategoryPath("YACHTS", "admin") },
  { label: "Aviation", href: listingCategoryPath("AVIATION", "admin") },
  { label: "Automobiles", href: listingCategoryPath("AUTOMOBILES", "admin") },
  { label: "Motorcycles", href: listingCategoryPath("MOTORCYCLES", "admin") },
  { label: "Watches", href: listingCategoryPath("WATCHES", "admin") },
  { label: "Art & Antiques", href: listingCategoryPath("ART_ANTIQUES", "admin") },
];

export default function AdminSidebar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  return (
<aside className="border-b border-white/10 bg-[#111214] p-3 lg:min-h-screen lg:w-[200px] lg:shrink-0 lg:border-b-0 lg:border-r">
          <Link href="/admin" className="block">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#d6c3a1]">
              Private Estates
            </p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-white/40">
              México · Administración
            </p>
          </Link>

          
      <button
        type="button"
        aria-expanded={mobileMenuOpen}
        aria-controls="admin-sidebar-navigation"
        onClick={() => setMobileMenuOpen(open => !open)}
        className="mt-5 flex min-h-11 w-full items-center justify-between border border-white/15 px-4 py-3 text-xs uppercase tracking-[0.18em] text-[#d6c3a1] lg:hidden"
      >
        <span>{mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}</span>
        <span aria-hidden="true">{mobileMenuOpen ? "−" : "+"}</span>
      </button>

      <nav
        id="admin-sidebar-navigation"
        aria-label="Navegación del panel"
        className={`${mobileMenuOpen ? "block" : "hidden"} mt-4 space-y-[18px] lg:mt-6 lg:block`}
        onClick={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("a")
          ) {
            setMobileMenuOpen(false);
          }
        }}
      >
            <div>
              <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-white/35">
                General
              </p>
              <Link href="/admin" className={`block rounded-md px-2 py-2 text-[13px] leading-[18px] ${pathname === "/admin" ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20" : "text-white/75 transition hover:bg-white/5 hover:text-white"}`}>
                Dashboard
              </Link>
            </div>

            <div>
              <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-white/35">
                Categorías
              </p>
              <div className="space-y-0.5">
                <Link
                  href="/admin/concierge"
                  className={`block rounded-md px-2 py-2 text-[13px] leading-[18px] ${
                    pathname === "/admin/concierge" ||
                    pathname.startsWith("/admin/concierge/")
                      ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20"
                      : "text-white/75 transition hover:bg-white/5 hover:text-white"
                  }`}
                >
                  State Concierge
                </Link>

        <Link
                  href="/admin/intelligence"
                  className={`block rounded-md px-2 py-2 text-[13px] leading-[18px] ${
                    pathname === "/admin/intelligence" ||
                    pathname.startsWith("/admin/intelligence/")
                      ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20"
                      : "text-white/75 transition hover:bg-white/5 hover:text-white"
                  }`}
                >
                  Intelligence
                </Link>

                {categories.map(({ label, href }) => (
                  <Link
                    key={href}
                    href={href}
                    className={`block rounded-md px-2 py-2 text-[13px] leading-[18px] ${
                      pathname === href ||
                      pathname.startsWith(href + "/")
                        ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20"
                        : "text-white/75 transition hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-white/35">
                Plataforma
              </p>
              {[
                ["Brokers y permisos", "/admin/brokers"],
                ["Solicitudes", "/admin/broker-requests"],
                ["Capa pública", "/admin/public"],
              ].map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className={`block rounded-md px-2 py-2 text-[13px] leading-[18px] ${(pathname === href || pathname.startsWith(href + "/")) ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20" : "text-white/75 transition hover:bg-white/5 hover:text-white"}`}
                >
                  {label}
                </Link>
              ))}
            </div>
          </nav>
        </aside>
  );
}
