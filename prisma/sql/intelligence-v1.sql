-- PRIVATE ESTATES INTELLIGENCE
-- SQL aislado. No ejecutar automaticamente.

BEGIN;

CREATE TABLE "IntelligenceVisitor" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "consentVersion" TEXT NOT NULL,
    "consentedAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntelligenceVisitor_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IntelligenceSession" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "landingPath" TEXT,
    "referrerHost" TEXT,

    CONSTRAINT "IntelligenceSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IntelligenceEvent" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "category" TEXT,
    "propertyId" TEXT,
    "listingId" TEXT,
    "type" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "IntelligenceEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IntelligenceContactLink" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "IntelligenceContactLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "IntelligenceVisitor_tokenHash_key" ON "IntelligenceVisitor"("tokenHash");

CREATE INDEX "IntelligenceVisitor_lastSeenAt_idx" ON "IntelligenceVisitor"("lastSeenAt");

CREATE INDEX "IntelligenceVisitor_revokedAt_idx" ON "IntelligenceVisitor"("revokedAt");

CREATE INDEX "IntelligenceSession_visitorId_startedAt_idx" ON "IntelligenceSession"("visitorId", "startedAt");

CREATE INDEX "IntelligenceSession_lastActivityAt_idx" ON "IntelligenceSession"("lastActivityAt");

CREATE UNIQUE INDEX "IntelligenceEvent_eventId_key" ON "IntelligenceEvent"("eventId");

CREATE INDEX "IntelligenceEvent_sessionId_occurredAt_idx" ON "IntelligenceEvent"("sessionId", "occurredAt");

CREATE INDEX "IntelligenceEvent_category_type_occurredAt_idx" ON "IntelligenceEvent"("category", "type", "occurredAt");

CREATE INDEX "IntelligenceEvent_propertyId_type_occurredAt_idx" ON "IntelligenceEvent"("propertyId", "type", "occurredAt");

CREATE INDEX "IntelligenceEvent_listingId_type_occurredAt_idx" ON "IntelligenceEvent"("listingId", "type", "occurredAt");

CREATE INDEX "IntelligenceEvent_type_occurredAt_idx" ON "IntelligenceEvent"("type", "occurredAt");

CREATE INDEX "IntelligenceEvent_receivedAt_idx" ON "IntelligenceEvent"("receivedAt");

CREATE INDEX "IntelligenceContactLink_visitorId_status_idx" ON "IntelligenceContactLink"("visitorId", "status");

CREATE INDEX "IntelligenceContactLink_contactId_status_idx" ON "IntelligenceContactLink"("contactId", "status");

CREATE INDEX "IntelligenceContactLink_inquiryId_status_idx" ON "IntelligenceContactLink"("inquiryId", "status");

CREATE UNIQUE INDEX "IntelligenceContactLink_visitorId_inquiryId_key" ON "IntelligenceContactLink"("visitorId", "inquiryId");

ALTER TABLE "IntelligenceSession" ADD CONSTRAINT "IntelligenceSession_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "IntelligenceVisitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "IntelligenceEvent" ADD CONSTRAINT "IntelligenceEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "IntelligenceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "IntelligenceEvent" ADD CONSTRAINT "IntelligenceEvent_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "BrokerProperty"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "IntelligenceEvent" ADD CONSTRAINT "IntelligenceEvent_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "IntelligenceContactLink" ADD CONSTRAINT "IntelligenceContactLink_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "IntelligenceVisitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "IntelligenceContactLink" ADD CONSTRAINT "IntelligenceContactLink_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "ConciergeContact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "IntelligenceContactLink" ADD CONSTRAINT "IntelligenceContactLink_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "ConciergeInquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "IntelligenceEvent"
     ADD CONSTRAINT "IntelligenceEvent_category_check"
     CHECK (
       "category" IS NULL OR "category" IN (
         'REAL_ESTATE', 'YACHTS', 'AVIATION',
         'AUTOMOBILES', 'MOTORCYCLES',
         'WATCHES', 'ART_ANTIQUES'
       )
     );

ALTER TABLE "IntelligenceEvent"
     ADD CONSTRAINT "IntelligenceEvent_asset_check"
     CHECK (
       NOT (
         "propertyId" IS NOT NULL
         AND "listingId" IS NOT NULL
       )
       AND (
         "propertyId" IS NULL OR
         ("category" IS NOT NULL AND "category" = 'REAL_ESTATE')
       )
       AND (
         "listingId" IS NULL OR
         ("category" IS NOT NULL AND "category" <> 'REAL_ESTATE')
       )
     );

ALTER TABLE "IntelligenceContactLink"
     ADD CONSTRAINT "IntelligenceContactLink_status_check"
     CHECK (
       ("status" = 'ACTIVE' AND "revokedAt" IS NULL)
       OR
       ("status" = 'REVOKED' AND "revokedAt" IS NOT NULL)
     );

ALTER TABLE "IntelligenceContactLink"
     ADD CONSTRAINT "IntelligenceContactLink_revocation_check"
     CHECK (
       "revokedAt" IS NULL OR "revokedAt" >= "linkedAt"
     );

ALTER TABLE "IntelligenceVisitor"
     ADD CONSTRAINT "IntelligenceVisitor_revocation_check"
     CHECK (
       "revokedAt" IS NULL OR "revokedAt" >= "consentedAt"
     );

ALTER TABLE "IntelligenceSession"
     ADD CONSTRAINT "IntelligenceSession_dates_check"
     CHECK (
       "lastActivityAt" >= "startedAt"
       AND (
         "endedAt" IS NULL OR
         "endedAt" >= "lastActivityAt"
       )
     );

COMMIT;
