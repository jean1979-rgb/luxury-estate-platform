export function parsePropertySurface(
  value: unknown
): number | null {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) return null;

  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) throw new Error("INVALID_PROPERTY_SURFACE");

  const raw = String(value).trim();
  if (!raw) return null;

  if (!/^\d+(?:\.\d+)?$/.test(raw)) {
    throw new Error("INVALID_PROPERTY_SURFACE");
  }

  const number = Number(raw);

  if (!Number.isFinite(number) || number < 0) {
    throw new Error("INVALID_PROPERTY_SURFACE");
  }

  return number === 0 ? null : number;
}

export function formatPropertySurface(
  value: unknown
): string {
  try {
    const number = parsePropertySurface(value);

    return number === null ? "" :
      new Intl.NumberFormat("es-MX", {
        maximumFractionDigits: 4
      }).format(number) + " m²";
  } catch {
    return "";
  }
}
