import { Injectable, NotFoundException } from '@nestjs/common';
import { toBookView } from '../books/book.view';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SavedBooksService {
  constructor(private readonly prisma: PrismaService) {}

  /** Daftar buku tersimpan milik anggota (terbaru lebih dulu), dalam format yang sama dengan /books. */
  async list(user: AuthUser) {
    const rows = await this.prisma.savedBook.findMany({
      where: { memberId: user.id, book: { inCatalog: true } },
      include: { book: { include: { category: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const bookIds = rows.map((r) => r.bookId);
    const grouped = bookIds.length
      ? await this.prisma.loan.groupBy({
          by: ['bookId'],
          where: { bookId: { in: bookIds }, status: 'ACTIVE' },
          _count: { _all: true },
        })
      : [];
    const counts = new Map(grouped.map((g) => [g.bookId, g._count._all]));
    return rows.map((r) => toBookView(r.book, counts.get(r.bookId) ?? 0));
  }

  /** Menyimpan buku. Idempotent: menyimpan buku yang sudah tersimpan tidak menimbulkan galat. */
  async add(user: AuthUser, bookId: number) {
    const book = await this.prisma.book.findUnique({ where: { id: bookId }, select: { id: true, inCatalog: true } });
    // Buku yang disembunyikan dari katalog dibalas 404 (sama seperti GET /books/:id untuk anggota).
    if (!book || !book.inCatalog) throw new NotFoundException('Buku tidak ditemukan.');
    await this.prisma.savedBook.upsert({
      where: { memberId_bookId: { memberId: user.id, bookId } },
      create: { memberId: user.id, bookId },
      update: {},
    });
    return { bookId, saved: true };
  }

  /** Menghapus buku dari daftar tersimpan. Idempotent. */
  async remove(user: AuthUser, bookId: number) {
    await this.prisma.savedBook.deleteMany({ where: { memberId: user.id, bookId } });
    return { bookId, saved: false };
  }
}
