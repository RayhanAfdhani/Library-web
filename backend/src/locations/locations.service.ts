import { Injectable } from '@nestjs/common';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { MapQueryDto, UpdateLocationDto } from './dto/location.dto';
import { FriendLookup } from './friend-lookup';
import { ACTIVE_WINDOW_MS, LIBRARY, ZONES, distanceToLibrary, nearestZone } from './library-zones';

@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly friends: FriendLookup,
  ) {}

  zones() {
    const floorLabels = [...new Set(ZONES.map((zone) => zone.floorLabel))];
    return {
      library: LIBRARY,
      floors: floorLabels.map((label) => ({ label, zones: ZONES.filter((zone) => zone.floorLabel === label) })),
    };
  }

  /** Simpan posisi bila di dalam radius; bila di luar, hapus posisi yang tersimpan. */
  async updateMine(user: AuthUser, dto: UpdateLocationDto) {
    const distance = distanceToLibrary(dto.latitude, dto.longitude);
    if (distance > LIBRARY.radiusMeters) {
      await this.prisma.memberLocation.deleteMany({ where: { userId: user.id } });
      return { sharing: false, insideRadius: false, distanceMeters: Math.round(distance) };
    }

    const manual = ZONES.find((zone) => zone.name === dto.zone);
    const zone = manual ?? nearestZone(dto.latitude, dto.longitude);
    // Check-in manual menampilkan pin di zona yang dipilih, bukan di titik GPS
    const data = {
      latitude: manual?.latitude ?? dto.latitude,
      longitude: manual?.longitude ?? dto.longitude,
      zone: zone.name,
      isAnonymous: dto.isAnonymous ?? false,
      visibility: dto.visibility ?? ('ALL' as const),
      updatedAt: new Date(),
    };
    await this.prisma.memberLocation.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    });
    return {
      sharing: true,
      insideRadius: true,
      distanceMeters: Math.round(distance),
      latitude: data.latitude,
      longitude: data.longitude,
      zone: data.zone,
      isAnonymous: data.isAnonymous,
      visibility: data.visibility,
    };
  }

  async removeMine(user: AuthUser) {
    await this.prisma.memberLocation.deleteMany({ where: { userId: user.id } });
    return { sharing: false };
  }

  /** Anggota lain yang aktif <= 5 menit dan berada di dalam radius. */
  async map(user: AuthUser, query: MapQueryDto) {
    const friendIds = await this.friends.friendIds(user.id);
    const rows = await this.prisma.memberLocation.findMany({
      where: {
        userId: { not: user.id },
        updatedAt: { gte: new Date(Date.now() - ACTIVE_WINDOW_MS) },
        user: { isActive: true, role: 'MEMBER' },
      },
      include: { user: { select: { name: true, avatarUrl: true } } },
      orderBy: { updatedAt: 'desc' },
    });

    return rows.flatMap((row) => {
      const isFriend = friendIds.has(row.userId);
      if (!isFriend && (query.filter === 'friends' || row.visibility === 'FRIENDS')) return [];
      if (distanceToLibrary(row.latitude, row.longitude) > LIBRARY.radiusMeters) return [];

      const hidden = !isFriend && row.isAnonymous;
      return [{
        // Identitas anggota anonim tidak boleh ikut terkirim
        userId: hidden ? null : row.userId,
        name: hidden ? 'Anonim' : row.user.name,
        avatarUrl: hidden ? null : row.user.avatarUrl,
        isFriend,
        isAnonymous: hidden,
        latitude: row.latitude,
        longitude: row.longitude,
        zone: row.zone,
        updatedAt: row.updatedAt.toISOString(),
      }];
    });
  }
}
