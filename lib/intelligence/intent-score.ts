export type IntelligenceIntentSignals = {
  assetViews: number;
  sessions: number;
  photoViews: number;
  videoOpens: number;
  viewer360Interactions: number;
  activeSeconds: number;
  informationRequests: number;
  videoAvailable: boolean;
  viewer360Available: boolean;
};

export type IntelligenceIntentLevel =
  | "NONE"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "VERY_HIGH";

function normalized(value: number, maximum: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(1, value / maximum);
}

export function calculateIntelligenceIntent(
  signals: IntelligenceIntentSignals
) {
  const components = [
    {
      key: "VISITS",
      weight: 15,
      ratio: normalized(signals.assetViews, 5),
    },
    {
      key: "RECURRENCE",
      weight: 20,
      ratio: normalized(signals.sessions - 1, 3),
    },
    {
      key: "PHOTOS",
      weight: 10,
      ratio: normalized(signals.photoViews, 15),
    },
    {
      key: "VIDEO",
      weight: signals.videoAvailable === true ? 5 : 0,
      ratio: normalized(signals.videoOpens, 2),
    },
    {
      key: "VIEWER360",
      weight: signals.viewer360Available === true ? 10 : 0,
      ratio: normalized(signals.viewer360Interactions, 8),
    },
    {
      key: "ACTIVE_TIME",
      weight: 20,
      ratio: normalized(signals.activeSeconds, 300),
    },
    {
      key: "INFORMATION",
      weight: 20,
      ratio: normalized(signals.informationRequests, 1),
    },
  ].filter(item => item.weight > 0);

  const totalWeight = components.reduce(
    (sum, item) => sum + item.weight, 0
  );

  const rawScore = components.reduce(
    (sum, item) => sum + item.weight * item.ratio, 0
  );

  const score = Math.max(
    0,
    Math.min(100, Math.round(rawScore / totalWeight * 100))
  );

  const level: IntelligenceIntentLevel =
    score === 0 ? "NONE" :
    score < 25 ? "LOW" :
    score < 50 ? "MEDIUM" :
    score < 75 ? "HIGH" :
    "VERY_HIGH";

  return {
    score,
    level,
    informationRequested:
      normalized(signals.informationRequests, 1) > 0,
    breakdown: components.map(item => ({
      signal: item.key,
      points: Math.round(
        item.weight * item.ratio / totalWeight * 1000
      ) / 10,
      maximum: Math.round(
        item.weight / totalWeight * 1000
      ) / 10,
    })),
  };
}
