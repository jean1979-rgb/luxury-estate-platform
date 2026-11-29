-- STATE CONCIERGE - INITIAL SCHEMA
-- Migracion aislada y no ejecutada.

BEGIN;

-- CreateTable
CREATE TABLE "ConciergeContact" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "country" TEXT,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'es',
    "preferredChannel" TEXT,
    "consentAt" TIMESTAMP(3),
    "consentVersion" TEXT,
    "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConciergeContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConciergeInquiry" (
    "id" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "propertyId" TEXT,
    "listingId" TEXT,
    "assetTitle" TEXT NOT NULL,
    "assetUrl" TEXT,
    "source" TEXT NOT NULL DEFAULT 'WEBSITE',
    "intent" TEXT NOT NULL DEFAULT 'INFORMATION',
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "message" TEXT,
    "assignedUserId" TEXT,
    "nextFollowUpAt" TIMESTAMP(3),
    "lastContactAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConciergeInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConciergeActivity" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT,
    "createdByUserId" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConciergeActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConciergeOpportunity" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'QUALIFICATION',
    "estimatedValue" DECIMAL(20,2),
    "currency" TEXT NOT NULL DEFAULT 'MXN',
    "probability" INTEGER NOT NULL DEFAULT 0,
    "expectedCloseAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "assignedUserId" TEXT,
    "notes" TEXT,
    "lostReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConciergeOpportunity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConciergeContact_email_idx" ON "ConciergeContact"("email");

-- CreateIndex
CREATE INDEX "ConciergeContact_phone_idx" ON "ConciergeContact"("phone");

-- CreateIndex
CREATE INDEX "ConciergeContact_createdAt_idx" ON "ConciergeContact"("createdAt");

-- CreateIndex
CREATE INDEX "ConciergeInquiry_contactId_idx" ON "ConciergeInquiry"("contactId");

-- CreateIndex
CREATE INDEX "ConciergeInquiry_category_status_idx" ON "ConciergeInquiry"("category", "status");

-- CreateIndex
CREATE INDEX "ConciergeInquiry_assignedUserId_status_idx" ON "ConciergeInquiry"("assignedUserId", "status");

-- CreateIndex
CREATE INDEX "ConciergeInquiry_propertyId_idx" ON "ConciergeInquiry"("propertyId");

-- CreateIndex
CREATE INDEX "ConciergeInquiry_listingId_idx" ON "ConciergeInquiry"("listingId");

-- CreateIndex
CREATE INDEX "ConciergeInquiry_nextFollowUpAt_idx" ON "ConciergeInquiry"("nextFollowUpAt");

-- CreateIndex
CREATE INDEX "ConciergeInquiry_createdAt_idx" ON "ConciergeInquiry"("createdAt");

-- CreateIndex
CREATE INDEX "ConciergeActivity_inquiryId_createdAt_idx" ON "ConciergeActivity"("inquiryId", "createdAt");

-- CreateIndex
CREATE INDEX "ConciergeActivity_createdByUserId_idx" ON "ConciergeActivity"("createdByUserId");

-- CreateIndex
CREATE INDEX "ConciergeActivity_scheduledAt_completedAt_idx" ON "ConciergeActivity"("scheduledAt", "completedAt");

-- CreateIndex
CREATE INDEX "ConciergeOpportunity_inquiryId_idx" ON "ConciergeOpportunity"("inquiryId");

-- CreateIndex
CREATE INDEX "ConciergeOpportunity_stage_idx" ON "ConciergeOpportunity"("stage");

-- CreateIndex
CREATE INDEX "ConciergeOpportunity_assignedUserId_stage_idx" ON "ConciergeOpportunity"("assignedUserId", "stage");

-- CreateIndex
CREATE INDEX "ConciergeOpportunity_expectedCloseAt_idx" ON "ConciergeOpportunity"("expectedCloseAt");

-- AddForeignKey
ALTER TABLE "ConciergeInquiry" ADD CONSTRAINT "ConciergeInquiry_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "ConciergeContact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConciergeActivity" ADD CONSTRAINT "ConciergeActivity_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "ConciergeInquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConciergeOpportunity" ADD CONSTRAINT "ConciergeOpportunity_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "ConciergeInquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
