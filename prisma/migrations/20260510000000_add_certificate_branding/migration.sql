-- AddColumn: logoUrl on tenants (safe — nullable, no data loss)
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;

-- AddColumn: certificateSignatureName on tenants (safe — nullable, no data loss)
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "certificateSignatureName" TEXT;
