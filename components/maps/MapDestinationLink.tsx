import Link from "next/link";

export default function MapDestinationLink({
  city,
  label = "Ver en mapa"
}: {
  city?: string;
  label?: string;
}) {

  const href = city
    ? `/mapa?ciudad=${encodeURIComponent(city)}`
    : "/mapa";

  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center gap-3 rounded-full border border-[#b99c68] bg-[#151515] px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#d5bd90] transition hover:bg-[#b99c68] hover:text-black"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/>
        <circle cx="12" cy="10" r="2.5"/>
      </svg>

      {label}
    </Link>
  );
}
