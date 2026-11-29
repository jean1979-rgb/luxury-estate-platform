import { isModuleCategory } from "@/lib/modules/config";

export type MatchingPreferences = {
  category: string;
  currency?: string;
  minPrice?: number;
  maxPrice?: number;
  locations?: string[];
  features?: string[];
  requiredFeatures?: string[];
};

export type MatchingAsset = {
  id: string;
  category: string;
  published: boolean;
  price?: number | null;
  currency?: string | null;
  location?: string | null;
  features?: string[];
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function tokens(values: string[] = []): string[] {
  return [...new Set(values.map(normalize).filter(Boolean))];
}

function validPrice(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0;
}

export function calculateAssetMatch(
  preferences: MatchingPreferences,
  asset: MatchingAsset
) {
  if (
    !isModuleCategory(preferences.category) ||
    asset.category !== preferences.category ||
    asset.published !== true ||
    !asset.id
  ) {
    return null;
  }

  const min = preferences.minPrice;
  const max = preferences.maxPrice;

  if (
    (min !== undefined && !validPrice(min)) ||
    (max !== undefined && !validPrice(max)) ||
    (min !== undefined && max !== undefined && min > max)
  ) {
    return null;
  }

  const assetFeatures = new Set(tokens(asset.features));
  const required = tokens(preferences.requiredFeatures);

  if (required.some(feature => !assetFeatures.has(feature))) {
    return null;
  }

  const signals: {
    key: string;
    weight: number;
    ratio: number;
  }[] = [];

  if (min !== undefined || max !== undefined) {
    const currency = normalize(preferences.currency ?? "");

    if (
      !currency ||
      normalize(asset.currency ?? "") !== currency ||
      !validPrice(asset.price)
    ) {
      return null;
    }

    if (
      (min !== undefined && asset.price < min) ||
      (max !== undefined && asset.price > max)
    ) {
      return null;
    }

    signals.push({
      key: "BUDGET",
      weight: 40,
      ratio: 1,
    });
  }

  const locations = tokens(preferences.locations);

  if (locations.length) {
    signals.push({
      key: "LOCATION",
      weight: 30,
      ratio: locations.includes(
        normalize(asset.location ?? "")
      ) ? 1 : 0,
    });
  }

  const features = tokens(preferences.features);

  if (features.length) {
    const matched = features.filter(
      feature => assetFeatures.has(feature)
    );

    signals.push({
      key: "FEATURES",
      weight: 30,
      ratio: matched.length / features.length,
    });
  }

  if (required.length) {
    signals.push({
      key: "REQUIRED_FEATURES",
      weight: 20,
      ratio: 1,
    });
  }

  const totalWeight = signals.reduce(
    (sum, item) => sum + item.weight, 0
  );

  const score = totalWeight
    ? Math.round(
        signals.reduce(
          (sum, item) => sum + item.weight * item.ratio,
          0
        ) / totalWeight * 100
      )
    : null;

  return {
    assetId: asset.id,
    category: asset.category,
    score,
    matchedFeatures: features.filter(
      feature => assetFeatures.has(feature)
    ),
    missingFeatures: features.filter(
      feature => !assetFeatures.has(feature)
    ),
    breakdown: signals.map(item => ({
      signal: item.key,
      ratio: item.ratio,
      weight: item.weight,
    })),
  };
}

export function rankMatchingAssets(
  preferences: MatchingPreferences,
  assets: MatchingAsset[],
  limit = 20
) {
  const safeLimit = Number.isFinite(limit)
    ? Math.max(0, Math.min(100, Math.floor(limit)))
    : 20;

  const unique = new Map<
    string,
    NonNullable<ReturnType<typeof calculateAssetMatch>>
  >();

  for (const asset of assets) {
    const result = calculateAssetMatch(preferences, asset);

    if (!result || result.score === null || result.score === 0) {
      continue;
    }

    const previous = unique.get(result.assetId);

    if (!previous || (previous.score ?? 0) < result.score) {
      unique.set(result.assetId, result);
    }
  }

  return [...unique.values()]
    .sort((a, b) =>
      (b.score ?? 0) - (a.score ?? 0) ||
      a.assetId.localeCompare(b.assetId)
    )
    .slice(0, safeLimit);
}
