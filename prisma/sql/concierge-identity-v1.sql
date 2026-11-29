BEGIN;

CREATE TABLE "ConciergeIdentityChallenge" (
  "id" TEXT NOT NULL,
  "inquiryId" TEXT NOT NULL,
  "visitorId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "emailHash" TEXT NOT NULL,
  "consentVersion" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),

  CONSTRAINT "ConciergeIdentityChallenge_pkey"
    PRIMARY KEY ("id"),

  CONSTRAINT "ConciergeIdentityChallenge_inquiryId_fkey"
    FOREIGN KEY ("inquiryId")
    REFERENCES "ConciergeInquiry"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT "ConciergeIdentityChallenge_visitorId_fkey"
    FOREIGN KEY ("visitorId")
    REFERENCES "IntelligenceVisitor"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT "ConciergeIdentityChallenge_dates_check"
    CHECK (
      "expiresAt" > "createdAt"
      AND (
        "consumedAt" IS NULL OR (
          "consumedAt" >= "createdAt"
          AND "consumedAt" < "expiresAt"
        )
      )
    )
);

CREATE UNIQUE INDEX "ConciergeIdentityChallenge_inquiryId_key"
ON "ConciergeIdentityChallenge"("inquiryId");

CREATE UNIQUE INDEX "ConciergeIdentityChallenge_tokenHash_key"
ON "ConciergeIdentityChallenge"("tokenHash");

CREATE INDEX "ConciergeIdentityChallenge_visitorId_idx"
ON "ConciergeIdentityChallenge"("visitorId");

CREATE INDEX "ConciergeIdentityChallenge_expiresAt_idx"
ON "ConciergeIdentityChallenge"("expiresAt");

COMMIT;
