"use client";

import "./property-hover.css";

import "./premium-map.css";

import { getMapEngine } from "@/lib/map-engine";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export type PremiumMapProperty = {
  id: string;
  title: string;
  slug: string;
  latitude: number;
  longitude: number;
  city: string;
  location: string;
  coverImage: string | null;
};

const GOLD = "#c5aa78";


function mapCityKey(value: string) {
  const key = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (
    /ciudad-de-mexico|cdmx|polanco|miguel-hidalgo|distrito-federal/.test(key)
  ) return "cdmx";

  if (/acapulco/.test(key)) return "acapulco";
  if (/huixquilucan|bosque-real/.test(key)) return "huixquilucan";

  return key;
}

function normalizeCity(city: string) {
  const key = mapCityKey(city);

  if (key === "cdmx") return "Ciudad de México";
  if (key === "acapulco") return "Acapulco";
  if (key === "huixquilucan") return "Huixquilucan";

  return city.trim();
}

export default function PremiumPropertyMap({
  properties,
  heading = "Luxury Map",
  initialCity = "",
  embedded = false
}: {
  properties: PremiumMapProperty[];
  heading?: string;
  initialCity?: string;
  embedded?: boolean;
}) {

  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const [city, setCity] = useState(normalizeCity(initialCity));
  const [selected, setSelected] =
    useState<PremiumMapProperty[]>([]);

  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState("");

  const cities = useMemo(() => Array.from(
    new Set(properties.map(p => normalizeCity(p.city)))
  ).filter(Boolean).sort(), [properties]);

  const filtered = useMemo(() => properties.filter(p =>
    !city || mapCityKey(p.city) === mapCityKey(city)
  ), [properties, city]);

  const data = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: filtered.map(p => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [p.longitude, p.latitude]
      },
      properties: { id: p.id }
    }))
  }), [filtered]);

  useEffect(() => {
    if (!container.current) return;


    let map: maplibregl.Map;

    try {
      map = new (getMapEngine().Map)({
      container: container.current,
      style: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
      center: [-99.9, 23.6],
      zoom: 4.5,
      maxZoom: 19
      });
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      console.error("[PEM MAP]", error);
      setMapError("Error de inicialización: " + message);
      return;
    }

    const observer = new ResizeObserver(() => {
      map.resize();
    });

    observer.observe(container.current);

    requestAnimationFrame(() => map.resize());

    mapRef.current = map;

    map.addControl(
      new maplibregl.NavigationControl(),
      "top-right"
    );

    map.addControl(
      new maplibregl.FullscreenControl(),
      "top-right"
    );

    map.on("error", (event) => {
      console.error("[PEM MAP]", event.error);
      if (!map.isStyleLoaded()) {
        setMapError(
          event.error?.message ||
          "No se pudo cargar la cartografía."
        );
      }
    });


    // PEM_PROPERTY_HOVER

    const preview = new (getMapEngine().Popup)({
      closeButton: false,
      closeOnClick: false,
      maxWidth: "300px",
      offset: 18,
      className: "pem-property-hover"
    });

    let previewId = "";
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    function hidePreview() {
      previewId = "";
      preview.remove();
    }

    function cancelHide() {
      if (hideTimer) clearTimeout(hideTimer);
    }

    function scheduleHide() {
      cancelHide();
      hideTimer = setTimeout(hidePreview, 180);
    }

    function showPropertyPreview(
      property: PremiumMapProperty
    ) {
      cancelHide();

      if (previewId === property.id && preview.isOpen()) {
        return;
      }

      previewId = property.id;

      const card = document.createElement("a");

      card.className = "pem-hover-card";

      card.href =
        "/properties/" +
        encodeURIComponent(property.id);

      card.addEventListener("mouseenter", cancelHide);
      card.addEventListener("mouseleave", scheduleHide);

      const photo = document.createElement("div");
      photo.className = "pem-hover-photo";

      if (property.coverImage) {
        const image = document.createElement("img");

        image.src = property.coverImage;
        image.alt = property.title;
        image.decoding = "async";

        image.addEventListener("error", () => {
          image.remove();
          photo.textContent = "PRIVATE ESTATES MÉXICO";
        });

        photo.appendChild(image);
      } else {
        photo.textContent = "PRIVATE ESTATES MÉXICO";
      }

      const content = document.createElement("div");
      content.className = "pem-hover-content";

      const brand = document.createElement("span");
      brand.className = "pem-hover-brand";
      brand.textContent = "PRIVATE COLLECTION";

      const title = document.createElement("h3");
      title.textContent = property.title;

      const location = document.createElement("p");
      location.textContent =
        property.location || property.city || "México";

      const link = document.createElement("span");
      link.className = "pem-hover-link";
      link.textContent = "EXPLORAR PROPIEDAD →";

      content.append(brand, title, location, link);
      card.append(photo, content);

      preview
        .setLngLat([
          property.longitude,
          property.latitude
        ])
        .setDOMContent(card)
        .addTo(map);
    }

    function propertyAtPoint(
      point: import("maplibre-gl").Point
    ) {
      if (!map.isStyleLoaded()) return undefined;

      const features = map.queryRenderedFeatures([
        [point.x - 7, point.y - 7],
        [point.x + 7, point.y + 7]
      ]);

      for (const feature of features) {
        const data = feature.properties;

        if (!data || data.cluster || data.point_count) {
          continue;
        }

        if (feature.geometry.type !== "Point") {
          continue;
        }

        const id = String(
          data.propertyId ?? data.id ?? feature.id ?? ""
        );

        const property = properties.find(item =>
          String(item.id) === id ||
          (
            typeof data.slug === "string" &&
            item.slug === data.slug
          )
        );

        if (property) return property;
      }

      return undefined;
    }

    map.on("mousemove", event => {
      const property = propertyAtPoint(event.point);

      if (property) {
        map.getCanvas().style.cursor = "pointer";
        showPropertyPreview(property);
      } else {
        scheduleHide();
      }
    });

    map.on("click", event => {
      const property = propertyAtPoint(event.point);

      if (property) {
        showPropertyPreview(property);
      } else {
        hidePreview();
      }
    });

    map.getCanvas().addEventListener(
      "mouseleave",
      scheduleHide
    );

    map.on("movestart", hidePreview);

    map.on("remove", () => {
      cancelHide();
      preview.remove();
    });

    map.on("load", () => {
      map.resize();

      map.addSource("properties", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: []
        },
        cluster: true,
        clusterRadius: 35,
        clusterMaxZoom: 12
      });

      map.addLayer({
        id: "property-clusters",
        type: "circle",
        source: "properties",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": GOLD,
          "circle-radius": [
            "step", ["get", "point_count"],
            19, 10, 25, 30, 31
          ],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#171717"
        }
      });

      map.addLayer({
        id: "property-cluster-count",
        type: "symbol",
        source: "properties",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 13
        },
        paint: {
          "text-color": "#171717"
        }
      });

      map.addLayer({
        id: "property-points",
        type: "circle",
        source: "properties",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": GOLD,
          "circle-radius": 9,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.5
        }
      });

      setMapError("");
      setReady(true);
    });

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };

  }, []);

  useEffect(() => {

    const map = mapRef.current;

    if (!map || !ready) return;

    const source = map.getSource(
      "properties"
    ) as maplibregl.GeoJSONSource;

    if (!source) return;

    source.setData(data);
    setSelected([]);

    if (filtered.length === 1) {

      map.flyTo({
        center: [
          filtered[0].longitude,
          filtered[0].latitude
        ],
        zoom: 15
      });

    } else if (filtered.length > 1) {

      const bounds = new maplibregl.LngLatBounds();

      filtered.forEach(p => bounds.extend([
        p.longitude, p.latitude
      ]));

      map.fitBounds(bounds, {
        padding: 75,
        maxZoom: 15,
        duration: 700
      });
    }

  }, [ready, data, filtered]);

  useEffect(() => {

    const map = mapRef.current;

    if (!map || !ready) return;

    const onCluster = async (
      e: maplibregl.MapLayerMouseEvent
    ) => {

      const feature = e.features?.[0];

      if (!feature) return;

      const source = map.getSource(
        "properties"
      ) as maplibregl.GeoJSONSource;

      const clusterId = Number(
        feature.properties.cluster_id
      );

      try {

        const zoom = await source
          .getClusterExpansionZoom(clusterId);

        const count = Number(
          feature.properties.point_count
        );

        if (zoom >= 13 || map.getZoom() >= 12) {

          const leaves = await source.getClusterLeaves(
            clusterId, count, 0
          );

          const ids = new Set(
            leaves.map(f => String(f.properties?.id))
          );

          setSelected(
            filtered.filter(p => ids.has(p.id))
          );

          return;
        }

        if (feature.geometry.type !== "Point") return;

        map.easeTo({
          center: feature.geometry.coordinates as [number, number],
          zoom
        });

      } catch {
        setMapError("No se pudo abrir la agrupación.");
      }
    };

    const onPoint = (
      e: maplibregl.MapLayerMouseEvent
    ) => {

      const features = map.queryRenderedFeatures(
        [
          [e.point.x - 12, e.point.y - 12],
          [e.point.x + 12, e.point.y + 12]
        ],
        { layers: ["property-points"] }
      );

      const ids = new Set(
        features.map(f => String(f.properties.id))
      );

      const coordinates = new Set(
        filtered.filter(p => ids.has(p.id))
          .map(p => `${p.latitude}:${p.longitude}`)
      );

      setSelected(
        filtered.filter(p =>
          ids.has(p.id) ||
          coordinates.has(`${p.latitude}:${p.longitude}`)
        )
      );
    };

    const enter = () => {
      map.getCanvas().style.cursor = "pointer";
    };

    const leave = () => {
      map.getCanvas().style.cursor = "";
    };

    map.on("click", "property-clusters", onCluster);
    map.on("click", "property-points", onPoint);

    map.on("mouseenter", "property-clusters", enter);
    map.on("mouseleave", "property-clusters", leave);
    map.on("mouseenter", "property-points", enter);
    map.on("mouseleave", "property-points", leave);

    return () => {
      map.off("click", "property-clusters", onCluster);
      map.off("click", "property-points", onPoint);
      map.off("mouseenter", "property-clusters", enter);
      map.off("mouseleave", "property-clusters", leave);
      map.off("mouseenter", "property-points", enter);
      map.off("mouseleave", "property-points", leave);
    };

  }, [ready, filtered]);

  const visibleProperties =
    selected.length > 0 ? selected : filtered;

  function focusProperty(property: PremiumMapProperty) {
    const map = mapRef.current;
    if (!map || !ready) return;

    setSelected(filtered.filter(p =>
      p.latitude === property.latitude &&
      p.longitude === property.longitude
    ));

    map.flyTo({
      center: [property.longitude, property.latitude],
      zoom: 14,
      duration: 1100
    });
  }

  return (
    <section className="pem-map-shell">

      <header className="pem-map-header" style={embedded ? { padding: 24, gap: 16 } : undefined}>

        <div>
          <p className="pem-map-eyebrow">
            PRIVATE ESTATES MÉXICO
          </p>

          <h2>{heading}</h2>

          <p className="pem-map-subtitle">
            {embedded ? "Explora nuestros desarrollos por ubicación." : "Descubre propiedades extraordinarias en destinos excepcionales."}
          </p>
        </div>

        <div className="pem-map-filter">
          <span>EXPLORAR DESTINO</span>

          <select
            aria-label="Seleccionar destino"
            value={city}
            onChange={e => setCity(e.target.value)}
          >
            <option value="">Todos los destinos</option>

            {cities.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

      </header>

      {!ready && !mapError && (
        <div className="pem-map-status">
          Cargando destinos...
        </div>
      )}

      {mapError && (
        <div className="pem-map-status">
          {mapError}
        </div>
      )}

      <div
        className="pem-map-layout"
        style={embedded ? {
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          height: 478
        } : undefined}
      >

        <div className="pem-map-canvas-wrap"
          style={embedded ? { height: "100%" } : undefined}>

          <div
            ref={container}
            className="pem-map-canvas"
          />

          <div className="pem-map-counter">
            <span className="pem-map-dot" />
            {filtered.length} {embedded ? "desarrollos" : "propiedades"}
          </div>

          {filtered.length === 0 && (
            <div className="pem-map-empty">
              No hay propiedades en este destino.
            </div>
          )}

        </div>

        {!embedded && (
        <aside className="pem-map-sidebar">

          <div className="pem-map-sidebar-header">

            <div>
              <p className="pem-map-eyebrow">
                COLECCIÓN PRIVADA
              </p>

              <h3>
                {selected.length > 0
                  ? "Tu selección"
                  : "Explora propiedades"}
              </h3>

              <small>
                {visibleProperties.length} propiedades
              </small>
            </div>

            {selected.length > 0 && (
              <button
                type="button"
                className="pem-map-reset"
                onClick={() => setSelected([])}
              >
                Ver todas
              </button>
            )}

          </div>

          <div className="pem-map-list">

            {visibleProperties.map(property => (

              <article
                key={property.id}
                className="pem-map-card"
              >

                <button
                  type="button"
                  className="pem-map-photo"
                  onClick={() => focusProperty(property)}
                  aria-label={"Ubicar " + property.title}
                >

                  {property.coverImage ? (
                    <img
                      src={property.coverImage}
                      alt={property.title}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="pem-map-placeholder">
                      PRIVATE ESTATES
                    </span>
                  )}

                  <span className="pem-map-photo-label">
                    VER UBICACIÓN
                  </span>

                </button>

                <div className="pem-map-card-content">

                  <p className="pem-map-location">
                    {property.location.split("|")
                      .pop()?.trim()
                      || normalizeCity(property.city)}
                  </p>

                  <h4>{property.title}</h4>

                  <div className="pem-map-card-actions">

                    <button
                      type="button"
                      onClick={() => focusProperty(property)}
                    >
                      Ubicar en mapa
                    </button>

                    <a href={
                      "/properties/" +
                      encodeURIComponent(property.id)
                    }>
                      Ver propiedad →
                    </a>

                  </div>

                </div>

              </article>

            ))}

          </div>

        </aside>
        )}

      </div>

      {!embedded && (
      <footer className="pem-map-footer">
        PRIVATE ESTATES MÉXICO
        <span>
          Ubicaciones proporcionadas por las
          fuentes inmobiliarias.
        </span>
      </footer>
      )}

    </section>
  );
}
