import { Injectable } from '@nestjs/common';

/**
 * Titik sambung ke data pertemanan.
 * Tabel `friendships` (bagian Member 4) belum ada, jadi hasilnya masih kosong:
 * filter "friends" tidak menampilkan siapa pun dan anggota anonim tetap anonim.
 * Setelah tabelnya ada, cukup isi fungsi ini dengan id teman yang sudah diterima.
 */
@Injectable()
export class FriendLookup {
  async friendIds(_userId: number): Promise<Set<number>> {
    return new Set<number>();
  }
}
