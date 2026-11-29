BEGIN;

ALTER TABLE "ConciergeInquiry"
ADD COLUMN "matchingPreferences" JSONB;

ALTER TABLE "ConciergeInquiry"
ADD CONSTRAINT "ConciergeInquiry_matchingPreferences_object"
CHECK (
  "matchingPreferences" IS NULL
  OR jsonb_typeof("matchingPreferences") = 'object'
);

COMMIT;
