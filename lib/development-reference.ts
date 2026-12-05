export function developmentObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function developmentReferencePrice(value: unknown): number | null {
  const data = developmentObject(value);
  const amount = data.referencePriceFromMXN;

  return data.referencePriceStatus === "DOCUMENTARY_REFERENCE"
    && typeof amount === "number"
    && Number.isFinite(amount)
    && amount > 0
    ? amount
    : null;
}

export function developmentRange(
  value: unknown,
  key: string
): string | null {
  const data = developmentObject(value);
  const specs = developmentObject(data.developmentSpecifications);

  if (specs.status === "IDENTITY_REVIEW") return null;

  const ranges = developmentObject(specs.documentaryRanges);
  const range = developmentObject(ranges[key]);

  const min = range.min;
  const max = range.max;

  if (
    typeof min !== "number" ||
    typeof max !== "number" ||
    !Number.isFinite(min) ||
    !Number.isFinite(max) ||
    min <= 0 ||
    max < min
  ) return null;

  const format = new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: 2
  });

  return min === max
    ? format.format(min)
    : `${format.format(min)} – ${format.format(max)}`;
}

export function developmentArea(value: unknown): string | null {
  const options = [
    ["totalAreaM2", "totales"],
    ["privateAreaM2", "privativos"],
    ["typologyAreaM2", "por tipología"],
    ["documentedAreaM2", "documentados"]
  ];

  for (const [key, label] of options) {
    const range = developmentRange(value, key);
    if (range) return `${range} m² ${label}`;
  }

  return null;
}

export function developmentPriceLabel(value: number): string {
  return `Desde ${new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0
  }).format(value)} MXN`;
}
