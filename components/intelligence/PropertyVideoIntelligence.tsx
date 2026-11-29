"use client";

import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
} from "react";

import {
  trackVideoOpening,
  type IntelligenceVideoInteraction,
} from "@/lib/intelligence/video-tracking";

type CaptureVideo = (
  interaction: IntelligenceVideoInteraction
) => void;

const VideoIntelligenceContext =
  createContext<CaptureVideo | null>(null);

export function usePropertyVideoIntelligence() {
  return useContext(VideoIntelligenceContext);
}

export default function PropertyVideoIntelligence({
  propertyId,
  videoAvailable,
  children,
}: {
  propertyId: string;
  videoAvailable: boolean;
  children: ReactNode;
}) {
  const recorded = useRef(false);

  function capture(
    interaction: IntelligenceVideoInteraction
  ) {
    if (recorded.current) return;

    recorded.current = trackVideoOpening(
      {
        category: "REAL_ESTATE",
        propertyId,
      },
      interaction,
      videoAvailable,
      recorded.current
    );
  }

  return (
    <VideoIntelligenceContext.Provider value={capture}>
      {children}
    </VideoIntelligenceContext.Provider>
  );
}
