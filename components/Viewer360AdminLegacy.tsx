"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

type HotspotType =
  | "nav"
  | "stairs-up"
  | "stairs-down"
  | "terrace"
  | "room"
  | "amenity"
  | "kitchen"
  | "living"
  | "bedroom"
  | "bathroom"
  | "pool"
  | "beach"
  | "view"
  | "garden"
  | "parking"
  | "elevator"
  | "gym"
  | "spa"
  | "lobby"
  | "dining";

type HotspotSize = "sm" | "md" | "lg";

type Hotspot360 = {
  id: string;
  pitch: number;
  yaw: number;
  label?: string;
  targetSceneId?: string;
  type?: HotspotType;
  size?: HotspotSize;
};

type Viewer360Props = {
  image: string;
  hotspots?: Hotspot360[];
  onHotspotClick?: (targetSceneId?: string, hotspot?: Hotspot360) => void;
  transitionOnHotspot?: boolean;
  editable?: boolean;
  onSceneClick?: (coords: { yaw: number; pitch: number }) => void;
  initialYaw?: number;
  initialPitch?: number;
  onViewChange?: (view: { yaw: number; pitch: number }) => void;
  onReady?: () => void;
  onIntelligenceInteraction?: (action: "ROTATE" | "ZOOM") => void;
};

const VIEW_CHANGE_THRESHOLD_DEG = 0.05;
const DRAG_THRESHOLD_PX = 8;
const HOTSPOT_RADIUS = 505;
const SPHERE_RADIUS = 500;
const DEFAULT_FOV = 90;
const MIN_FOV = 45;
const MAX_FOV = 95;
const WHEEL_ZOOM_STEP = 0.035;


function angularDeltaDeg(a: number, b: number) {
  const diff = ((a - b + 540) % 360) - 180;
  return Math.abs(diff);
}


function hotspotToVector3(yaw: number, pitch: number, radius: number) {
  const yawRad = THREE.MathUtils.degToRad(yaw);
  const pitchRad = THREE.MathUtils.degToRad(pitch);

  const x = radius * Math.cos(pitchRad) * Math.cos(yawRad);
  const y = radius * Math.sin(pitchRad);
  const z = radius * Math.cos(pitchRad) * Math.sin(yawRad);

  return new THREE.Vector3(x, y, z);
}

function vector3ToHotspot(point: THREE.Vector3) {
  const normalized = point.clone().normalize();
  const pitch = THREE.MathUtils.radToDeg(Math.asin(normalized.y));
  const yaw = THREE.MathUtils.radToDeg(Math.atan2(normalized.z, normalized.x));

  return {
    yaw: Number(yaw.toFixed(2)),
    pitch: Number(pitch.toFixed(2)),
  };
}

function targetFromYawPitch(yaw: number, pitch: number) {
  const yawRad = THREE.MathUtils.degToRad(yaw);
  const pitchRad = THREE.MathUtils.degToRad(pitch);

  return new THREE.Vector3(
    Math.cos(pitchRad) * Math.cos(yawRad),
    Math.sin(pitchRad),
    Math.cos(pitchRad) * Math.sin(yawRad)
  ).normalize();
}

