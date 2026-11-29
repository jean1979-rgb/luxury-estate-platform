import type {
  AdminScene360,
  AdminHotspot,
  AdminHotspotType,
} from "@/types/admin";

export type Yacht360Scene = AdminScene360;

const HOTSPOT_TYPES = new Set<string>([
  "nav", "stairs-up", "stairs-down", "terrace",
  "room", "amenity", "kitchen", "living",
  "bedroom", "bathroom", "pool", "beach",
  "view", "garden", "parking", "elevator",
  "gym", "spa", "lobby", "dining",
]);

export const MAX_YACHT_SCENES = 40;
export const MAX_YACHT_HOTSPOTS = 30;

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function validAngle(
  value: unknown,
  minimum: number,
  maximum: number
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

export function validateYachtScenes360(
  input: unknown
): Yacht360Scene[] {
  if (
    !Array.isArray(input) ||
    input.length > MAX_YACHT_SCENES
  ) {
    throw new Error("Cantidad de escenas inválida.");
  }

  const ids = new Set<string>();

  for (const scene of input) {
    if (!isRecord(scene)) {
      throw new Error("Escena inválida.");
    }

    if (
      typeof scene.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,80}$/.test(scene.id) ||
      ids.has(scene.id)
    ) {
      throw new Error("ID de escena inválido o duplicado.");
    }

    ids.add(scene.id);
  }

  const scenes: Yacht360Scene[] = [];

  for (const scene of input) {
    if (!isRecord(scene)) {
      throw new Error("Escena inválida.");
    }

    const id = scene.id as string;

    if (
      typeof scene.image !== "string" ||
      scene.image.length > 2048 ||
      !/^https:\/\//.test(scene.image)
    ) {
      throw new Error("Imagen panorámica inválida.");
    }

    if (
      scene.title !== undefined &&
      (
        typeof scene.title !== "string" ||
        scene.title.length > 120
      )
    ) {
      throw new Error("Título de escena inválido.");
    }

    const yaw = scene.initialYaw ?? 0;
    const pitch = scene.initialPitch ?? 0;

    if (
      !validAngle(yaw, -360, 360) ||
      !validAngle(pitch, -90, 90)
    ) {
      throw new Error("Orientación inicial inválida.");
    }

    const rawHotspots = scene.hotspots ?? [];

    if (
      !Array.isArray(rawHotspots) ||
      rawHotspots.length > MAX_YACHT_HOTSPOTS
    ) {
      throw new Error("Hotspots inválidos.");
    }

    const hotspotIds = new Set<string>();
    const hotspots: AdminHotspot[] = [];

    for (const hotspot of rawHotspots) {
      if (!isRecord(hotspot)) {
        throw new Error("Hotspot inválido.");
      }

      if (
        typeof hotspot.id !== "string" ||
        !/^[a-zA-Z0-9_-]{1,80}$/.test(hotspot.id) ||
        hotspotIds.has(hotspot.id)
      ) {
        throw new Error("ID de hotspot inválido.");
      }

      hotspotIds.add(hotspot.id);

      if (
        !validAngle(hotspot.yaw, -360, 360) ||
        !validAngle(hotspot.pitch, -90, 90)
      ) {
        throw new Error("Coordenadas de hotspot inválidas.");
      }

      if (
        hotspot.targetSceneId !== undefined &&
        (
          typeof hotspot.targetSceneId !== "string" ||
          !ids.has(hotspot.targetSceneId)
        )
      ) {
        throw new Error(
          "El hotspot apunta a una escena inexistente."
        );
      }

      if (
        hotspot.label !== undefined &&
        (
          typeof hotspot.label !== "string" ||
          hotspot.label.length > 120
        )
      ) {
        throw new Error("Etiqueta de hotspot inválida.");
      }

      hotspots.push({
        id: hotspot.id,
        yaw: hotspot.yaw,
        pitch: hotspot.pitch,
        label: typeof hotspot.label === "string"
          ? hotspot.label
          : "",
        type:
          typeof hotspot.type === "string" &&
          HOTSPOT_TYPES.has(hotspot.type)
            ? hotspot.type as AdminHotspotType
            : "nav",
        size:
          hotspot.size === "sm" || hotspot.size === "lg"
            ? hotspot.size
            : "md",
        ...(typeof hotspot.targetSceneId === "string"
          ? { targetSceneId: hotspot.targetSceneId }
          : {}),
      });
    }

    scenes.push({
      id,
      image: scene.image,
      ...(typeof scene.thumbnail === "string" &&
      scene.thumbnail.startsWith("https://") &&
      scene.thumbnail.length <= 2048
        ? { thumbnail: scene.thumbnail }
        : {}),
      title:
        typeof scene.title === "string"
          ? scene.title
          : "",
      initialYaw: yaw,
      initialPitch: pitch,
      hotspots,
    });
  }

  return scenes;
}

export function readYachtScenes360(
  specifications: unknown
): Yacht360Scene[] {
  if (!isRecord(specifications)) return [];

  try {
    return validateYachtScenes360(
      specifications.scenes360 ?? []
    );
  } catch {
    return [];
  }
}
