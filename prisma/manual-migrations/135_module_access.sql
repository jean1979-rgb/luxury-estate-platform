BEGIN;

CREATE TABLE "UserModuleAccess" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "canPublish" BOOLEAN NOT NULL DEFAULT false,
    "requestMessage" TEXT,
    "reviewMessage" TEXT,
    "reviewedById" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "activatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserModuleAccess_pkey"
        PRIMARY KEY ("id"),

    CONSTRAINT "UserModuleAccess_category_check"
        CHECK ("category" IN (
            'REAL_ESTATE',
            'YACHTS',
            'AVIATION',
            'AUTOMOBILES',
            'MOTORCYCLES',
            'WATCHES',
            'ART_ANTIQUES'
        )),

    CONSTRAINT "UserModuleAccess_status_check"
        CHECK ("status" IN (
            'PENDING',
            'ACTIVE',
            'REJECTED',
            'SUSPENDED',
            'REVOKED'
        )),

    CONSTRAINT "UserModuleAccess_publish_check"
        CHECK (
            NOT "canPublish" OR "status" = 'ACTIVE'
        )
);

CREATE UNIQUE INDEX "UserModuleAccess_userId_category_key"
    ON "UserModuleAccess"("userId", "category");

CREATE INDEX "UserModuleAccess_userId_status_idx"
    ON "UserModuleAccess"("userId", "status");

CREATE INDEX "UserModuleAccess_category_status_idx"
    ON "UserModuleAccess"("category", "status");

CREATE INDEX "UserModuleAccess_status_requestedAt_idx"
    ON "UserModuleAccess"("status", "requestedAt");

CREATE INDEX "UserModuleAccess_reviewedById_idx"
    ON "UserModuleAccess"("reviewedById");

ALTER TABLE "UserModuleAccess"
    ADD CONSTRAINT "UserModuleAccess_userId_fkey"
    FOREIGN KEY ("userId")
    REFERENCES "User"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;

ALTER TABLE "UserModuleAccess"
    ADD CONSTRAINT "UserModuleAccess_reviewedById_fkey"
    FOREIGN KEY ("reviewedById")
    REFERENCES "User"("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;

COMMIT;
