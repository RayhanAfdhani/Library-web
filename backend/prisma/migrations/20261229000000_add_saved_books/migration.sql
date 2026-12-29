-- CreateTable
CREATE TABLE "saved_books" (
    "id" SERIAL NOT NULL,
    "memberId" INTEGER NOT NULL,
    "bookId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_books_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_books_memberId_createdAt_idx" ON "saved_books"("memberId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "saved_books_memberId_bookId_key" ON "saved_books"("memberId", "bookId");

-- AddForeignKey
ALTER TABLE "saved_books" ADD CONSTRAINT "saved_books_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_books" ADD CONSTRAINT "saved_books_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;
