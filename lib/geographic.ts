type GeographicUpdate = {
  latitude?: number | null;
  longitude?: number | null;
};

export function parseGeographicUpdate(
  body: Record<string, unknown>
): GeographicUpdate {
  const hasLat = Object.prototype.hasOwnProperty.call(
    body, "latitude"
  );

  const hasLng = Object.prototype.hasOwnProperty.call(
    body, "longitude"
  );

  if (!hasLat && !hasLng) return {};

  if (!hasLat || !hasLng) {
    throw new Error(
      "Debes proporcionar ambas coordenadas."
    );
  }

  if (
    body.latitude === null &&
    body.longitude === null
  ) {
    return {
      latitude: null,
      longitude: null,
    };
  }

  function parse(value: unknown): number {
    if (
      typeof value !== "number" &&
      typeof value !== "string"
    ) {
      throw new Error("Coordenada inválida.");
    }

    if (String(value).trim() === "") {
      throw new Error("Coordenada vacía.");
    }

    return Number(value);
  }

  const latitude = parse(body.latitude);
  const longitude = parse(body.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    (latitude === 0 && longitude === 0)
  ) {
    throw new Error(
      "Las coordenadas geográficas no son válidas."
    );
  }

  return {
    latitude: Number(latitude.toFixed(7)),
    longitude: Number(longitude.toFixed(7)),
  };
}
