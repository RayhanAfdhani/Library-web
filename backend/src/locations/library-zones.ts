/** Data tetap Open Library Telkom University (Gedung Manterawu). */
export const LIBRARY = {
  name: 'Open Library Telkom University',
  address: 'Gedung Manterawu Lt. 5 · Jl. Telekomunikasi No. 1',
  latitude: -6.97144,
  longitude: 107.63201,
  radiusMeters: 50,
};

/** Posisi dianggap aktif bila diperbarui dalam rentang ini. */
export const ACTIVE_WINDOW_MS = 5 * 60 * 1000;

export interface Zone {
  name: string;
  latitude: number;
  longitude: number;
  floorLabel: string;
  ambience: string;
  capacity: number;
}

// Kapasitas masih perkiraan; sesuaikan bila ada data resmi Oplib.
export const ZONES: Zone[] = [
  { name: 'Pusat Layanan Sirkulasi', latitude: -6.97156, longitude: 107.63192, floorLabel: 'Lantai 5', ambience: 'Suasana Ramai · Area Layanan', capacity: 3 },
  { name: 'Lobi Utama · Lantai 1', latitude: -6.97168, longitude: 107.63218, floorLabel: 'Lantai 5', ambience: 'Suasana Ramah · Diskusi Ringan', capacity: 8 },
  { name: 'Zona Belajar Mandiri', latitude: -6.97144, longitude: 107.63172, floorLabel: 'Lantai 5', ambience: 'Suasana Sangat Hening · Akustik Redam', capacity: 12 },
  { name: 'Rak Sastra · Lantai 1', latitude: -6.97126, longitude: 107.63222, floorLabel: 'Lantai 5', ambience: 'Suasana Tenang · Area Koleksi', capacity: 10 },
  { name: 'Meja B-12 · Lantai 2', latitude: -6.97118, longitude: 107.63188, floorLabel: 'Lantai 5', ambience: 'Suasana Hening · Meja Baca', capacity: 4 },
  { name: 'Multimedia · Lantai 2', latitude: -6.97154, longitude: 107.63232, floorLabel: 'Lantai 5', ambience: 'Suasana Sedang · Komputer & Audio', capacity: 10 },
  { name: 'Ruang Diskusi · Lantai 2', latitude: -6.97124, longitude: 107.63174, floorLabel: 'Lantai 5', ambience: 'Diskusi Kelompok', capacity: 8 },
];

/** Jarak dua titik di permukaan bumi (meter), rumus Haversine. */
export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

export function distanceToLibrary(latitude: number, longitude: number): number {
  return distanceMeters(latitude, longitude, LIBRARY.latitude, LIBRARY.longitude);
}

export function nearestZone(latitude: number, longitude: number): Zone {
  const to = (zone: Zone) => distanceMeters(latitude, longitude, zone.latitude, zone.longitude);
  return ZONES.reduce((best, zone) => (to(zone) < to(best) ? zone : best));
}
