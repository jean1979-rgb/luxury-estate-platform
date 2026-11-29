"use client";

import {
  isServerOnlyIntelligenceEvent,
  type IntelligenceEventInput,
} from "./events";

export type IntelligenceTrackInput =
  Omit<IntelligenceEventInput, "eventId">;

export type IntelligenceTrackResult =
  | "SENT"
  | "BLOCKED"
  | "RATE_LIMITED"
  | "FAILED";

const ENDPOINT = "/api/intelligence/events";

let authorized = false;
let authorizationVersion = 0;
let blockedUntil = 0;

const pending = new Set<AbortController>();

const consentListeners = new Set<() => void>();

export function subscribeIntelligenceTracking(
  listener: () => void
): () => void {
  consentListeners.add(listener);

  return () => {
    consentListeners.delete(listener);
  };
}

function notifyIntelligenceTracking(): void {
  for (const listener of [...consentListeners]) {
    try {
      listener();
    } catch {
      // Un consumidor no debe interrumpir el motor.
    }
  }
}

export function setIntelligenceTrackingConsent(
  accepted: boolean
): void {
  if (typeof window === "undefined") return;

  if (!accepted) {
    const wasAuthorized = authorized;
    authorized = false;
    authorizationVersion++;

    for (const controller of pending) {
      controller.abort();
    }

    pending.clear();
    blockedUntil = 0;

    if (wasAuthorized) {
      notifyIntelligenceTracking();
    }
    return;
  }

  if (!authorized) {
    authorizationVersion++;
    authorized = true;
    notifyIntelligenceTracking();
  }
}

export function canTrackIntelligence(): boolean {
  return (
    typeof window !== "undefined" &&
    authorized
  );
}

export async function trackIntelligenceEvent(
  input: IntelligenceTrackInput
): Promise<IntelligenceTrackResult> {
  if (!canTrackIntelligence()) {
    return "BLOCKED";
  }

  if (isServerOnlyIntelligenceEvent(input.type)) {
    return "BLOCKED";
  }

  if (Date.now() < blockedUntil) {
    return "RATE_LIMITED";
  }

  if (
    typeof window.crypto?.randomUUID !== "function"
  ) {
    return "FAILED";
  }

  if (pending.size >= 4) {
    return "BLOCKED";
  }

  const version = authorizationVersion;
  const controller = new AbortController();

  pending.add(controller);

  const timeout = window.setTimeout(
    () => controller.abort(),
    10000
  );

  try {
    const event: IntelligenceEventInput = {
      ...input,
      eventId: window.crypto.randomUUID(),
    };

    const response = await fetch(ENDPOINT, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
      signal: controller.signal,
    });

    if (
      !authorized ||
      version !== authorizationVersion
    ) {
      return "BLOCKED";
    }

    if (response.status === 403) {
      setIntelligenceTrackingConsent(false);
      return "BLOCKED";
    }

    if (response.status === 429) {
      const raw = response.headers.get("Retry-After");
      const seconds = raw === null ? 60 : Number(raw);

      const delay =
        Number.isFinite(seconds) && seconds > 0
          ? Math.min(seconds, 3600)
          : 60;

      blockedUntil = Math.max(
        blockedUntil,
        Date.now() + delay * 1000
      );

      return "RATE_LIMITED";
    }

    if (response.status === 503) {
      blockedUntil = Math.max(
        blockedUntil,
        Date.now() + 60000
      );

      return "FAILED";
    }

    if (!response.ok) {
      return "FAILED";
    }

    const result: unknown = await response.json();

    if (
      !authorized ||
      version !== authorizationVersion
    ) {
      return "BLOCKED";
    }

    if (
      typeof result !== "object" ||
      result === null ||
      !("ok" in result) ||
      result.ok !== true
    ) {
      return "FAILED";
    }

    return "SENT";
  } catch {
    return (
      !authorized ||
      version !== authorizationVersion
    )
      ? "BLOCKED"
      : "FAILED";
  } finally {
    window.clearTimeout(timeout);
    pending.delete(controller);
  }
}
