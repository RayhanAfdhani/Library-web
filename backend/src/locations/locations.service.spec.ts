import { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { FriendLookup } from './friend-lookup';
import { LIBRARY, ZONES, distanceToLibrary } from './library-zones';
import { LocationsService } from './locations.service';

const me: AuthUser = { id: 1, username: 'm', name: 'M', email: 'm@t.id', role: 'MEMBER' };
const center = { latitude: LIBRARY.latitude, longitude: LIBRARY.longitude };
// 1 derajat lintang kira-kira 111.195 m
const north = (meters: number) => ({ latitude: LIBRARY.latitude + meters / 111_195, longitude: LIBRARY.longitude });

const row = (userId: number, extra: object = {}) => ({
  userId, ...center, zone: ZONES[0].name, isAnonymous: false, visibility: 'ALL',
  updatedAt: new Date(), user: { name: `Anggota ${userId}`, avatarUrl: 'a.png' }, ...extra,
});

function makeService(rows: object[] = [], friendIds: number[] = []) {
  const prisma = {
    memberLocation: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      findMany: jest.fn().mockResolvedValue(rows),
    },
  };
  const friends = { friendIds: jest.fn().mockResolvedValue(new Set(friendIds)) };
  const service = new LocationsService(prisma as unknown as PrismaService, friends as unknown as FriendLookup);
  return { prisma, service };
}

describe('geofence 50 meter', () => {
  it('semua zona berada di dalam radius', () => {
    for (const zone of ZONES) expect(distanceToLibrary(zone.latitude, zone.longitude)).toBeLessThanOrEqual(50);
  });

  it('menyimpan posisi pada jarak 49 m', async () => {
    const { service, prisma } = makeService();
    await expect(service.updateMine(me, north(49))).resolves.toMatchObject({ sharing: true, insideRadius: true });
    expect(prisma.memberLocation.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.memberLocation.deleteMany).not.toHaveBeenCalled();
  });

  it('menghapus posisi pada jarak 51 m', async () => {
    const { service, prisma } = makeService();
    await expect(service.updateMine(me, north(51))).resolves.toEqual({ sharing: false, insideRadius: false, distanceMeters: 51 });
    expect(prisma.memberLocation.deleteMany).toHaveBeenCalledWith({ where: { userId: 1 } });
    expect(prisma.memberLocation.upsert).not.toHaveBeenCalled();
  });

  it('check-in manual tidak bisa dipakai dari luar radius', async () => {
    const { service, prisma } = makeService();
    await expect(service.updateMine(me, { ...north(200), zone: ZONES[2].name })).resolves.toMatchObject({ sharing: false });
    expect(prisma.memberLocation.upsert).not.toHaveBeenCalled();
  });

  it('check-in manual menaruh pin di zona yang dipilih', async () => {
    const { service } = makeService();
    await expect(service.updateMine(me, { ...center, zone: ZONES[2].name })).resolves.toMatchObject({
      zone: ZONES[2].name, latitude: ZONES[2].latitude, longitude: ZONES[2].longitude,
    });
  });
});

describe('hapus posisi', () => {
  it('menghapus hanya posisi sendiri', async () => {
    const { service, prisma } = makeService();
    await expect(service.removeMine(me)).resolves.toEqual({ sharing: false });
    expect(prisma.memberLocation.deleteMany).toHaveBeenCalledWith({ where: { userId: 1 } });
  });
});

describe('peta', () => {
  it('hanya meminta anggota lain yang aktif 5 menit terakhir', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2027-01-01T10:00:00Z'));
    const { service, prisma } = makeService();
    await service.map(me, {});
    expect(prisma.memberLocation.findMany.mock.calls[0][0].where).toEqual({
      userId: { not: 1 },
      updatedAt: { gte: new Date('2027-01-01T09:55:00Z') },
      user: { isActive: true, role: 'MEMBER' },
    });
    jest.useRealTimers();
  });

  it('menyamarkan anggota anonim yang bukan teman tanpa membocorkan identitas', async () => {
    const { service } = makeService([row(2, { isAnonymous: true })]);
    const [person] = await service.map(me, {});
    expect(person).toMatchObject({ name: 'Anonim', userId: null, avatarUrl: null, isAnonymous: true });
    expect(JSON.stringify(person)).not.toContain('Anggota 2');
  });

  it('teman tetap melihat nama walau anonim', async () => {
    const { service } = makeService([row(2, { isAnonymous: true })], [2]);
    await expect(service.map(me, {})).resolves.toMatchObject([{ name: 'Anggota 2', isFriend: true }]);
  });

  it('filter friends dan visibility FRIENDS menyembunyikan yang bukan teman', async () => {
    const rows = [row(2), row(3, { visibility: 'FRIENDS' })];
    await expect(makeService(rows).service.map(me, {})).resolves.toHaveLength(1);
    await expect(makeService(rows).service.map(me, { filter: 'friends' })).resolves.toHaveLength(0);
    await expect(makeService(rows, [3]).service.map(me, { filter: 'friends' })).resolves.toMatchObject([{ userId: 3 }]);
  });

  it('membuang posisi di luar radius', async () => {
    const { service } = makeService([row(2, north(80))]);
    await expect(service.map(me, {})).resolves.toHaveLength(0);
  });
});
