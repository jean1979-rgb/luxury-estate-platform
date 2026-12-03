import * as maplibregl from "maplibre-gl";

export function getMapEngine() {
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

  if (typeof maplibregl.Map !== "function") {
    throw new Error("Constructor MapLibre no disponible.");
  }

  return maplibregl;
}
