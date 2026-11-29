import type { ListingCategory } from "@/lib/listings/categories";

type ContactCategory = "REAL_ESTATE" | ListingCategory;

const CONTACT_COPY: Record<
  ContactCategory,
  {
    asset: string;
    description: string;
  }
> = {
  REAL_ESTATE: {
    asset: "la siguiente propiedad",
    description:
      "Agenda una visita, solicita brochure o recibe atención personalizada para esta propiedad.",
  },
  YACHTS: {
    asset: "la siguiente embarcación",
    description:
      "Solicita información técnica, disponibilidad, brochure o atención personalizada para esta embarcación.",
  },
  AVIATION: {
    asset: "la siguiente aeronave",
    description:
      "Solicita especificaciones técnicas, documentación y disponibilidad de esta aeronave.",
  },
  AUTOMOBILES: {
    asset: "el siguiente automóvil",
    description:
      "Consulta especificaciones, historial, disponibilidad y condiciones comerciales.",
  },
  MOTORCYCLES: {
    asset: "la siguiente motocicleta",
    description:
      "Consulta especificaciones, disponibilidad y condiciones comerciales.",
  },
  WATCHES: {
    asset: "la siguiente pieza de relojería",
    description:
      "Solicita información sobre referencia, documentación, procedencia y disponibilidad.",
  },
  ART_ANTIQUES: {
    asset: "la siguiente pieza de colección",
    description:
      "Solicita información sobre autoría, procedencia, documentación y disponibilidad.",
  },
};

type Props = {
  category?: ContactCategory;
  title: string;
  location?: string;
  price?: string;
  propertyUrl?: string;
};

export default function ContactCTA({
  category = "REAL_ESTATE",
  title,
  location,
  price,
  propertyUrl,
}: Props) {
  const copy = CONTACT_COPY[category];

  const commercialContext =
    category === "REAL_ESTATE"
      ? ""
      : [
          `Categoría: ${category}`,
          location ? `Ubicación: ${location}` : "",
          price ? `Precio: ${price}` : "",
        ].filter(Boolean).join("\n");

  const message = `Hola.

Deseo conocer más detalles sobre ${copy.asset} de Private Estates Mexico:

${title}

${propertyUrl ?? ""}${commercialContext ? "\n\n" + commercialContext : ""}

Agradeceré que un asesor se ponga en contacto conmigo.`;

  const whatsappUrl = `https://api.whatsapp.com/send?phone=527442250891&text=${encodeURIComponent(
    message,
  )}`;

  return (
    <section className="rounded-[28px] border border-white/10 bg-[#121212] p-6 md:p-10">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#d6c3a1]">
        Private Access
      </p>

      <div className="mt-5 flex flex-col gap-5 md:gap-8">
        <div>
          <h3 className="max-w-[14ch] text-2xl font-light leading-[0.98] md:text-3xl xl:text-[44px]">
            Solicita acceso privado
          </h3>

          <p className="mt-4 max-w-md text-sm leading-7 text-[#b8afa3] md:text-sm">
            {copy.description}
          </p>
        </div>

        <div className="flex">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[58px] w-full items-center justify-center rounded-full border border-[#d6c3a1] px-6 py-3 text-xs uppercase tracking-[0.28em] text-[#f5f1eb] transition hover:bg-[#d6c3a1] hover:text-black md:w-auto md:min-w-[220px]"
          >
            Contactar ahora
          </a>
        </div>
      </div>
    </section>
  );
}
