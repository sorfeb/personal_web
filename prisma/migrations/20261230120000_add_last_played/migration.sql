-- CreateTable
CREATE TABLE "LastPlayed" (
    "userId" TEXT NOT NULL,
    "gameSlug" TEXT NOT NULL,
    "playedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LastPlayed_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "LastPlayed" ADD CONSTRAINT "LastPlayed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
