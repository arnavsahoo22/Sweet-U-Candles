-- CreateTable
CREATE TABLE "ScentLead" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "personality" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
    "consentUpdatedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScentLead_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FragranceProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ScentLead_email_key" ON "ScentLead"("email");

-- CreateIndex
CREATE UNIQUE INDEX "ScentLead_profileId_key" ON "ScentLead"("profileId");
