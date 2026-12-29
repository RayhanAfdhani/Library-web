-- CreateEnum
CREATE TYPE "LocationVisibility" AS ENUM ('ALL', 'FRIENDS');

-- CreateTable
CREATE TABLE "member_locations" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "zone" TEXT NOT NULL,
    "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "visibility" "LocationVisibility" NOT NULL DEFAULT 'ALL',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "member_locations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "member_locations_userId_key" ON "member_locations"("userId");

-- CreateIndex
CREATE INDEX "member_locations_updatedAt_idx" ON "member_locations"("updatedAt");

-- AddForeignKey
ALTER TABLE "member_locations" ADD CONSTRAINT "member_locations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

