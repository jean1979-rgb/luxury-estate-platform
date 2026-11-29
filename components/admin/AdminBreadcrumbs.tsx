"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const labels: Record<string, string> = {
  admin: "Dashboard",
  broker: "Dashboard",
  profile: "Mi perfil",
  properties: "Real Estate",
  editor: "Editor inmobiliario",
  public: "Capa pública",
  home: "Home",
  partners: "Partners",
  destinations: "Destinos",
  experiences: "Experiencias",
  navigation: "Navegación",
  publishing: "Publicación",
  brokers: "Brokers y permisos",
  "broker-requests": "Solicitudes",
  concierge: "State Concierge",
  inquiries: "Prospectos",
  agenda: "Agenda",
  pipeline: "Pipeline",
  yachts: "Yachts",
  aviation: "Aviation",
  automobiles: "Automobiles",
  motorcycles: "Motorcycles",
  watches: "Watches",
  "art-antiques": "Art & Antiques",
  share: "Compartir propiedad",
  "viewer360-lab": "Visor 360",
  "viewer360-core-lab": "Visor 360 Core",
};

const categories = [
  "yachts",
  "aviation",
  "automobiles",
  "motorcycles",
  "watches",
  "art-antiques",
];

type Crumb = {
  label: string;
  href: string;
};

export default function AdminBreadcrumbs({
  mode = "admin",
}: {
  mode?: "admin" | "broker";
}) {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);

  if (
    parts[0] !== mode ||
    parts.length < 2 ||
    (mode === "broker" &&
      ["login", "register", "create-password", "resend-verification"].includes(parts[1]))
  ) {
    return null;
  }

  const section = parts[1];
  const base = `/${mode}`;
  const crumbs: Crumb[] = [
    { label: "Dashboard", href: base },
  ];

  const add = (label: string, href: string) => {
    crumbs.push({ label, href });
  };

  if (section === "editor" || section === "share") {
    add("Real Estate", `${base}/properties`);
    add(labels[section], pathname);
  } else if (
    mode === "broker" &&
    section === "properties" &&
    parts.length > 2
  ) {
    add("Real Estate", `${base}/properties`);
    add("Estudio inmobiliario", pathname);
  } else if (section === "public") {
    add("Capa pública", `${base}/public`);

    if (parts[2]) {
      add(
        labels[parts[2]] || "Sección",
        `${base}/public/${parts[2]}`
      );
    }

    if (parts[3]) {
      add(
        parts[3] === "new" ? "Nuevo registro" : "Editar registro",
        pathname
      );
    }
  } else if (categories.includes(section)) {
    add(labels[section], `${base}/${section}`);

    if (parts.length > 2) {
      add(
        parts[2] === "new" ? "Nuevo activo" : "Editar activo",
        pathname
      );
    }
  } else if (section === "concierge") {
    add("State Concierge", `${base}/concierge`);

    if (parts[2]) {
      if (["agenda", "pipeline", "inquiries"].includes(parts[2])) {
        add(labels[parts[2]], pathname);
      } else {
        add("Prospectos", `${base}/concierge/inquiries`);
        add(
          parts[2] === "new" ? "Nuevo prospecto" : "Detalle del prospecto",
          pathname
        );
      }
    }
  } else {
    add(labels[section] || "Administración", `${base}/${section}`);

    if (parts.length > 2) {
      add("Detalle", pathname);
    }
  }

  const parent = crumbs[crumbs.length - 2];

  return (
    <nav
      aria-label="Ubicación actual"
      className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2 text-[11px]"
    >
      <ol className="flex min-w-0 flex-wrap items-center gap-2">
        {crumbs.map((crumb, index) => (
          <li
            key={crumb.href}
            className="flex items-center gap-2"
          >
            {index > 0 && (
              <span aria-hidden="true" className="text-white/25">
                /
              </span>
            )}

            {index === crumbs.length - 1 ? (
              <span aria-current="page" className="text-white/55">
                {crumb.label}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="text-[#d6c3a1] transition hover:text-white"
              >
                {crumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>

      {parent && (
        <Link
          href={parent.href}
          className="whitespace-nowrap rounded border border-white/15 px-3 py-1.5 text-[#d6c3a1] transition hover:border-[#d6c3a1]/60 hover:bg-white/5"
        >
          ← Volver a {parent.label}
        </Link>
      )}
    </nav>
  );
}
