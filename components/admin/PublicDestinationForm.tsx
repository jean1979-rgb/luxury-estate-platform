"use client";

import {
  normalizeCollectionCity,
  geographicKey
} from "@/lib/destination-geography";


import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  id?: string;
};

type FormState = {
  name: string;
  slug: string;
  status: string;
  isFeatured: boolean;
  sortOrder: number;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  heroVideoUrl: string;
  heroVideoPoster: string;
  heroVideoTitle: string;
  overviewTitle: string;
  overviewBody: string;
  thesisTitle: string;
  thesisBody: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  slug: "",
  status: "coming_soon",
  isFeatured: false,
  sortOrder: 0,
  heroEyebrow: "",
  heroTitle: "",
  heroSubtitle: "",
  heroImage: "",
  heroVideoUrl: "",
  heroVideoPoster: "",
  heroVideoTitle: "",
  overviewTitle: "",
  overviewBody: "",
  thesisTitle: "",
  thesisBody: "",
  primaryCtaLabel: "",
  primaryCtaHref: "",
  secondaryCtaLabel: "",
  secondaryCtaHref: "",
  seoTitle: "",
  seoDescription: "",
  ogImage: "",
};

export default function PublicDestinationForm({ id }: Props) {
  const router = useRouter();

  const [collectionMode, setCollectionMode] = useState(false);
  const [collectionCity, setCollectionCity] = useState("");
  const [collectionZone, setCollectionZone] = useState("");

  function collectionKey(value: string) {
    return value.normalize("NFD")
      .replace(/[\\u0300-\\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [properties, setProperties] = useState<any[]>([]);
  const [selectedProperties, setSelectedProperties] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/broker/properties")
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
          ? data.items
          : [];

        setProperties(list.filter((p: any) => p.published));
      });
  }, []);

  useEffect(() => {
    if (!form || !("featuredProperties" in form)) return;
    const ids = (form as any).featuredProperties?.map((fp: any) => fp.propertyId) || [];
    setSelectedProperties(ids);
  }, [form]);

  useEffect(() => {
    if (!id) return;

    fetch(`/api/admin/public/destinations/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setForm({
          ...EMPTY_FORM,
          ...Object.fromEntries(
            Object.entries(data || {}).map(([key, value]) => [key, value ?? ""])
          ),
          sortOrder: Number(data?.sortOrder ?? 0),
          isFeatured: Boolean(data?.isFeatured),
        } as FormState);
      })
      .finally(() => setLoading(false));
  }, [id]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function uploadHeroVideo(file: File) {
    setUploadingVideo(true);

    try {
      const res = await fetch("/api/admin/upload/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || "video/mp4",
          kind: "destination-hero-videos",
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok || !data.uploadUrl || !data.url) {
        throw new Error(data.error || "No se pudo preparar la subida.");
      }

      const upload = await fetch(data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "video/mp4" },
        body: file,
      });

      if (!upload.ok) throw new Error(`Upload failed: ${upload.status}`);

      update("heroVideoUrl", data.url);
    } catch (error) {
      console.error("Hero video upload error:", error);
      alert(error instanceof Error ? error.message : "Error subiendo video");
    } finally {
      setUploadingVideo(false);
    }
  }

  async function handleSave() {
    const cityKey = normalizeCollectionCity(collectionCity)?.key || "";
    const zoneKey = geographicKey(collectionZone);

    if (!id && collectionMode &&
        (!cityKey || !zoneKey || cityKey === zoneKey)) {
      alert("Indica una ciudad y una zona validas.");
      return;
    }

    if (!form.name.trim()) {
      alert("Indica el nombre comercial.");
      return;
    }

    setSaving(true);

    const res = await fetch(
      id ? `/api/admin/public/destinations/${id}` : "/api/admin/public/destinations",
      {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          slug: !id && collectionMode
            ? `${cityKey}--${zoneKey}`
            : form.slug,
          featuredProperties: selectedProperties.map((id) => ({
            propertyId: id,
          })),
        }),
      }
    );

    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      alert(data?.error || "Error guardando");
      return;
    }

    if (!id && data?.id) {
      router.push(`/admin/public/destinations/${data.id}`);
      router.refresh();
      return;
    }

    alert("Guardado");
    router.refresh();
  }

  if (loading) {
    return <div className="p-10 text-white">Loading...</div>;
  }

  return (
    <div className="p-10 text-white max-w-4xl space-y-8">
      <div>
        <h1 className="text-3xl font-light">
          {id ? "Edit Destination" : "New Destination"}
        </h1>
      </div>

      <section className="space-y-4 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-light">Base</h2>

        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Name" value={form.name} onChange={(e) => update("name", e.target.value)} />
        {!id && (
          <label className="flex items-center gap-3 text-sm text-white/80">
            <input
              type="checkbox"
              checked={collectionMode}
              onChange={e => setCollectionMode(e.target.checked)}
            />
            Crear coleccion geografica
          </label>
        )}

        {!id && collectionMode ? (
          <div className="space-y-3">
            <input
              className="w-full p-3 bg-black border border-white/20 rounded-xl"
              placeholder="Ciudad"
              value={collectionCity}
              onChange={e => setCollectionCity(e.target.value)}
            />
            <input
              className="w-full p-3 bg-black border border-white/20 rounded-xl"
              placeholder="Zona geografica"
              value={collectionZone}
              onChange={e => setCollectionZone(e.target.value)}
            />
            <p className="text-xs text-white/50">
              Identificador: {collectionKey(collectionCity)}--{collectionKey(collectionZone)}
            </p>
          </div>
        ) : (
          <input
            className="w-full p-3 bg-black border border-white/20 rounded-xl"
            placeholder="Identificador"
            value={form.slug}
            readOnly={Boolean(id) &&
              (form.slug.includes("--") || form.slug === "bosque-real")}
            onChange={e => update("slug", e.target.value)}
          />
        )}

        {id && (form.slug.includes("--") || form.slug === "bosque-real") && (
          <p className="text-xs text-white/50">
            Puedes editar el nombre comercial sin cambiar
            el identificador geografico de la coleccion.
          </p>
        )}

        <select className="w-full p-3 bg-black border border-white/20 rounded-xl" value={form.status} onChange={(e) => update("status", e.target.value)}>
          <option value="published">published</option>
          <option value="coming_soon">coming_soon</option>
          <option value="draft">draft</option>
        </select>

        <input type="number" className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Sort order" value={form.sortOrder} onChange={(e) => update("sortOrder", Number(e.target.value))} />

        <label className="flex items-center gap-3 text-sm text-white/80">
          <input type="checkbox" checked={form.isFeatured} onChange={(e) => update("isFeatured", e.target.checked)} />
          Featured destination
        </label>
      </section>

      <section className="space-y-4 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-light">Hero</h2>

        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Hero eyebrow" value={form.heroEyebrow} onChange={(e) => update("heroEyebrow", e.target.value)} />
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Hero title" value={form.heroTitle} onChange={(e) => update("heroTitle", e.target.value)} />
        <textarea className="w-full p-3 bg-black border border-white/20 rounded-xl min-h-28" placeholder="Hero subtitle" value={form.heroSubtitle} onChange={(e) => update("heroSubtitle", e.target.value)} />
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Hero image URL" value={form.heroImage} onChange={(e) => update("heroImage", e.target.value)} />

        <div className="border-t border-white/10 pt-4 mt-4 space-y-4">
          <h3 className="text-sm uppercase tracking-[0.24em] text-white/40">
            Destination Film
          </h3>

          <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Video URL" value={form.heroVideoUrl} onChange={(e) => update("heroVideoUrl", e.target.value)} />
          <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Video poster image" value={form.heroVideoPoster} onChange={(e) => update("heroVideoPoster", e.target.value)} />
          <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Video title" value={form.heroVideoTitle} onChange={(e) => update("heroVideoTitle", e.target.value)} />

          <label className="inline-block cursor-pointer rounded-xl border border-white/20 px-4 py-2">
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
              className="hidden"
              disabled={uploadingVideo}
              onChange={async (e) => {
                const input = e.currentTarget;
                const file = input.files?.[0];
                if (file) await uploadHeroVideo(file);
                input.value = "";
              }}
            />
            {uploadingVideo ? "Subiendo..." : "Subir video hero"}
          </label>

          {form.heroVideoUrl ? (
            <div className="mt-3 space-y-3">
              <video src={form.heroVideoUrl} controls className="w-full rounded-xl" />

              <button
                type="button"
                onClick={() => {
                  update("heroVideoUrl", "");
                  update("heroVideoPoster", "");
                  update("heroVideoTitle", "");
                }}
                className="rounded-xl border border-red-400/30 px-4 py-3 text-sm text-red-200 transition hover:bg-red-500/10"
              >
                Eliminar video hero
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="space-y-4 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-light">Overview</h2>
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Overview title" value={form.overviewTitle} onChange={(e) => update("overviewTitle", e.target.value)} />
        <textarea className="w-full p-3 bg-black border border-white/20 rounded-xl min-h-32" placeholder="Overview body" value={form.overviewBody} onChange={(e) => update("overviewBody", e.target.value)} />
      </section>

      <section className="space-y-4 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-light">Thesis</h2>
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Thesis title" value={form.thesisTitle} onChange={(e) => update("thesisTitle", e.target.value)} />
        <textarea className="w-full p-3 bg-black border border-white/20 rounded-xl min-h-32" placeholder="Thesis body" value={form.thesisBody} onChange={(e) => update("thesisBody", e.target.value)} />
      </section>

      <section className="space-y-4 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-light">CTAs</h2>
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Primary CTA label" value={form.primaryCtaLabel} onChange={(e) => update("primaryCtaLabel", e.target.value)} />
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Primary CTA href" value={form.primaryCtaHref} onChange={(e) => update("primaryCtaHref", e.target.value)} />
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Secondary CTA label" value={form.secondaryCtaLabel} onChange={(e) => update("secondaryCtaLabel", e.target.value)} />
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="Secondary CTA href" value={form.secondaryCtaHref} onChange={(e) => update("secondaryCtaHref", e.target.value)} />
      </section>

      <section className="space-y-4 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-light">SEO</h2>
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="SEO title" value={form.seoTitle} onChange={(e) => update("seoTitle", e.target.value)} />
        <textarea className="w-full p-3 bg-black border border-white/20 rounded-xl min-h-28" placeholder="SEO description" value={form.seoDescription} onChange={(e) => update("seoDescription", e.target.value)} />
        <input className="w-full p-3 bg-black border border-white/20 rounded-xl" placeholder="OG image URL" value={form.ogImage} onChange={(e) => update("ogImage", e.target.value)} />
      </section>

      <section className="space-y-4 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-light">Featured Residences</h2>

        <div className="space-y-3">
          {properties.map((p) => (
            <label key={p.id} className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={selectedProperties.includes(p.id)}
                onChange={(e) => {
                  setSelectedProperties((prev) =>
                    e.target.checked
                      ? [...prev, p.id]
                      : prev.filter((id) => id !== p.id)
                  );
                }}
              />
              {p.title}
            </label>
          ))}
        </div>
      </section>

      <div className="flex gap-4">
        <button onClick={handleSave} className="bg-white text-black px-5 py-3 rounded-xl">
          {saving ? "Guardando..." : "Guardar"}
        </button>

        <button onClick={() => router.push("/admin/public/destinations")} className="border border-white/20 px-5 py-3 rounded-xl">
          Volver
        </button>
      </div>
    </div>
  );
}
