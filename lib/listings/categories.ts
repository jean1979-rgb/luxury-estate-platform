export const LISTING_CATEGORIES = [
  "YACHTS",
  "AVIATION",
  "AUTOMOBILES",
  "MOTORCYCLES",
  "WATCHES",
  "ART_ANTIQUES",
] as const;

export type ListingCategory =
  (typeof LISTING_CATEGORIES)[number];

export type SpecificationField = {
  key: string;
  label: string;
  type: "text" | "number" | "select";
  options?: string[];
  required?: boolean;
};

export const CATEGORY_CONFIG: Record<
  ListingCategory,
  {
    label: string;
    fields: SpecificationField[];
  }
> = {
  YACHTS: {
    label: "Yachts",
    fields: [
      {
        key: "vesselType",
        label: "Tipo de embarcación",
        type: "select",
        options: [
          "Motor Yacht",
          "Sailing Yacht",
          "Catamaran",
          "Superyacht",
          "Other",
        ],
      },
      {
        key: "builder",
        label: "Astillero / fabricante",
        type: "text",
      },
      {
        key: "model",
        label: "Modelo",
        type: "text",
      },
      {
        key: "year",
        label: "Año",
        type: "number",
      },
      {
        key: "lengthMeters",
        label: "Eslora (metros)",
        type: "number",
      },
      {
        key: "beamMeters",
        label: "Manga (metros)",
        type: "number",
      },
      {
        key: "draftMeters",
        label: "Calado (metros)",
        type: "number",
      },
      {
        key: "engines",
        label: "Motores",
        type: "text",
      },
      {
        key: "engineHours",
        label: "Horas de motor",
        type: "number",
      },
      {
        key: "cabins",
        label: "Camarotes",
        type: "number",
      },
      {
        key: "guests",
        label: "Capacidad de huéspedes",
        type: "number",
      },
      {
        key: "crew",
        label: "Tripulación",
        type: "number",
      },
      {
        key: "flag",
        label: "Bandera",
        type: "text",
      },
      {
        key: "condition",
        label: "Condición",
        type: "select",
        options: ["New", "Used", "Refitted"],
      },
    ],
  },

  AVIATION: {
    label: "Aviation",
    fields: [
      {
        "key": "aircraftType",
        "label": "Tipo de aeronave",
        "type": "select",
        "options": [
          "Private Jet",
          "Turboprop",
          "Helicopter",
          "Piston Aircraft",
          "Other"
        ]
      },
      {
        "key": "manufacturer",
        "label": "Fabricante",
        "type": "text"
      },
      {
        "key": "model",
        "label": "Modelo",
        "type": "text"
      },
      {
        "key": "year",
        "label": "Año",
        "type": "number"
      },
      {
        "key": "registration",
        "label": "Matrícula",
        "type": "text"
      },
      {
        "key": "serialNumber",
        "label": "Número de serie",
        "type": "text"
      },
      {
        "key": "flightHours",
        "label": "Horas totales de vuelo",
        "type": "number"
      },
      {
        "key": "engineHours",
        "label": "Horas de motor",
        "type": "text"
      },
      {
        "key": "engines",
        "label": "Motores",
        "type": "text"
      },
      {
        "key": "passengerCapacity",
        "label": "Capacidad de pasajeros",
        "type": "number"
      },
      {
        "key": "crewCapacity",
        "label": "Capacidad de tripulación",
        "type": "number"
      },
      {
        "key": "rangeNm",
        "label": "Autonomía (millas náuticas)",
        "type": "number"
      },
      {
        "key": "cruiseSpeedKnots",
        "label": "Velocidad de crucero (nudos)",
        "type": "number"
      },
      {
        "key": "avionics",
        "label": "Aviónica",
        "type": "text"
      },
      {
        "key": "interior",
        "label": "Configuración interior",
        "type": "text"
      },
      {
        "key": "maintenance",
        "label": "Historial de mantenimiento",
        "type": "text"
      },
      {
        "key": "condition",
        "label": "Condición",
        "type": "select",
        "options": [
          "New",
          "Used",
          "Refurbished"
        ]
      }
    ],
  },

  AUTOMOBILES: {
    label: "Automobiles",
    fields: [
      {
        "key": "vehicleType",
        "label": "Tipo de automóvil",
        "type": "select",
        "options": [
          "Supercar",
          "Hypercar",
          "Sports Car",
          "Luxury Sedan",
          "Luxury SUV",
          "Convertible",
          "Classic",
          "Collector Car",
          "Other"
        ]
      },
      {
        "key": "manufacturer",
        "label": "Marca",
        "type": "text"
      },
      {
        "key": "model",
        "label": "Modelo",
        "type": "text"
      },
      {
        "key": "trim",
        "label": "Versión",
        "type": "text"
      },
      {
        "key": "year",
        "label": "Año",
        "type": "number"
      },
      {
        "key": "mileageKm",
        "label": "Kilometraje (km)",
        "type": "number"
      },
      {
        "key": "engine",
        "label": "Motor",
        "type": "text"
      },
      {
        "key": "powerHp",
        "label": "Potencia (hp)",
        "type": "number"
      },
      {
        "key": "transmission",
        "label": "Transmisión",
        "type": "select",
        "options": [
          "Automatic",
          "Manual",
          "Other"
        ]
      },
      {
        "key": "drivetrain",
        "label": "Tracción",
        "type": "select",
        "options": [
          "RWD",
          "FWD",
          "AWD",
          "4WD"
        ]
      },
      {
        "key": "fuelType",
        "label": "Motorización",
        "type": "select",
        "options": [
          "Gasoline",
          "Diesel",
          "Hybrid",
          "Plug-in Hybrid",
          "Electric",
          "Other"
        ]
      },
      {
        "key": "exteriorColor",
        "label": "Color exterior",
        "type": "text"
      },
      {
        "key": "interiorColor",
        "label": "Color interior",
        "type": "text"
      },
      {
        "key": "interiorMaterial",
        "label": "Material interior",
        "type": "text"
      },
      {
        "key": "productionEdition",
        "label": "Edición o producción limitada",
        "type": "text"
      },
      {
        "key": "serviceHistory",
        "label": "Historial de servicio",
        "type": "text"
      },
      {
        "key": "condition",
        "label": "Condición",
        "type": "select",
        "options": [
          "New",
          "Used",
          "Restored"
        ]
      }
    ],
  },

  MOTORCYCLES: {
    label: "Motorcycles",
    fields: [
      {
        "key": "motorcycleType",
        "label": "Tipo de motocicleta",
        "type": "select",
        "options": [
          "Superbike",
          "Sport",
          "Cruiser",
          "Touring",
          "Adventure",
          "Naked",
          "Classic",
          "Custom",
          "Other"
        ]
      },
      {
        "key": "manufacturer",
        "label": "Marca",
        "type": "text"
      },
      {
        "key": "model",
        "label": "Modelo",
        "type": "text"
      },
      {
        "key": "version",
        "label": "Versión",
        "type": "text"
      },
      {
        "key": "year",
        "label": "Año",
        "type": "number"
      },
      {
        "key": "mileageKm",
        "label": "Kilometraje (km)",
        "type": "number"
      },
      {
        "key": "displacementCc",
        "label": "Cilindrada (cc)",
        "type": "number"
      },
      {
        "key": "engine",
        "label": "Motor",
        "type": "text"
      },
      {
        "key": "powerHp",
        "label": "Potencia (hp)",
        "type": "number"
      },
      {
        "key": "transmission",
        "label": "Transmisión",
        "type": "text"
      },
      {
        "key": "color",
        "label": "Color",
        "type": "text"
      },
      {
        "key": "productionEdition",
        "label": "Edición especial",
        "type": "text"
      },
      {
        "key": "equipment",
        "label": "Equipamiento",
        "type": "text"
      },
      {
        "key": "serviceHistory",
        "label": "Historial de servicio",
        "type": "text"
      },
      {
        "key": "condition",
        "label": "Condición",
        "type": "select",
        "options": [
          "New",
          "Used",
          "Restored"
        ]
      }
    ],
  },

  WATCHES: {
    label: "Watches",
    fields: [
      {
        "key": "brand",
        "label": "Marca",
        "type": "text"
      },
      {
        "key": "collection",
        "label": "Colección",
        "type": "text"
      },
      {
        "key": "model",
        "label": "Modelo",
        "type": "text"
      },
      {
        "key": "reference",
        "label": "Número de referencia",
        "type": "text"
      },
      {
        "key": "year",
        "label": "Año",
        "type": "number"
      },
      {
        "key": "movement",
        "label": "Movimiento",
        "type": "select",
        "options": [
          "Automatic",
          "Manual",
          "Quartz",
          "Other"
        ]
      },
      {
        "key": "caliber",
        "label": "Calibre",
        "type": "text"
      },
      {
        "key": "caseMaterial",
        "label": "Material de caja",
        "type": "text"
      },
      {
        "key": "caseDiameterMm",
        "label": "Diámetro de caja (mm)",
        "type": "number"
      },
      {
        "key": "dialColor",
        "label": "Color de esfera",
        "type": "text"
      },
      {
        "key": "braceletMaterial",
        "label": "Material de brazalete o correa",
        "type": "text"
      },
      {
        "key": "complications",
        "label": "Complicaciones",
        "type": "text"
      },
      {
        "key": "powerReserveHours",
        "label": "Reserva de marcha (horas)",
        "type": "number"
      },
      {
        "key": "waterResistanceMeters",
        "label": "Hermeticidad (metros)",
        "type": "number"
      },
      {
        "key": "limitedEdition",
        "label": "Edición limitada",
        "type": "text"
      },
      {
        "key": "boxAndPapers",
        "label": "Caja y documentación",
        "type": "select",
        "options": [
          "Full Set",
          "Box Only",
          "Papers Only",
          "Watch Only",
          "Unknown"
        ]
      },
      {
        "key": "serviceHistory",
        "label": "Historial de servicio",
        "type": "text"
      },
      {
        "key": "condition",
        "label": "Condición",
        "type": "select",
        "options": [
          "Unworn",
          "Excellent",
          "Very Good",
          "Good",
          "Vintage"
        ]
      }
    ],
  },

  ART_ANTIQUES: {
    label: "Art & Antiques",
    fields: [
      {
        "key": "artType",
        "label": "Tipo de pieza",
        "type": "select",
        "options": [
          "Painting",
          "Sculpture",
          "Photography",
          "Drawing",
          "Print",
          "Digital Art",
          "Antique Furniture",
          "Decorative Art",
          "Collectible",
          "Other"
        ]
      },
      {
        "key": "artist",
        "label": "Artista o autor",
        "type": "text"
      },
      {
        "key": "workTitle",
        "label": "Título de la obra",
        "type": "text"
      },
      {
        "key": "period",
        "label": "Época o periodo",
        "type": "text"
      },
      {
        "key": "yearCreated",
        "label": "Año de creación",
        "type": "text"
      },
      {
        "key": "medium",
        "label": "Técnica",
        "type": "text"
      },
      {
        "key": "materials",
        "label": "Materiales",
        "type": "text"
      },
      {
        "key": "heightCm",
        "label": "Altura (cm)",
        "type": "number"
      },
      {
        "key": "widthCm",
        "label": "Ancho (cm)",
        "type": "number"
      },
      {
        "key": "depthCm",
        "label": "Profundidad (cm)",
        "type": "number"
      },
      {
        "key": "edition",
        "label": "Edición",
        "type": "text"
      },
      {
        "key": "signature",
        "label": "Firma o marcas",
        "type": "text"
      },
      {
        "key": "provenance",
        "label": "Procedencia",
        "type": "text"
      },
      {
        "key": "authenticity",
        "label": "Documentación de autenticidad",
        "type": "text"
      },
      {
        "key": "exhibitionHistory",
        "label": "Historial de exposiciones",
        "type": "text"
      },
      {
        "key": "literature",
        "label": "Referencias bibliográficas",
        "type": "text"
      },
      {
        "key": "restoration",
        "label": "Historial de restauración",
        "type": "text"
      },
      {
        "key": "condition",
        "label": "Estado de conservación",
        "type": "text"
      }
    ],
  },
};

export function isListingCategory(
  value: string
): value is ListingCategory {
  return LISTING_CATEGORIES.some(
    category => category === value
  );
}
