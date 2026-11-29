export type EngagementSurface =
  "PAGE" | "GALLERY" | "VIDEO" | "VIEWER360";

export type EngagementSample = {
  surface: EngagementSurface;
  activeSeconds: number;
};

export const ENGAGEMENT_IDLE_MS = 30000;
export const ENGAGEMENT_FLUSH_MS = 15000;

export function createEngagementClock(
  emit: (sample: EngagementSample) => void
) {
  let enabled = false;
  let visible = false;
  let surface: EngagementSurface = "PAGE";
  let lastActivity: number | null = null;
  let cursor: number | null = null;
  let accumulated = 0;

  function advance(now: number) {
    if (!Number.isFinite(now)) return;
    if (cursor !== null && now < cursor) return;

    if (
      enabled && visible &&
      cursor !== null && lastActivity !== null
    ) {
      const end = Math.min(now, lastActivity + ENGAGEMENT_IDLE_MS);
      accumulated += Math.max(0, end - cursor);
    }

    cursor = now;
  }

  function flush(now: number) {
    advance(now);

    if (!enabled || !visible) {
      accumulated = 0;
      return;
    }

    const seconds = Math.floor(accumulated / 1000);
    accumulated -= seconds * 1000;

    let remaining = seconds;

    while (remaining > 0) {
      const activeSeconds = Math.min(remaining, 30);
      remaining -= activeSeconds;
      emit({ surface, activeSeconds });
    }
  }

  return {
    setEnabled(value: boolean, now: number) {
      if (!Number.isFinite(now)) return;
      if (cursor !== null && now < cursor) return;
      if (enabled === value) return;

      enabled = value;
      accumulated = 0;
      lastActivity = null;
      cursor = now;
    },

    setVisible(value: boolean, now: number) {
      if (!Number.isFinite(now)) return;
      if (cursor !== null && now < cursor) return;
      if (visible === value) return;

      if (visible && enabled) flush(now);

      visible = value;
      accumulated = 0;
      lastActivity = null;
      cursor = now;
    },

    activity(now: number) {
      if (!enabled || !visible || !Number.isFinite(now)) return;
      if (cursor !== null && now < cursor) return;

      advance(now);
      lastActivity = now;
    },

    setSurface(next: EngagementSurface, now: number) {
      if (!Number.isFinite(now)) return;
      if (cursor !== null && now < cursor) return;
      if (!["PAGE", "GALLERY", "VIDEO", "VIEWER360"].includes(next)) return;
      if (surface === next) return;

      flush(now);
      accumulated = 0;
      surface = next;
      cursor = now;
    },

    tick(now: number) {
      if (!Number.isFinite(now)) return;
      if (cursor !== null && now < cursor) return;

      advance(now);

      if (accumulated >= ENGAGEMENT_FLUSH_MS) flush(now);
    },

    flush,

    reset() {
      enabled = false;
      visible = false;
      surface = "PAGE";
      lastActivity = null;
      cursor = null;
      accumulated = 0;
    }
  };
}
