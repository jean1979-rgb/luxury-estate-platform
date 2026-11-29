"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { LISTING_CATEGORY_ROUTES, supportsListingScenes360 } from "@/lib/listings/category-routes";
import AdminCoverTab from "@/components/admin/AdminCoverTab";
import AdminPhotosTab from "@/components/admin/AdminPhotosTab";
import { Viewer360Stage } from "@/modules/viewer360";
import AdminScenes360Tab from "@/components/admin/AdminScenes360Tab";
import type {
  AdminScene360,
  AdminHotspotType,
} from "@/types/admin";

import {
  CATEGORY_CONFIG,
  type ListingCategory,
} from "@/lib/listings/categories";

type FormValues = Record<string, string>;



const inputClass =
  "mt-2 w-full rounded-xl border border-white/15 bg-[#101113] px-4 py-3 text-sm text-white outline-none transition focus:border-[#d6c3a1]";

const labelClass =
  "block text-xs uppercase tracking-[0.12em] text-white/55";

type ListingEditorProps = {
  category: ListingCategory;
  editId?: string;
};

export default function ListingEditor({
  category,
  editId,
}: ListingEditorProps) {
  const fields = CATEGORY_CONFIG[category].fields;
  const categoryLabel = CATEGORY_CONFIG[category].label;
  const categorySlug = LISTING_CATEGORY_ROUTES[category];
  const apiBase = `/api/listings/${categorySlug}`;
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = pathname.startsWith("/admin/");
  const isEditing = Boolean(editId);

  useEffect(() => {
    fetch(apiBase, { cache: "no-store" })
      .then((response) => {
        if (response.status === 401) {
          router.replace("/broker/login");
        }
      })
      .catch(() => {});
  }, [router, apiBase, category]);

  const [values, setValues] = useState<FormValues>({
    title: "",
    description: "",
    price: "",
    currency: "USD",
    location: "",
    coverImage: "",
  });

  const [specifications, setSpecifications] =
    useState<FormValues>({});

  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  type ListingPhoto = { key: string; url: string };
  const [gallery, setGallery] = useState<ListingPhoto[]>([]);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [listingScenes, setListingScenes] = useState<
    AdminScene360[]
  >([]);
  const [uploadingPanorama, setUploadingPanorama] = useState(false);
  const [activeHotspotScene, setActiveHotspotScene] =
    useState<string | null>(null);
  const [savingScenes, setSavingScenes] = useState(false);
  const [scenesDirty, setScenesDirty] = useState(false);

  const hotspotTypeOptions: Array<{
    value: AdminHotspotType;
    label: string;
  }> = [
    { value: "nav", label: "Navegación" },
    { value: "stairs-up", label: category === "YACHTS" ? "Subir cubierta" : "Subir nivel" },
    { value: "stairs-down", label: category === "YACHTS" ? "Bajar cubierta" : "Bajar nivel" },
    { value: "terrace", label: category === "YACHTS" ? "Cubierta / terraza" : "Exterior / terraza" },
    { value: "living", label: "Salón" },
    { value: "bedroom", label: category === "YACHTS" ? "Camarote" : "Habitacion / espacio" },
    { value: "bathroom", label: "Baño" },
    { value: "kitchen", label: "Cocina" },
    { value: "dining", label: "Comedor" },
    { value: "pool", label: "Alberca" },
    { value: "spa", label: "Spa" },
    { value: "view", label: "Vista" },
    { value: "amenity", label: "Amenidad" },
    { value: "room", label: "Espacio interior" },
  ];




  const [message, setMessage] = useState("");
  const [createdId, setCreatedId] = useState("");
  const [loading, setLoading] = useState(Boolean(editId));

  useEffect(() => {
    if (!editId) return;

    let cancelled = false;

    async function loadListing() {
      setLoading(true);
      setMessage("");

      try {
        const response = await fetch(
          `${apiBase}/${encodeURIComponent(editId!)}`,
          { cache: "no-store" }
        );

        if (response.status === 401) {
          router.replace("/broker/login");
          return;
        }

        const result = await response.json();

        if (!response.ok || !result.ok) {
          throw new Error(
            result.message || "No se pudo cargar el activo."
          );
        }

        if (cancelled) return;

        const item = result.item;

        setValues({
          title: item.title || "",
          description: item.description || "",
          price: item.price || "",
          currency: item.currency || "USD",
          location: item.location || "",
          coverImage: item.coverImage || "",
        });

        const loadedSpecs: Record<string, string> = {};

        if (
          item.specifications &&
          typeof item.specifications === "object" &&
          !Array.isArray(item.specifications)
        ) {
          for (const field of fields) {
            const value = item.specifications[field.key];

            if (value !== undefined && value !== null) {
              loadedSpecs[field.key] = String(value);
            }
          }
        }

        setSpecifications(loadedSpecs);
        const galleryResponse = await fetch(
          `${apiBase}/${encodeURIComponent(editId!)}/photos`,
          { cache: "no-store" }
        );

        const galleryResult = await galleryResponse.json();

        if (!galleryResponse.ok || !galleryResult.ok) {
          throw new Error(
            galleryResult.message || "No se pudo cargar la galería."
          );
        }

        if (!cancelled) {
          setGallery(
            Array.isArray(galleryResult.photos)
              ? galleryResult.photos
              : []
          );
        }
        if (supportsListingScenes360(category)) {
          const scenesResponse = await fetch(
            `${apiBase}/${encodeURIComponent(editId!)}/scenes360`,
            { cache: "no-store" }
          );

          const scenesResult = await scenesResponse.json();

          if (!scenesResponse.ok || !scenesResult.ok) {
            throw new Error(
              scenesResult.message || "No se pudieron cargar las escenas 360."
            );
          }

          if (!cancelled) {
            setListingScenes(
              Array.isArray(scenesResult.scenes)
                ? scenesResult.scenes
                : []
            );
        }
        }

      } catch (error) {
        if (!cancelled) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Error al cargar la embarcación."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadListing();

    return () => {
      cancelled = true;
    };
  }, [editId, router, apiBase, fields, category]);

  function update(key: string, value: string) {
    setValues((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function updateSpecification(
    key: string,
    value: string
  ) {
    setSpecifications((previous) => ({
      ...previous,
      [key]: value,
    }));
  }



  async function saveGallery(
    listingId: string,
    photos: ListingPhoto[],
    preferredCover: string = values.coverImage
  ) {
    const coverKey =
      photos.find((photo) => photo.url === preferredCover)?.key ??
      photos[0]?.key ??
      null;

    const response = await fetch(
      `${apiBase}/${encodeURIComponent(listingId)}/photos`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photos, coverKey }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(
        result.message || "No se pudo guardar la galería."
      );
    }

    setGallery(result.photos);
    update("coverImage", result.coverImage ?? "");
  }

  async function selectGalleryCover(image: string) {
    const listingId = editId || createdId;

    if (!listingId || uploadingGallery || uploadingCover) return;

    if (!gallery.some((photo) => photo.url === image)) {
      setMessage("Selecciona una fotografía de la galería.");
      return;
    }

    setUploadingGallery(true);

    try {
      await saveGallery(listingId, gallery, image);
      setMessage("Portada actualizada correctamente.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Error de portada."
      );
    } finally {
      setUploadingGallery(false);
    }
  }

  async function uploadGallery(file: File) {
    if (uploadingGallery || uploadingCover) {
      setMessage("Espera a que termine la operación multimedia.");
      return;
    }

    const listingId = editId || createdId;
    if (!listingId) {
      setMessage("Primero guarda el activo como borrador.");
      return;
    }
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size <= 0 ||
      file.size > 15 * 1024 * 1024
    ) {
      setMessage("Imagen inválida. Máximo 15 MB.");
      return;
    }

    setUploadingGallery(true);
    setMessage("");

    try {
      const base = `${apiBase}/${encodeURIComponent(listingId)}`;
      const presignResponse = await fetch(`${base}/photos/presign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: file.type,
          fileSize: file.size,
        }),
      });
      const presign = await presignResponse.json();
      if (!presignResponse.ok || !presign.ok) {
        throw new Error(presign.message || "Error de autorización R2.");
      }

      const uploadResponse = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!uploadResponse.ok) {
        throw new Error("No se pudo subir la fotografía.");
      }

      const currentResponse = await fetch(`${base}/photos`, {
        cache: "no-store",
      });
      const current = await currentResponse.json();
      if (!currentResponse.ok || !current.ok) {
        throw new Error(current.message || "No se pudo consultar la galería.");
      }

      const currentPhotos: ListingPhoto[] = Array.isArray(current.photos)
        ? current.photos
        : [];

      await saveGallery(listingId, [
        ...currentPhotos,
        { key: presign.key, url: presign.url },
      ]);

      setMessage("Fotografía agregada correctamente.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error de galería.");
    } finally {
      setUploadingGallery(false);
    }
  }

  async function removeGalleryImage(index: number) {
    if (uploadingGallery || uploadingCover) {
      setMessage("Espera a que termine la operación multimedia.");
      return;
    }

    const listingId = editId || createdId;
    if (!listingId) return;
    setUploadingGallery(true);

    try {
      await saveGallery(
        listingId,
        gallery.filter((_, position) => position !== index)
      );
      setMessage("Fotografía retirada de la galería.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error.");
    } finally {
      setUploadingGallery(false);
    }
  }

  async function reorderGallery(from: number, to: number) {
    if (uploadingGallery || uploadingCover) {
      setMessage("Espera a que termine la operación multimedia.");
      return;
    }

    const listingId = editId || createdId;
    if (!listingId || from === to) return;
    const reordered = [...gallery];
    const [photo] = reordered.splice(from, 1);
    if (!photo) return;
    reordered.splice(to, 0, photo);
    setUploadingGallery(true);

    try {
      await saveGallery(listingId, reordered);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error.");
    } finally {
      setUploadingGallery(false);
    }
  }



  function changeScenes(
    change: (current: AdminScene360[]) => AdminScene360[]
  ) {
    setListingScenes(change);
    setScenesDirty(true);
  }

  async function saveScenes360() {
    if (!supportsListingScenes360(category)) return;

    const listingId = editId || createdId;

    if (!listingId) {
      setMessage("Primero guarda el activo como borrador.");
      return;
    }

    setSavingScenes(true);

    try {
      const response = await fetch(
        `${apiBase}/${encodeURIComponent(listingId)}/scenes360`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenes: listingScenes }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.message || "No se pudieron guardar las escenas."
        );
      }

      setListingScenes(result.scenes);
      setScenesDirty(false);
      setMessage("Recorrido 360 guardado correctamente.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Error al guardar el recorrido."
      );
    } finally {
      setSavingScenes(false);
    }
  }

  async function uploadPanorama(file: File) {
    if (!supportsListingScenes360(category)) return;

    if (scenesDirty || savingScenes || uploadingPanorama) {
      setMessage("Guarda los cambios del recorrido antes de subir otra panorámica.");
      return;
    }

    if (listingScenes.length >= 40) {
      setMessage("Máximo 40 escenas por activo.");
      return;
    }

    const listingId = editId || createdId;

    if (!listingId) {
      setMessage("Primero guarda el activo como borrador.");
      return;
    }

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size <= 0 ||
      file.size > 30 * 1024 * 1024
    ) {
      setMessage("Panorámica inválida. Máximo 30 MB.");
      return;
    }

    setUploadingPanorama(true);
    setMessage("");

    try {
      const base = `${apiBase}/${encodeURIComponent(listingId)}`;

      const presignResponse = await fetch(`${base}/scenes360/presign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: file.type,
          fileSize: file.size,
        }),
      });

      const presign = await presignResponse.json();

      if (!presignResponse.ok || !presign.ok) {
        throw new Error(
          presign.message || "No se pudo autorizar la panorámica."
        );
      }

      const uploadResponse = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!uploadResponse.ok) {
        throw new Error("No se pudo subir la panorámica a R2.");
      }

      const scenesResponse = await fetch(`${base}/scenes360`, {
        cache: "no-store",
      });

      const current = await scenesResponse.json();

      if (!scenesResponse.ok || !current.ok) {
        throw new Error(
          current.message || "No se pudieron consultar las escenas."
        );
      }

      const existingScenes = Array.isArray(current.scenes)
        ? current.scenes
        : [];

      const nextScenes = [
        ...existingScenes,
        {
          id: crypto.randomUUID(),
          title: file.name.replace(/\.[^.]+$/, ""),
          image: presign.url,
          hotspots: [],
        },
      ];

      const saveResponse = await fetch(`${base}/scenes360`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenes: nextScenes }),
      });

      const saved = await saveResponse.json();

      if (!saveResponse.ok || !saved.ok) {
        throw new Error(
          saved.message || "No se pudo guardar la escena."
        );
      }

      setListingScenes(
        Array.isArray(saved.scenes) ? saved.scenes : nextScenes
      );
      setMessage("Panorámica 360° subida correctamente.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Error al subir la panorámica."
      );
    } finally {
      setUploadingPanorama(false);
    }
  }

  async function uploadCover(file: File) {
    if (uploadingGallery || uploadingCover) {
      setMessage("Espera a que termine la operación multimedia.");
      return;
    }

    const listingId = editId || createdId;

    if (!listingId) {
      setMessage("Primero guarda el activo como borrador.");
      return;
    }

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size <= 0 ||
      file.size > 15 * 1024 * 1024
    ) {
      setMessage("Selecciona una imagen JPG, PNG o WebP de máximo 15 MB.");
      return;
    }

    setUploadingCover(true);
    setMessage("");

    try {
      const base = `${apiBase}/${encodeURIComponent(listingId)}`;

      const presignResponse = await fetch(`${base}/photos/presign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: file.type,
          fileSize: file.size,
        }),
      });

      const presign = await presignResponse.json();

      if (!presignResponse.ok || !presign.ok) {
        throw new Error(presign.message || "No se pudo autorizar la carga.");
      }

      const uploadResponse = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!uploadResponse.ok) {
        throw new Error("No se pudo subir la fotografía a R2.");
      }

      const currentResponse = await fetch(`${base}/photos`, {
        cache: "no-store",
      });

      const current = await currentResponse.json();

      if (!currentResponse.ok || !current.ok) {
        throw new Error(current.message || "No se pudo consultar la galería.");
      }

      const existingPhotos = Array.isArray(current.photos)
        ? current.photos
        : [];

      await saveGallery(
        listingId,
        [
          ...existingPhotos,
          { key: presign.key, url: presign.url },
        ],
        presign.url
      );

      setMessage("Portada subida y guardada correctamente.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Error al subir la portada."
      );
    } finally {
      setUploadingCover(false);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      saving ||
      loading ||
      uploadingCover ||
      uploadingGallery ||
      uploadingPanorama ||
      savingScenes
    ) return;

    const listingId = editId || createdId;

    setSaving(true);
    setMessage("");


    try {
      const response = await fetch(
        listingId
          ? `${apiBase}/${encodeURIComponent(listingId)}`
          : apiBase,
        {
          method: listingId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: values.title,
            description: values.description,
            price: values.price,
            currency: values.currency,
            location: values.location,
            specifications,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.message || "No se pudo guardar."
        );
      }

      if (listingId) {
        setMessage("Cambios guardados correctamente.");
        router.refresh();
      } else {
        setCreatedId(result.item.id);
        setMessage("Activo guardado correctamente como borrador.");
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Ocurrió un error."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="w-full min-w-0 px-5 py-9 text-white md:px-10 lg:px-12">
      <div className="mx-auto w-full max-w-[1500px]">
        <Link
          href={`/${isAdmin ? "admin" : "broker"}/${categorySlug}`}
          className="text-sm text-[#d6c3a1] hover:underline"
        >
          ← Volver al inventario
        </Link>

        <header className="mt-10 border-b border-white/10 pb-8">
          <p className="text-xs uppercase tracking-[0.3em] text-[#d6c3a1]">
            Private Estates México
          </p>

          <h1 className="mt-4 text-3xl font-light md:text-4xl">
            {`${isEditing ? "Editar" : "Registrar"} ${categoryLabel}`}
          </h1>

          <p className="mt-3 text-sm text-white/50">
            {isEditing
              ? "Actualización de información de la embarcación"
              : "Nuevo activo · Guardado inicial como borrador"}
          </p>
        </header>

        <form onSubmit={save} className="mt-10 space-y-10">
          <section className="rounded-2xl border border-white/10 bg-[#161719] p-6 md:p-8">
            <h2 className="text-xl font-light text-[#d6c3a1]">
              Información general
            </h2>

            <div className="mt-7 grid gap-6 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={labelClass}>
                  Nombre / título *
                </label>
                <input
                  required
                  maxLength={200}
                  className={inputClass}
                  value={values.title}
                  onChange={(event) =>
                    update("title", event.target.value)
                  }
                  placeholder="Ej. Azimut Grande 27M"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Precio
                </label>
                <input
                  className={inputClass}
                  value={values.price}
                  onChange={(event) =>
                    update("price", event.target.value)
                  }
                  placeholder="Ej. 4500000"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Moneda
                </label>
                <select
                  className={inputClass}
                  value={values.currency}
                  onChange={(event) =>
                    update("currency", event.target.value)
                  }
                >
                  <option value="USD">USD</option>
                  <option value="MXN">MXN</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>
                  Ubicación
                </label>
                <input
                  className={inputClass}
                  value={values.location}
                  onChange={(event) =>
                    update("location", event.target.value)
                  }
                  placeholder="Ej. Cancún, Quintana Roo"
                />
              </div>

              

              
            </div>
          </section>

          <AdminCoverTab
              coverImage={values.coverImage}
              description={values.description}
              uploadingCover={uploadingCover || uploadingGallery}
              onCoverImageChange={(value) => {
                if (gallery.some((photo) => photo.url === value)) {
                  void selectGalleryCover(value);
                } else if (value !== values.coverImage) {
                  setMessage("Sube la portada o selecciónala desde la galería.");
                }
              }}
              onDescriptionChange={(value) => update("description", value)}
              onUploadCover={uploadCover}
            />

            <section className="rounded-2xl border border-white/10 bg-[#161719] p-6 md:p-8">
              <h2 className="mb-6 text-xl font-light text-[#d6c3a1]">
                Galería fotográfica
              </h2>
              <AdminPhotosTab
                gallery={gallery.map((photo) => photo.url)}
                pdfGallery={[]}
                pdfAssignments={{}}
                coverImage={values.coverImage}
                uploadingGallery={uploadingGallery || uploadingCover}
                onUploadGallery={uploadGallery}
                onRemoveGalleryImage={removeGalleryImage}
                onReorderGallery={reorderGallery}
                onTogglePdfImage={() => {}}
                onSetPdfAssignment={() => {}}
              onUseAsCover={selectGalleryCover}
              />
            </section>

            {supportsListingScenes360(category) && (
<section className="rounded-2xl border border-white/10 bg-[#161719] p-6 md:p-8">
              <h2 className="mb-4 text-xl font-light text-[#d6c3a1]">
                Recorrido virtual 360°
              </h2>
              <fieldset disabled={savingScenes || uploadingPanorama}>
                <AdminScenes360Tab
                  scenes={listingScenes}
                  uploadingScenes={uploadingPanorama}
                  activeHotspotScene={activeHotspotScene}
                  hotspotTypeOptions={hotspotTypeOptions}
                  onUploadScene={uploadPanorama}
                  onAddScene={() => {
                    setMessage("Sube una panorámica para agregar una escena.");
                  }}
                  onRemoveScene={(index) => {
                    changeScenes((current) => {
                      const removed = current[index]?.id;
                      return current
                        .filter((_, i) => i !== index)
                        .map((scene) => ({
                          ...scene,
                          hotspots: scene.hotspots.filter(
                            (hotspot) => hotspot.targetSceneId !== removed
                          ),
                        }));
                    });
                    setActiveHotspotScene(null);
                  }}
                  onReorderScenes={(from, to) => {
                    changeScenes((current) => {
                      const next = [...current];
                      const [scene] = next.splice(from, 1);
                      if (scene) next.splice(to, 0, scene);
                      return next;
                    });
                  }}
                  onUpdateScene={(index, patch) => {
                    changeScenes((current) =>
                      current.map((scene, i) =>
                        i === index ? { ...scene, ...patch } : scene
                      )
                    );
                  }}
                  onAddHotspot={(sceneIndex, coords) => {
                    changeScenes((current) =>
                      current.map((scene, i) =>
                        i === sceneIndex && scene.hotspots.length < 30
                          ? {
                              ...scene,
                              hotspots: [
                                ...scene.hotspots,
                                {
                                  id: crypto.randomUUID(),
                                  label: "",
                                  yaw: coords.yaw,
                                  pitch: coords.pitch,
                                  type: "nav",
                                  size: "md",
                                },
                              ],
                            }
                          : scene
                      )
                    );
                  }}
                  onSetActiveHotspotScene={setActiveHotspotScene}
                  onUpdateHotspot={(sceneIndex, hotspotIndex, patch) => {
                    changeScenes((current) =>
                      current.map((scene, i) =>
                        i === sceneIndex
                          ? {
                              ...scene,
                              hotspots: scene.hotspots.map((hotspot, j) =>
                                j === hotspotIndex
                                  ? {
                                      ...hotspot,
                                      ...patch,
                                      targetSceneId:
                                        Object.prototype.hasOwnProperty.call(patch, "targetSceneId")
                          ? patch.targetSceneId || undefined
                          : hotspot.targetSceneId,
                                    }
                                  : hotspot
                              ),
                            }
                          : scene
                      )
                    );
                  }}
                  onRemoveHotspot={(sceneIndex, hotspotIndex) => {
                    changeScenes((current) =>
                      current.map((scene, i) =>
                        i === sceneIndex
                          ? {
                              ...scene,
                              hotspots: scene.hotspots.filter(
                                (_, j) => j !== hotspotIndex
                              ),
                            }
                          : scene
                      )
                    );
                  }}
                  yawToPercent={(yaw) =>
                    (((yaw + 180) % 360 + 360) % 360) / 360 * 100
                  }
                  pitchToPercent={(pitch) =>
                    (90 - pitch) / 180 * 100
                  }
                />
              </fieldset>

              <button
                type="button"
                disabled={savingScenes || uploadingPanorama || !scenesDirty}
                onClick={() => void saveScenes360()}
                className="my-5 rounded-xl border border-[#d6c3a1]/50 px-5 py-3 text-[#d6c3a1] disabled:opacity-40"
              >
                {savingScenes ? "Guardando..." : "Guardar recorrido 360°"}
              </button>

              {scenesDirty && (
                <p className="mb-4 text-sm text-amber-400">
                  Hay cambios del recorrido pendientes de guardar.
                </p>
              )}

              {listingScenes.length > 0 ? (
                <Viewer360Stage
                  scenes={listingScenes}
                  className="h-[420px] w-full overflow-hidden rounded-xl"
                />
              ) : (
                <p className="text-sm text-white/60">
                  Este activo todavía no tiene panorámicas 360°.
                </p>
              )}
            </section>
            )}

            <section className="rounded-2xl border border-white/10 bg-[#161719] p-6 md:p-8">
            <h2 className="text-xl font-light text-[#d6c3a1]">
              Especificaciones técnicas
            </h2>

            <p className="mt-2 text-sm text-white/45">
              Características particulares de la embarcación.
            </p>

            <div className="mt-7 grid gap-6 md:grid-cols-2">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className={labelClass}>
                    {field.label}
                  </label>

                  {field.type === "select" ? (
                    <select
                      className={inputClass}
                      value={specifications[field.key] || ""}
                      onChange={(event) =>
                        updateSpecification(
                          field.key,
                          event.target.value
                        )
                      }
                    >
                      <option value="">Seleccionar</option>
                      {field.options?.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={
                        field.type === "number"
                          ? "number"
                          : "text"
                      }
                      min={
                        field.type === "number"
                          ? "0"
                          : undefined
                      }
                      step={
                        field.type === "number"
                          ? "any"
                          : undefined
                      }
                      className={inputClass}
                      value={specifications[field.key] || ""}
                      onChange={(event) =>
                        updateSpecification(
                          field.key,
                          event.target.value
                        )
                      }
                    />
                  )}
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-5 pb-12">
            <button
              type="submit"
              disabled={saving || loading || (!isEditing && Boolean(createdId))}
              className="rounded-xl bg-[#d6c3a1] px-7 py-3.5 text-sm font-semibold text-[#111214] transition hover:bg-[#e5d5b9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Guardando..."
                : loading
                  ? "Cargando..."
                  : isEditing
                    ? "Guardar cambios"
                    : createdId
                      ? "Borrador guardado"
                      : "Guardar borrador"}
            </button>

            {message && (
              <p
                role="status"
                className={
                  (createdId || message === "Cambios guardados correctamente.")
                    ? "text-sm text-emerald-400"
                    : "text-sm text-amber-300"
                }
              >
                {message}
              </p>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}
