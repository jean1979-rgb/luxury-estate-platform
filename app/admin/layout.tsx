import type { ReactNode } from "react";
import "./inventory-layout.css";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminBreadcrumbs from "@/components/admin/AdminBreadcrumbs";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/broker/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/broker");
  }

  return (
    <div className="pem-admin-root min-h-screen bg-[#0b0c0e] text-white">
      <div className="pem-admin-shell mx-auto flex min-h-screen max-w-[1800px] flex-col lg:flex-row">
        <AdminSidebar />

        <div className="pem-admin-content flex min-w-0 flex-1 flex-col">
          <AdminBreadcrumbs />
          {children}
        </div>
      </div>
    </div>
  );
}
