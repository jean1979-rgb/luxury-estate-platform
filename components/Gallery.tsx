"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  trackPhotoSelection,
  trackPhotoGalleryOpening,
  type IntelligencePhotoAsset,
} from "@/lib/intelligence/photo-tracking";

type GalleryProps = {
  images?: string[];
  title?: string;
  intelligenceAsset?: IntelligencePhotoAsset;
};

export default function Gallery({
  images = [],
  title = "Propiedad",
  intelligenceAsset,
}: GalleryProps) {
  const safeImages = useMemo(
    () =>
      Array.isArray(images)
        ? images.filter((img) => typeof img === "string" && img.trim().length > 0)
        : [],
    [images]
  );

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const indexRef = useRef(0);
  const photoStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = photoStripRef.current;
    if (!strip) return;
    const active = strip.querySelector<HTMLElement>(
      '[aria-current="true"]'
    );
    if (!active) return;
    const left = active.offsetLeft - strip.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < strip.scrollLeft) {
      strip.scrollTo({ left, behavior: "smooth" });
    } else if (right > strip.scrollLeft + strip.clientWidth) {
      strip.scrollTo({
        left: right - strip.clientWidth,
        behavior: "smooth"
      });
    }
  }, [selectedIndex]);
  const openRef = useRef(false);

  const total = safeImages.length;
  const current = safeImages[selectedIndex] ?? safeImages[0] ?? "";

  useEffect(() => {
    indexRef.current = Math.max(
      0, Math.min(indexRef.current, safeImages.length - 1)
    );
    setSelectedIndex(indexRef.current);
  }, [safeImages.length]);

  const selectPhoto = useCallback((nextIndex: number) => {
    const previousIndex = indexRef.current;

    if (!Number.isInteger(nextIndex) ||
        nextIndex < 0 || nextIndex >= total ||
        nextIndex === previousIndex) return;

    indexRef.current = nextIndex;
    setSelectedIndex(nextIndex);

    trackPhotoSelection(
      intelligenceAsset, previousIndex, nextIndex, total
    );
  }, [intelligenceAsset, total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    selectPhoto((indexRef.current - 1 + total) % total);
  }, [selectPhoto, total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    selectPhoto((indexRef.current + 1) % total);
  }, [selectPhoto, total]);

  const closeGallery = useCallback(() => {
    openRef.current = false;
    setOpen(false);
  }, []);

  function openGallery() {
    if (openRef.current || total === 0) return;

    openRef.current = true;
    setOpen(true);

    trackPhotoGalleryOpening(
      intelligenceAsset, indexRef.current, total, false
    );
  }

  useEffect(() => {
    if (!open) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeGallery();
      if (total <= 1) return;
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, total, goPrev, goNext, closeGallery]);

  if (safeImages.length === 0) {
    return (
      <div data-pem-engagement="GALLERY" className="flex h-[560px] w-full items-center justify-center bg-black text-sm text-white/40">
        Sin imágenes disponibles
      </div>
    );
  }

  return (
    <>
      <div data-pem-engagement="GALLERY" className="space-y-4">
        <div data-pem-engagement="GALLERY" className="relative overflow-hidden bg-black">
          <div data-pem-engagement="GALLERY" className="relative h-[360px] w-full cursor-zoom-in md:h-[680px]" onClick={openGallery}>
            <img
              src={current}
              alt={`${title} ${selectedIndex + 1}`}
              className="absolute inset-0 h-full w-full object-contain bg-black"
            />

            {total > 1 ? (
              <>
                <button data-pem-engagement="GALLERY"
                  type="button"
                  onClick={(e) => { e.stopPropagation(); goPrev(); }}
                  className="absolute left-4 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 px-4 py-2 text-4xl leading-none text-white hover:bg-black/65"
                  aria-label="Imagen anterior"
                >
                  ‹
                </button>

                <button data-pem-engagement="GALLERY"
                  type="button"
                  onClick={(e) => { e.stopPropagation(); goNext(); }}
                  className="absolute right-4 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 px-4 py-2 text-4xl leading-none text-white hover:bg-black/65"
                  aria-label="Imagen siguiente"
                >
                  ›
                </button>
              </>
            ) : null}
          </div>
        </div>

        <div data-pem-engagement="GALLERY" className="bg-transparent px-0 pb-0 pt-2">
          {total > 1 ? (
            <div data-pem-engagement="GALLERY" className="flex w-full items-center justify-center gap-2 overflow-hidden md:gap-3">
              <button data-pem-engagement="GALLERY"
                type="button"
                onClick={goPrev}
                className="shrink-0 rounded-full bg-neutral-500/80 px-3 py-2 text-3xl leading-none text-white hover:bg-neutral-600"
                aria-label="Miniatura anterior"
              >
                ‹
              </button>

              <div data-pem-engagement="GALLERY" ref={photoStripRef}
                className="pemPhotoStrip flex min-w-0 items-center gap-2 overflow-x-auto">
                {safeImages.map((image, realIndex) => {
                  const active = realIndex === selectedIndex;

                  return (
                    <button data-pem-engagement="GALLERY"
                      key={`${image}-${realIndex}`}
                      type="button"
                      onClick={() => selectPhoto(realIndex)}
                      className={`relative h-[64px] w-[96px] shrink-0 overflow-hidden border md:h-[84px] md:w-[126px] ${
                        active ? "border-neutral-900 ring-1 ring-neutral-900" : "border-neutral-200"
                      }`}
                      aria-current={active ? "true" : undefined}
                      aria-label={`Ver imagen ${realIndex + 1}`}
                    >
                      <img
                        src={image}
                        alt={`${title} miniatura ${realIndex + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>

              <button data-pem-engagement="GALLERY"
                type="button"
                onClick={goNext}
                className="shrink-0 rounded-full bg-neutral-500/80 px-3 py-2 text-3xl leading-none text-white hover:bg-neutral-600"
                aria-label="Miniatura siguiente"
              >
                ›
              </button>
            </div>
          ) : null}

        </div>
      </div>

      {open ? (
        <div data-pem-engagement="GALLERY"
          className="fixed inset-0 z-[9999] bg-black"
          onClick={() => closeGallery()}
        >
          <button data-pem-engagement="GALLERY"
            type="button"
            onClick={() => closeGallery()}
            className="absolute right-8 top-4 z-30 text-6xl leading-none text-white"
            aria-label="Cerrar"
          >
            ×
          </button>

          {total > 1 ? (
            <>
              <button data-pem-engagement="GALLERY"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="absolute left-6 top-1/2 z-30 -translate-y-1/2 text-7xl leading-none text-white"
                aria-label="Imagen anterior"
              >
                ‹
              </button>

              <button data-pem-engagement="GALLERY"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="absolute right-6 top-1/2 z-30 -translate-y-1/2 text-7xl leading-none text-white"
                aria-label="Imagen siguiente"
              >
                ›
              </button>
            </>
          ) : null}

          <div data-pem-engagement="GALLERY"
            className="flex h-full w-full items-center justify-center p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={current}
              alt={`${title} ampliada ${selectedIndex + 1}`}
              className="max-h-[88vh] max-w-[88vw] object-contain"
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
