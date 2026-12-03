"use client";

import { getMapEngine } from "@/lib/map-engine";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

type Props = {
  latitude: number;
  longitude: number;
  title: string;
};

export default function SinglePropertyMap({
  latitude,
  longitude,
  title,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;


    const map = new (getMapEngine().Map)({
      container: containerRef.current,
      style: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
      center: [longitude, latitude],
      zoom: 15,
      scrollZoom: false,
    });

    map.addControl(
      new maplibregl.NavigationControl(),
      "top-right"
    );

    const marker = new maplibregl.Marker({
      color: "#c5a46d",
    })
      .setLngLat([longitude, latitude])
      .setPopup(
        new maplibregl.Popup({ offset: 25 }).setText(title)
      )
      .addTo(map);

    return () => {
      marker.remove();
      map.remove();
    };
  }, [latitude, longitude, title]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={`Mapa de ubicación de ${title}`}
      style={{
        width: "100%",
        height: "300px",
        borderRadius: "16px",
        overflow: "hidden",
      }}
    />
  );
}
