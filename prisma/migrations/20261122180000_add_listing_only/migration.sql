-- Private Estates México
-- Migración aislada: nueva tabla Listing
-- No modifica tablas existentes.

CREATE TABLE "Listing" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "price" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'MXN',
    "location" TEXT,
    "coverImage" TEXT,
    "gallery" JSONB,
    "specifications" JSONB,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Listing_ownerId_idx"
ON "Listing"("ownerId");

CREATE INDEX "Listing_category_status_idx"
ON "Listing"("category", "status");

CREATE UNIQUE INDEX "Listing_ownerId_slug_key"
ON "Listing"("ownerId", "slug");

ALTER TABLE "Listing"
ADD CONSTRAINT "Listing_ownerId_fkey"
FOREIGN KEY ("ownerId")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;
