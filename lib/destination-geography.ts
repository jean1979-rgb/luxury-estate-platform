export function geographicKey(value: unknown): string {
  const key = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  if (["cdmx", "mexico-df", "distrito-federal",
       "ciudad-de-mexico", "mexico-city"].includes(key)) {
    return "ciudad-de-mexico";
  }

  if (key === "acapulco-de-juarez") return "acapulco";

  return key;
}

export function geographicKeys(...values: unknown[]): string[] {
  return Array.from(new Set(values.flatMap(value =>
    String(value ?? "").split(/[|,]/).map(geographicKey)
  ).filter(Boolean)));
}

export function matchesDestination(
  destination: string,
  ...values: unknown[]
): boolean {
  const key = geographicKey(destination);
  const keys = geographicKeys(...values);

  if (keys.includes(key)) return true;

  if (key === "ciudad-de-mexico") {
    return keys.some(value =>
      /^(polanco|miguel-hidalgo|lomas-de-chapultepec)(-|$)/.test(value)
    );
  }

  return keys.some(value => value.startsWith(key + "-"));
}


export function collectionIdentity(
  city: unknown,
  zone: unknown
) {
  const cityKey = geographicKey(city);
  const zoneKey = geographicKey(zone);

  if (!cityKey || !zoneKey || cityKey === zoneKey) {
    return null;
  }

  return {
    cityKey,
    zoneKey,
    slug: `${cityKey}--${zoneKey}`,
    cityLabel: String(city).trim(),
    zoneLabel: String(zone).trim()
  };
}


export function normalizeCollectionCity(value: unknown) {
  const raw = String(value ?? "").trim();
  const parts = raw.split(/[|,]/).map(v => v.trim());
  const keys = parts.map(geographicKey);

  if (keys.some(k =>
    k === "acapulco" ||
    k.startsWith("acapulco-")
  )) {
    return { key: "acapulco", name: "Acapulco" };
  }

  if (keys.includes("huixquilucan")) {
    return { key: "huixquilucan", name: "Huixquilucan" };
  }

  if (keys.includes("ciudad-de-mexico")) {
    return {
      key: "ciudad-de-mexico",
      name: "Ciudad de México"
    };
  }

  // Formato estructurado: país | estado | ciudad | zona
  if (raw.includes("|") && parts.length >= 3) {
    const name = parts[2];
    const key = geographicKey(name);
    return key ? { key, name } : null;
  }

  // Una ciudad explícita, sin dirección compuesta.
  if (parts.length === 1 && raw) {
    const key = geographicKey(raw);
    return key ? { key, name: raw } : null;
  }

  // Ubicación ambigua: no inventar ciudad.
  return null;
}
