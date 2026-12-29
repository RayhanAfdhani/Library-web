import { NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SavedBooksService } from './saved-books.service';

const me: AuthUser = { id: 4, username: 'm', name: 'Raka', email: 'm@t.id', role: 'MEMBER' };

const bookRow = (id: number) => ({
  id,
  title: `Buku ${id}`,
  author: 'Penulis',
  isbn: null,
  genre: null,
  publishYear: 2020,
  publishedAt: null,
  shelf: 'Rak A-1',
  locationDetail: null,
  synopsis: null,
  totalCopies: 2,
  status: 'AVAILABLE',
  inCatalog: true,
  featured: false,
  coverType: 'IMAGE',
  coverKey: null,
  coverUrl: null,
  coverStyle: null,
  category: { id: 1, name: 'Fiksi' },
});

function makeService() {
  const prisma = {
    book: { findUnique: jest.fn().mockResolvedValue({ id: 1, inCatalog: true }) },
    savedBook: {
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    loan: { groupBy: jest.fn().mockResolvedValue([]) },
  };
  const service = new SavedBooksService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('SavedBooksService', () => {
  it('list: hanya milik anggota yang login, dengan stok tersedia dari pinjaman aktif', async () => {
    const { prisma, service } = makeService();
    prisma.savedBook.findMany.mockResolvedValue([
      { id: 2, memberId: 4, bookId: 11, book: bookRow(11) },
      { id: 1, memberId: 4, bookId: 10, book: bookRow(10) },
    ]);
    prisma.loan.groupBy.mockResolvedValue([{ bookId: 11, _count: { _all: 1 } }]);

    const res = await service.list(me);

    expect(prisma.savedBook.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { memberId: 4, book: { inCatalog: true } } }));
    expect(res.map((b) => b.id)).toEqual([11, 10]);
    expect(res[0].availableCopies).toBe(1);
    expect(res[1].availableCopies).toBe(2);
  });

  it('list: kosong tidak menjalankan query pinjaman', async () => {
    const { prisma, service } = makeService();
    await expect(service.list(me)).resolves.toEqual([]);
    expect(prisma.loan.groupBy).not.toHaveBeenCalled();
  });

  it('add: menyimpan lewat upsert (idempotent) dan mengembalikan status', async () => {
    const { prisma, service } = makeService();
    const res = await service.add(me, 1);
    expect(prisma.savedBook.upsert).toHaveBeenCalledWith({
      where: { memberId_bookId: { memberId: 4, bookId: 1 } },
      create: { memberId: 4, bookId: 1 },
      update: {},
    });
    expect(res).toEqual({ bookId: 1, saved: true });
  });

  it('add: 404 jika buku tidak ada', async () => {
    const { prisma, service } = makeService();
    prisma.book.findUnique.mockResolvedValue(null);
    await expect(service.add(me, 999)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.savedBook.upsert).not.toHaveBeenCalled();
  });

  it('add: 404 jika buku disembunyikan dari katalog', async () => {
    const { prisma, service } = makeService();
    prisma.book.findUnique.mockResolvedValue({ id: 1, inCatalog: false });
    await expect(service.add(me, 1)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('remove: hanya menghapus milik anggota itu dan idempotent', async () => {
    const { prisma, service } = makeService();
    prisma.savedBook.deleteMany.mockResolvedValue({ count: 0 });
    const res = await service.remove(me, 5);
    expect(prisma.savedBook.deleteMany).toHaveBeenCalledWith({ where: { memberId: 4, bookId: 5 } });
    expect(res).toEqual({ bookId: 5, saved: false });
  });
});
