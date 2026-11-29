"use client";

import { useState } from "react";

import Link from "next/link";
import type { ModuleCategory } from "@/lib/modules/config";
import { getBrokerNavigation } from "@/lib/modules/navigation";
import { usePathname } from "next/navigation";


export default function BrokerSidebar({
  authorized,
}: {
  authorized: ModuleCategory[];
}) {
  const categories = getBrokerNavigation(authorized);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  return (
<aside className="border-b border-white/10 bg-[#111214] p-6 lg:min-h-screen lg:w-72 lg:shrink-0 lg:border-b-0 lg:border-r">
          <Link href="/broker" className="block">
            <p className="text-sm font-medium uppercase tracking-[0.25em] text-[#d6c3a1]">
              Private Estates
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-white/40">
              México · Broker
            </p>
          </Link>

          
      <button
        type="button"
        aria-expanded={mobileMenuOpen}
        aria-controls="broker-sidebar-navigation"
        onClick={() => setMobileMenuOpen(open => !open)}
        className="mt-5 flex min-h-11 w-full items-center justify-between border border-white/15 px-4 py-3 text-xs uppercase tracking-[0.18em] text-[#d6c3a1] lg:hidden"
      >
        <span>{mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}</span>
        <span aria-hidden="true">{mobileMenuOpen ? "−" : "+"}</span>
      </button>

      <nav
        id="broker-sidebar-navigation"
        aria-label="Navegación del panel"
        className={`${mobileMenuOpen ? "block" : "hidden"} mt-6 space-y-7 lg:mt-10 lg:block`}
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
              <p className="mb-3 text-[10px] uppercase tracking-[0.25em] text-white/35">
                General
              </p>
              <Link
                href="/broker"
                className={`block rounded-lg px-3 py-3 text-sm ${pathname === "/broker" ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20" : "text-white/75 transition hover:bg-white/5 hover:text-white"}`}
              >
                Dashboard
              </Link>
            </div>

            <div>
              <p className="mb-3 text-[10px] uppercase tracking-[0.25em] text-white/35">
                Mis categorías
              </p>
              <div className="space-y-1">
                <Link
                  href="/broker/concierge"
                  className={`block rounded-lg px-3 py-2.5 text-sm ${
                    pathname === "/broker/concierge" ||
                    pathname.startsWith("/broker/concierge/")
                      ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20"
                      : "text-white/75 transition hover:bg-white/5 hover:text-white"
                  }`}
                >
                  State Concierge
                </Link>

                <Link
                  href="/broker/intelligence"
                  className={`block rounded-lg px-3 py-2.5 text-sm ${
                    pathname === "/broker/intelligence" ||
                    pathname.startsWith("/broker/intelligence/")
                      ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20"
                      : "text-white/75 transition hover:bg-white/5 hover:text-white"
                  }`}
                >
                  Intelligence
                </Link>

                {categories.length === 0 && (
                  <p className="px-3 py-2 text-xs text-white/40">
                    Sin categorías autorizadas
                  </p>
                )}

                {categories.map(({ label, href }) => (
                  <Link
                    key={href}
                    href={href}
                    className={`block rounded-lg px-3 py-2.5 text-sm ${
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
              <p className="mb-3 text-[10px] uppercase tracking-[0.25em] text-white/35">
                Mi cuenta
              </p>
              <Link
                href="/broker/profile"
                className={`block rounded-lg px-3 py-2.5 text-sm ${(pathname === "/broker/profile" || pathname.startsWith("/broker/profile/")) ? "bg-[#d6c3a1]/10 text-[#d6c3a1] ring-1 ring-[#d6c3a1]/20" : "text-white/75 transition hover:bg-white/5 hover:text-white"}`}
              >
                Mi perfil
              </Link>
            </div>
          </nav>
        </aside>
  );
}
