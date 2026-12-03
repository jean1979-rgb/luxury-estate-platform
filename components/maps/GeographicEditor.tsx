"use client";

import { getMapEngine } from "@/lib/map-engine";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

type Coordinates = {
  latitude: number;
  longitude: number;
};

type Props = {
  latitude?: number | string | null;
  longitude?: number | string | null;
  onChange: (value: Coordinates | null) => void;
  dark?: boolean;
};

function valid(lat: number, lng: number) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export default function GeographicEditor({
  latitude,
  longitude,
  onChange,
  dark = false,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const callback = useRef(onChange);

  const [lat, setLat] = useState(
    latitude == null ? "" : String(latitude)
  );
  const [lng, setLng] = useState(
    longitude == null ? "" : String(longitude)
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    callback.current = onChange;
  }, [onChange]);

  function select(a: number, b: number) {
    if (!valid(a, b)) return;

    const coordinates = {
      latitude: Number(a.toFixed(7)),
      longitude: Number(b.toFixed(7)),
    };

    setLat(String(coordinates.latitude));
    setLng(String(coordinates.longitude));

    marker.current?.setLngLat([
      coordinates.longitude,
      coordinates.latitude,
    ]);

    if (map.current && marker.current) {
      marker.current.addTo(map.current);
    }

    callback.current(coordinates);
    setMessage("Ubicación seleccionada.");
  }

  useEffect(() => {
    if (!container.current) return;

    maplibregl.setWorkerUrl(
      "/maplibre-gl-worker.mjs"
    );

    const a = Number(latitude);
    const b = Number(longitude);

    const located =
      latitude != null &&
      longitude != null &&
      valid(a, b);

    const instance = new (getMapEngine().Map)({
      container: container.current,
      style: dark
        ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
        : "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
      center: located
        ? [b, a]
        : [-102.5, 23.6],
      zoom: located ? 15 : 4.5,
      scrollZoom: false,
    });

    map.current = instance;

    instance.addControl(
      new maplibregl.NavigationControl(),
      "top-right"
    );

    const pin = new maplibregl.Marker({
      draggable: true,
      color: dark ? "#c5a46d" : "#18314b",
    });

    marker.current = pin;

    if (located) {
      pin.setLngLat([b, a]).addTo(instance);
    }

    instance.on("click", (event) => {
      select(event.lngLat.lat, event.lngLat.lng);
    });

    pin.on("dragend", () => {
      const point = pin.getLngLat();
      select(point.lat, point.lng);
    });

    const observer = new ResizeObserver(() => {
      instance.resize();
    });

    observer.observe(container.current);

    return () => {
      observer.disconnect();
      pin.remove();
      instance.remove();
      map.current = null;
      marker.current = null;
    };
  }, [latitude, longitude, dark]);

  function locate() {
    if (
      !lat.trim() ||
      !lng.trim() ||
      !valid(Number(lat), Number(lng))
    ) {
      setMessage("Introduce coordenadas válidas.");
      return;
    }

    select(Number(lat), Number(lng));

    map.current?.flyTo({
      center: [Number(lng), Number(lat)],
      zoom: 16,
    });
  }

  const inputStyle = {
    width: "100%",
    padding: 12,
    borderRadius: 10,
    border: dark
      ? "1px solid #555"
      : "1px solid #ddd",
    background: dark ? "#191919" : "#fff",
    color: dark ? "#fff" : "#222",
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        <strong>Ubicación geográfica</strong>
        <p style={{ fontSize: 13, opacity: 0.7 }}>
          Selecciona la ubicación exacta o desplaza
          el marcador sobre el mapa.
        </p>
      </div>

      <div
        ref={container}
        style={{
          width: "100%",
          height: 360,
          borderRadius: 14,
          overflow: "hidden",
        }}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
        }}
      >
        <label>
          Latitud
          <input
            style={inputStyle}
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            placeholder="Latitud"
            inputMode="decimal"
          />
        </label>

        <label>
          Longitud
          <input
            style={inputStyle}
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            placeholder="Longitud"
            inputMode="decimal"
          />
        </label>
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <button type="button" onClick={locate}>
          Localizar coordenadas
        </button>

        <button
          type="button"
          onClick={() => {
            marker.current?.remove();
            setLat("");
            setLng("");
            callback.current(null);
            setMessage("Ubicación eliminada del formulario.");
          }}
        >
          Quitar ubicación
        </button>
      </div>

      {message && (
        <p role="status" style={{ fontSize: 13 }}>
          {message}
        </p>
      )}
    </div>
  );
}
