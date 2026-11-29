"use client";

import type { ReactNode } from "react";
import type { ModuleCategory } from "@/lib/modules/config";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import BrokerSidebar from "@/components/broker/BrokerSidebar";
import AdminBreadcrumbs from "@/components/admin/AdminBreadcrumbs";

export default function BrokerShell({
  children,
  authorized,
  showNavigation,
}: {
  children: ReactNode;
  authorized: ModuleCategory[];
  showNavigation: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const previousPath = useRef(pathname);

  const isAuthPage =
    pathname === "/broker/login" ||
    pathname.startsWith("/broker/login/") ||
    (pathname === "/broker/register" || pathname === "/broker/resend-verification") ||
    pathname.startsWith("/broker/register/") ||
    pathname === "/broker/create-password" ||
    pathname.startsWith("/broker/create-password/");

  useEffect(() => {
    const changed = previousPath.current !== pathname;

    previousPath.current = pathname;

    if (changed && !isAuthPage) {
      router.refresh();
    }
  }, [pathname, isAuthPage, router]);

  useEffect(() => {
    if (isAuthPage) return;

    function refreshAccess() {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }

    document.addEventListener(
      "visibilitychange",
      refreshAccess
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        refreshAccess
      );
    };
  }, [isAuthPage, router]);

  if (isAuthPage || !showNavigation) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#0b0c0e] text-white">
      <div className="mx-auto flex min-h-screen max-w-[1800px] flex-col lg:flex-row">
        <BrokerSidebar authorized={authorized} />

        <div className="min-w-0 flex-1">
          <AdminBreadcrumbs mode="broker" />
          {children}
        </div>
      </div>
    </div>
  );
}