function createHotspotTexture(
  label = "GO",
  editable = false,
  type: HotspotType = "nav"
) {
  const size = 220;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const presets: Record<HotspotType, { icon: string; accent: string }> = {
    nav: { icon: "›", accent: "#D6C3A1" },
    "stairs-up": { icon: "⌃", accent: "#D6C3A1" },
    "stairs-down": { icon: "⌄", accent: "#D6C3A1" },
    terrace: { icon: "T", accent: "#D6C3A1" },
    room: { icon: "R", accent: "#D6C3A1" },
    amenity: { icon: "A", accent: "#D6C3A1" },
    kitchen: { icon: "K", accent: "#D6C3A1" },
    living: { icon: "S", accent: "#D6C3A1" },
    bedroom: { icon: "R", accent: "#D6C3A1" },
    bathroom: { icon: "B", accent: "#D6C3A1" },
    pool: { icon: "P", accent: "#D6C3A1" },
    beach: { icon: "M", accent: "#D6C3A1" },
    view: { icon: "V", accent: "#D6C3A1" },
    garden: { icon: "J", accent: "#D6C3A1" },
    parking: { icon: "E", accent: "#D6C3A1" },
    elevator: { icon: "L", accent: "#D6C3A1" },
    gym: { icon: "G", accent: "#D6C3A1" },
    spa: { icon: "X", accent: "#D6C3A1" },
    lobby: { icon: "O", accent: "#D6C3A1" },
    dining: { icon: "C", accent: "#D6C3A1" },
  };

  const preset = presets[type] || presets.nav;

  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = 128;
  const outerRadius = 54;
  const innerRadius = 42;

  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.fillStyle = editable ? "rgba(160,160,160,0.58)" : "rgba(0,0,0,0.62)";
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = editable ? "rgba(255,255,255,0.78)" : preset.accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
  ctx.fillStyle = editable ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.08)";
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "600 42px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(preset.icon, cx, cy + 2);

  const safeLabel = String(label || "").trim().slice(0, 18);
  if (safeLabel) {
    const pillWidth = 180;
    const pillHeight = 34;
    const pillX = (size - pillWidth) / 2;
    const pillY = 150;

    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillWidth, pillHeight, 18);
    ctx.fillStyle = "rgba(0,0,0,0.62)";
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = editable
      ? "rgba(255,255,255,0.38)"
      : "rgba(255,255,255,0.18)";
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 16px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(safeLabel, cx, pillY + pillHeight / 2 + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export default function Viewer360({
  image,
  hotspots = [],
  onHotspotClick,
  transitionOnHotspot = false,
  editable = false,
  onSceneClick,
  initialYaw = 0,
  initialPitch = 0,
  onViewChange,
  onReady,
  onIntelligenceInteraction,
}: Viewer360Props) {
  const mountRef = useRef<HTMLDivElement>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sphereMeshRef = useRef<THREE.Mesh | null>(null);
  const hotspotGroupRef = useRef<THREE.Group | null>(null);

  const materialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const textureRef = useRef<THREE.Texture | null>(null);

  const hotspotTexturesRef = useRef<THREE.Texture[]>([]);
  const lastEmittedViewRef = useRef<{ yaw: number; pitch: number } | null>(null);
  const fovRef = useRef(DEFAULT_FOV);

  const onViewChangeRef = useRef(onViewChange);
  const onHotspotClickRef = useRef(onHotspotClick);
  const onSceneClickRef = useRef(onSceneClick);
  const onReadyRef = useRef(onReady);
  const intelligenceRef = useRef(onIntelligenceInteraction);
  useEffect(() => {
    intelligenceRef.current = onIntelligenceInteraction;
  }, [onIntelligenceInteraction]);
  const isHotspotTravelingRef = useRef(false);

  onViewChangeRef.current = onViewChange;
  onHotspotClickRef.current = onHotspotClick;
  onSceneClickRef.current = onSceneClick;
  onReadyRef.current = onReady;

  function emitCurrentView(force = false) {
    const controls = controlsRef.current;
    const handleViewChange = onViewChangeRef.current;
    if (!controls || !handleViewChange) return;

    const camera = cameraRef.current;
    if (!camera) return;

    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    const view = vector3ToHotspot(direction);

    if (!force && lastEmittedViewRef.current) {
      const last = lastEmittedViewRef.current;
      const yawDelta = angularDeltaDeg(view.yaw, last.yaw);
      const pitchDelta = Math.abs(view.pitch - last.pitch);

      if (
        yawDelta < VIEW_CHANGE_THRESHOLD_DEG &&
        pitchDelta < VIEW_CHANGE_THRESHOLD_DEG
      ) {
        return;
      }
    }

    lastEmittedViewRef.current = view;
    handleViewChange(view);
  }

  function easeInOutCubic(t: number) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function animateCameraTowardHotspot(hotspot: Hotspot360) {
    const controls = controlsRef.current;
    const camera = cameraRef.current;

    if (!controls || !camera) return Promise.resolve();

    const safeControls = controls;
    const safeCamera = camera;

    const startTarget = safeControls.target.clone();
    const endTarget = targetFromYawPitch(Number(hotspot.yaw || 0), Number(hotspot.pitch || 0));
    const startFov = fovRef.current;
    const endFov = startFov;
    const duration = 420;
    const startedAt = performance.now();

    safeControls.enabled = false;

    return new Promise<void>((resolve) => {
      function step(now: number) {
        const rawProgress = Math.min(1, (now - startedAt) / duration);
        const progress = easeInOutCubic(rawProgress);

        safeControls.target.lerpVectors(startTarget, endTarget, progress);

        const nextFov = startFov + (endFov - startFov) * progress;
        fovRef.current = nextFov;
        safeCamera.fov = nextFov;
        safeCamera.updateProjectionMatrix();

        safeControls.update();

        if (rawProgress < 1) {
          window.requestAnimationFrame(step);
          return;
        }

        window.setTimeout(() => {
          safeControls.enabled = true;
          resolve();
        }, 20);
      }

      window.requestAnimationFrame(step);
    });
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animationId = 0;
    let isPointerDown = false;
    let pointerMoved = false;
    let pointerDownX = 0;
    let pointerDownY = 0;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      DEFAULT_FOV,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      2000
    );
    camera.position.set(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    rendererRef.current = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(
      Math.max(container.clientWidth, 1),
      Math.max(container.clientHeight, 1)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.opacity = "0";
    renderer.domElement.style.transition = "opacity 220ms ease";

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const geometry = new THREE.SphereGeometry(SPHERE_RADIUS, 96, 64);
    geometry.scale(-1, 1, 1);

    const material = new THREE.MeshBasicMaterial();
    materialRef.current = material;

    const sphereMesh = new THREE.Mesh(geometry, material);
    sphereMeshRef.current = sphereMesh;
    scene.add(sphereMesh);

    const hotspotGroup = new THREE.Group();
    hotspotGroupRef.current = hotspotGroup;
    scene.add(hotspotGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = -0.35;
    controls.zoomSpeed = 0.8;
    controls.enablePan = false;
    controls.minDistance = 0.1;
    controls.maxDistance = 2.5;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI - 0.15;
    applyFov(DEFAULT_FOV);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function applyFov(nextFov: number) {
      const safeCamera = cameraRef.current;
      if (!safeCamera) return;

      const clamped = THREE.MathUtils.clamp(nextFov, MIN_FOV, MAX_FOV);
      fovRef.current = clamped;
      safeCamera.fov = clamped;
      safeCamera.updateProjectionMatrix();
    }

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const direction = Math.sign(event.deltaY);
      const nextFov = fovRef.current + direction * (Math.abs(event.deltaY) * WHEEL_ZOOM_STEP);
      const previousFov = fovRef.current;
      applyFov(nextFov);
      if (!editable && event.isTrusted && previousFov !== fovRef.current)
        intelligenceRef.current?.("ZOOM");
    }

    function onResize() {
      const safeContainer = mountRef.current;
      const safeCamera = cameraRef.current;
      const safeRenderer = rendererRef.current;

      if (!safeContainer || !safeCamera || !safeRenderer) return;

      const width = Math.max(safeContainer.clientWidth, 1);
      const height = Math.max(safeContainer.clientHeight, 1);

      safeCamera.aspect = width / height;
      safeCamera.updateProjectionMatrix();
      safeRenderer.setSize(width, height);
    }

    function setPointerFromEvent(event: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }

    function onPointerDown(event: PointerEvent) {
      isPointerDown = true;
      pointerMoved = false;
      pointerDownX = event.clientX;
      pointerDownY = event.clientY;
    }

    function onPointerMove(event: PointerEvent) {
      if (!isPointerDown) return;

      const dx = event.clientX - pointerDownX;
      const dy = event.clientY - pointerDownY;

      if (Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
        pointerMoved = true;
      }
    }

    function onPointerUp(event: PointerEvent) {
      if (!isPointerDown) return;
      isPointerDown = false;

      emitCurrentView(true);

      if (pointerMoved) {
        if (!editable && event.isTrusted) intelligenceRef.current?.("ROTATE");
        return;
      }

      setPointerFromEvent(event);
      raycaster.setFromCamera(pointer, camera);

      const hotspotGroupCurrent = hotspotGroupRef.current;
      if (hotspotGroupCurrent) {
        const hotspotHits = raycaster.intersectObjects(
          hotspotGroupCurrent.children,
          false
        );

        if (hotspotHits.length > 0) {
          const hit = hotspotHits[0]?.object as THREE.Sprite | undefined;
          const targetSceneId = hit?.userData?.targetSceneId as
            | string
            | undefined;
          const hotspot = hit?.userData?.hotspot as Hotspot360 | undefined;

          if (transitionOnHotspot && hotspot && !editable) {
            if (isHotspotTravelingRef.current) return;
            isHotspotTravelingRef.current = true;

            void animateCameraTowardHotspot(hotspot).finally(() => {
              isHotspotTravelingRef.current = false;
              onHotspotClickRef.current?.(targetSceneId, hotspot);
            });

            return;
          }

          onHotspotClickRef.current?.(targetSceneId, hotspot);
          return;
        }
      }

      const sphereMeshCurrent = sphereMeshRef.current;
      if (!sphereMeshCurrent) return;

      const sphereHits = raycaster.intersectObject(sphereMeshCurrent, false);
      if (sphereHits.length === 0) return;

      const point = sphereHits[0]?.point;
      if (!point) return;

      onSceneClickRef.current?.(vector3ToHotspot(point));
    }

    const handleControlsChange = () => {
      emitCurrentView(false);
    };

    const handleControlsEnd = () => {
      emitCurrentView(true);
    };

    controls.addEventListener("change", handleControlsChange);
    controls.addEventListener("end", handleControlsEnd);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);

    function animate() {
      animationId = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }

    animate();

    return () => {
      window.cancelAnimationFrame(animationId);
      controls.removeEventListener("change", handleControlsChange);
      controls.removeEventListener("end", handleControlsEnd);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);

      hotspotTexturesRef.current.forEach((texture) => texture.dispose());
      hotspotTexturesRef.current = [];

      textureRef.current?.dispose();
      textureRef.current = null;

      material.dispose();
      geometry.dispose();
      controls.dispose();
      renderer.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }

      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      sphereMeshRef.current = null;
      hotspotGroupRef.current = null;
      materialRef.current = null;
    };
  }, []);

  useEffect(() => {
    const material = materialRef.current;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;

    if (!material || !renderer || !scene || !camera || !image) return;

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");

    loader.load(
      image,
      (newTexture) => {
        if (cancelled) {
          newTexture.dispose();
          return;
        }

        newTexture.colorSpace = THREE.SRGBColorSpace;
        newTexture.minFilter = THREE.LinearFilter;
        newTexture.magFilter = THREE.LinearFilter;

        const oldTexture = material.map as THREE.Texture | null;
        material.map = newTexture;
        material.needsUpdate = true;
        textureRef.current = newTexture;

        if (oldTexture && oldTexture !== newTexture) {
          oldTexture.dispose();
        }

        camera.fov = DEFAULT_FOV;
        fovRef.current = DEFAULT_FOV;
        camera.updateProjectionMatrix();

        renderer.render(scene, camera);
        renderer.domElement.style.opacity = "1";
        onReadyRef.current?.();
      },
      undefined,
      (err) => {
        console.error("Error loading 360 texture:", err);
        renderer.domElement.style.opacity = "1";
        onReadyRef.current?.();
      }
    );

    return () => {
      cancelled = true;
    };
  }, [image]);

  useEffect(() => {
    const hotspotGroup = hotspotGroupRef.current;
    if (!hotspotGroup) return;

    hotspotGroup.clear();
    hotspotTexturesRef.current.forEach((texture) => texture.dispose());
    hotspotTexturesRef.current = [];

    const visibleHotspots = Array.isArray(hotspots) ? hotspots : [];

    for (const hotspot of visibleHotspots) {
      const hotspotTexture = createHotspotTexture(
        hotspot.label || (editable ? "EDIT" : "GO"),
        editable,
        hotspot.type || "nav"
      );

      if (!hotspotTexture) continue;

      hotspotTexturesRef.current.push(hotspotTexture);

      const spriteMaterial = new THREE.SpriteMaterial({
        map: hotspotTexture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });

      const sprite = new THREE.Sprite(spriteMaterial);
      const position = hotspotToVector3(
        Number(hotspot.yaw || 0),
        Number(hotspot.pitch || 0),
        HOTSPOT_RADIUS
      );
      const sizeMap: Record<HotspotSize, number> = {
        sm: 64,
        md: 90,
        lg: 120,
      };
      const spriteSize = sizeMap[hotspot.size || "md"] || 90;

      sprite.position.copy(position);
      sprite.scale.set(spriteSize, spriteSize, 1);
      sprite.userData = {
        hotspotId: hotspot.id,
        targetSceneId: hotspot.targetSceneId,
        label: hotspot.label,
        hotspot,
      };

      hotspotGroup.add(sprite);
    }
  }, [hotspots, editable]);

  useEffect(() => {
    const controls = controlsRef.current;
    const camera = cameraRef.current;
    if (!controls || !camera) return;

    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    const currentView = vector3ToHotspot(direction);

    const yawDelta = angularDeltaDeg(initialYaw, currentView.yaw);
    const pitchDelta = Math.abs(initialPitch - currentView.pitch);

    if (yawDelta < 0.25 && pitchDelta < 0.25) {
      return;
    }

    const target = targetFromYawPitch(initialYaw, initialPitch);
    controls.target.copy(target);
    controls.update();
    lastEmittedViewRef.current = {
      yaw: Number(initialYaw.toFixed(2)),
      pitch: Number(initialPitch.toFixed(2)),
    };
  }, [initialYaw, initialPitch]);

  return (
    <div data-pem-engagement="VIEWER360" className="relative h-full w-full">
      <div data-pem-engagement="VIEWER360"
        ref={mountRef}
        className={`h-full w-full ${editable ? "cursor-crosshair" : ""}`}
      />
      {editable ? (
        <div data-pem-engagement="VIEWER360" className="pointer-events-none absolute inset-0 z-10">
          <div data-pem-engagement="VIEWER360" className="absolute left-1/2 top-1/2 h-8 w-px -translate-x-1/2 -translate-y-1/2 bg-amber-300/90 shadow-[0_0_10px_rgba(252,211,77,0.65)]" />
          <div data-pem-engagement="VIEWER360" className="absolute left-1/2 top-1/2 h-px w-8 -translate-x-1/2 -translate-y-1/2 bg-amber-300/90 shadow-[0_0_10px_rgba(252,211,77,0.65)]" />
          <div data-pem-engagement="VIEWER360" className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-300/90 bg-amber-300/10 shadow-[0_0_12px_rgba(252,211,77,0.45)]" />
        </div>
      ) : null}
    </div>
  );
}
