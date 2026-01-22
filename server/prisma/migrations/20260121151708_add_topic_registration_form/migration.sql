-- CreateTable
CREATE TABLE "registration_forms" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "baseFormPath" TEXT,
    "studentSignaturePath" TEXT,
    "instructorSignaturePath" TEXT,
    "finalFormPath" TEXT,
    "studentSignedAt" TIMESTAMP(3),
    "instructorSignedAt" TIMESTAMP(3),
    "allSigned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "registration_forms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "registration_forms_registrationId_key" ON "registration_forms"("registrationId");

-- CreateIndex
CREATE INDEX "registration_forms_registrationId_idx" ON "registration_forms"("registrationId");

-- AddForeignKey
ALTER TABLE "registration_forms" ADD CONSTRAINT "registration_forms_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
