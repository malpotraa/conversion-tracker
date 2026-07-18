-- Adds the setup pipeline: Client.serverSideStatus and
-- ConversionPlatformName.setupStage (replacing isSetUp).
-- Existing data: isSetUp = true -> 'live', false -> 'requested'.

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Client" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "clientType" TEXT NOT NULL,
    "accountLead" TEXT NOT NULL,
    "website" TEXT,
    "secondaryDomains" TEXT NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "serverSideStatus" TEXT NOT NULL DEFAULT 'none',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Client" ("accountLead", "clientType", "createdAt", "id", "name", "notes", "secondaryDomains", "status", "updatedAt", "website") SELECT "accountLead", "clientType", "createdAt", "id", "name", "notes", "secondaryDomains", "status", "updatedAt", "website" FROM "Client";
DROP TABLE "Client";
ALTER TABLE "new_Client" RENAME TO "Client";
CREATE UNIQUE INDEX "Client_name_key" ON "Client"("name");
CREATE TABLE "new_ConversionPlatformName" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversionId" TEXT NOT NULL,
    "platformId" TEXT NOT NULL,
    "platformName" TEXT NOT NULL,
    "setupStage" TEXT NOT NULL DEFAULT 'requested',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ConversionPlatformName_conversionId_fkey" FOREIGN KEY ("conversionId") REFERENCES "Conversion" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ConversionPlatformName_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ConversionPlatformName" ("conversionId", "createdAt", "id", "notes", "platformId", "platformName", "updatedAt", "setupStage") SELECT "conversionId", "createdAt", "id", "notes", "platformId", "platformName", "updatedAt", CASE WHEN "isSetUp" THEN 'live' ELSE 'requested' END FROM "ConversionPlatformName";
DROP TABLE "ConversionPlatformName";
ALTER TABLE "new_ConversionPlatformName" RENAME TO "ConversionPlatformName";
CREATE UNIQUE INDEX "ConversionPlatformName_conversionId_platformId_key" ON "ConversionPlatformName"("conversionId", "platformId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
