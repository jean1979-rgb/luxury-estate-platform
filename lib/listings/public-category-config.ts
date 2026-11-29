import {
  CATEGORY_CONFIG,
  type ListingCategory,
} from "@/lib/listings/categories";

type PublicConfig = {
  collection: string;
  description: string;
  overview: string;
  emptyMessage: string;
  advisory: string;
  highlights: Array<{
    key: string;
    prefix?: string;
    suffix?: string;
  }>;
};

export const PUBLIC_CATEGORY_CONFIG: Record<
  ListingCategory,
  PublicConfig
> = {
  YACHTS: {
    collection: "The Yacht Collection",
    description:
      "Una colección de embarcaciones que reúne diseño, ingeniería y libertad para descubrir el mar.",
    overview: "La embarcación",
    emptyMessage:
      "Estamos preparando nuestra colección de embarcaciones.",
    advisory:
      "Solicita información adicional sobre esta embarcación, su disponibilidad y las condiciones comerciales. Nuestro equipo te acompañará durante el proceso.",
    highlights: [
      { key: "lengthMeters", suffix: " m de eslora" },
      { key: "year", prefix: "Año " },
      { key: "cabins", suffix: " camarotes" },
    ],
  },
  AVIATION: {
    collection: "The Aviation Collection",
    description:
      "Una selección de aeronaves que reúne ingeniería, confort y libertad de movimiento.",
    overview: "La aeronave",
    emptyMessage:
      "Estamos preparando nuestra colección de aeronaves.",
    advisory:
      "Consulta las características técnicas, documentación, disponibilidad y condiciones comerciales de esta aeronave.",
    highlights: [
      { key: "year", prefix: "Año " },
      { key: "passengerCapacity", suffix: " pasajeros" },
      { key: "rangeNm", suffix: " millas náuticas" },
    ],
  },
  AUTOMOBILES: {
    collection: "The Automobile Collection",
    description:
      "Automóviles que reúnen diseño, ingeniería, desempeño y carácter.",
    overview: "El automóvil",
    emptyMessage:
      "Estamos preparando nuestra colección de automóviles.",
    advisory:
      "Consulta las especificaciones, historial, disponibilidad y condiciones comerciales de este automóvil.",
    highlights: [
      { key: "year", prefix: "Año " },
      { key: "powerHp", suffix: " hp" },
      { key: "mileageKm", suffix: " km" },
    ],
  },
  MOTORCYCLES: {
    collection: "The Motorcycle Collection",
    description:
      "Una colección de motocicletas que celebra el diseño, la ingeniería y la experiencia de conducir.",
    overview: "La motocicleta",
    emptyMessage:
      "Estamos preparando nuestra colección de motocicletas.",
    advisory:
      "Consulta las especificaciones, historial, disponibilidad y condiciones comerciales de esta motocicleta.",
    highlights: [
      { key: "year", prefix: "Año " },
      { key: "displacementCc", suffix: " cc" },
      { key: "powerHp", suffix: " hp" },
    ],
  },
  WATCHES: {
    collection: "The Watch Collection",
    description:
      "Piezas de relojería que reúnen precisión, tradición, diseño y artesanía.",
    overview: "La pieza",
    emptyMessage:
      "Estamos preparando nuestra colección de relojería.",
    advisory:
      "Consulta la referencia, documentación, procedencia y disponibilidad de esta pieza.",
    highlights: [
      { key: "brand" },
      { key: "movement" },
      { key: "caseDiameterMm", suffix: " mm" },
    ],
  },
  ART_ANTIQUES: {
    collection: "The Art & Antiques Collection",
    description:
      "Una selección de arte, antigüedades y piezas de colección con identidad e historia.",
    overview: "La obra",
    emptyMessage:
      "Estamos preparando nuestra colección de arte y antigüedades.",
    advisory:
      "Consulta información sobre autoría, procedencia, documentación y disponibilidad de esta pieza.",
    highlights: [
      { key: "artist" },
      { key: "medium" },
      { key: "yearCreated" },
    ],
  },
};

export function publicCategoryLabel(
  category: ListingCategory
) {
  return CATEGORY_CONFIG[category].label;
}

export function listingHighlights(
  category: ListingCategory,
  input: unknown
): string[] {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return [];
  }

  const specs = input as Record<string, unknown>;

  return PUBLIC_CATEGORY_CONFIG[category]
    .highlights.flatMap((field) => {
      const raw = specs[field.key];

      const value =
        typeof raw === "string"
          ? raw.trim()
          : typeof raw === "number" &&
              Number.isFinite(raw)
            ? String(raw)
            : "";

      if (!value) return [];

      return [
        (field.prefix || "") +
        value +
        (field.suffix || ""),
      ];
    });
}
