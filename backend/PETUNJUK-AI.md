# Backend Athenaeum: Fondasi AI (Groq) - GroqService

Tidak ada paket npm baru (memakai `fetch` bawaan Node 18+).
Dibuat dari kode terbaru di branch `main` (merge PR #28).

## A. File BARU (dari zip, salin ke folder `backend/` dengan struktur yang sama)
- `src/ai/ai.types.ts`
- `src/ai/groq.service.ts`        <- inti: GroqService
- `src/ai/ai.module.ts`
- `src/ai/ai.controller.ts`       <- hanya GET /api/ai/status (tidak memanggil Groq)
- `src/ai/groq.service.spec.ts`   <- tes unit (fetch palsu, tanpa kunci)
- `src/ai/ai.controller.spec.ts`
- `test/ai.e2e-spec.ts`

## B. Ubah 3 file LAMA (tambah baris saja)

### 1) `src/app.module.ts`
Tambahkan import (bersama import lain di atas):
```ts
import { AiModule } from './ai/ai.module';
```
Lalu di array `imports: [...]`, tambahkan `AiModule,` (misalnya tepat setelah `AuthModule,`):
```ts
    AuthModule,
    AiModule,
    BooksModule,
```

### 2) `src/config/env.validation.ts`
Tepat SEBELUM baris `if (errors.length) throw ...` tambahkan:
```ts
  const groqTimeout = config.GROQ_TIMEOUT_MS;
  if (groqTimeout !== undefined && groqTimeout !== '' && !(Number(groqTimeout) > 0)) errors.push('GROQ_TIMEOUT_MS harus berupa angka lebih dari 0.');
```

### 3) `.env.example` dan `.env` Anda
Tambahkan di akhir `.env.example` (contoh, TANPA kunci asli):
```
# --- AI (Groq) ---
GROQ_API_KEY=""
GROQ_MODEL="openai/gpt-oss-120b"
GROQ_TIMEOUT_MS=15000
```
Di `.env` Anda sendiri, isi `GROQ_API_KEY` dengan kunci dari https://console.groq.com/keys
(`.env` tidak boleh di-commit; kunci jangan dikirim lewat chat/grup).

## C. Jalankan & cek
1. `npm run typecheck`  -> tanpa error
2. `npm test`           -> semua lulus
3. `npm run start:dev`, buka http://localhost:3000/docs, login (staf/admin), Authorize,
   panggil `GET /api/ai/status` -> `{ "configured": true/false, "model": "..." }`
   - `configured: false` = kunci belum terbaca dari .env (aplikasi tetap jalan normal).

## D. Cara memakai di modul lain (untuk Auto-Isi Buku berikutnya)
```ts
// books.module.ts
imports: [AiModule],
// books.service.ts
constructor(private readonly prisma: PrismaService, private readonly groq: GroqService) {}
const hasil = await this.groq.chatJson<{ genre: string; synopsis: string }>(
  'Kamu asisten pustakawan. Balas HANYA dengan JSON: {"genre": string, "synopsis": string}.',
  `Judul: ${dto.title}\nPenulis: ${dto.author}`,
);
```
`chat()` untuk teks biasa, `chatJson()` untuk jawaban JSON. Jangan percaya mentah-mentah:
hasil AI tetap harus divalidasi (DTO) dan ditampilkan sebagai SARAN untuk ditinjau staf.

## E. Perilaku error (sengaja ringkas, detail Groq/kunci tidak diteruskan ke klien)
| Kondisi | Status API |
|---|---|
| GROQ_API_KEY kosong | 503 |
| Prompt kosong / > 20.000 karakter | 400 |
| Groq 429 (kuota/sibuk) | 429 |
| Groq 401/403 (kunci salah) | 503 |
| Groq 400/404 (model salah) / 5xx / jawaban kosong / bukan JSON | 502 |
| Waktu tunggu habis (GROQ_TIMEOUT_MS) | 504 |

## F. Model: openai/gpt-oss-120b (bawaan versi ini)
GroqService otomatis mengenali model `gpt-oss` (model reasoning) dan mengirim parameter yang sesuai
dokumentasi Groq: `max_completion_tokens` (bawaan 4096, karena token "berpikir" ikut memakan jatah),
`reasoning_effort: "low"` (cepat & hemat; bisa `chat(..., { reasoningEffort: 'medium' })`), dan
`include_reasoning: false`. Model lain (mis. Llama) tetap memakai `max_tokens` biasa.
Bila jawaban terpotong karena token habis, API membalas 502 "Jawaban AI terpotong" -> naikkan `maxTokens`.
Di `.env`: `GROQ_MODEL="openai/gpt-oss-120b"` (juga nilai bawaan bila GROQ_MODEL kosong).

## G. Catatan
- Nama model bisa berubah di sisi Groq. Jika error 502 "periksa GROQ_MODEL", cek model aktif di
  console.groq.com dan ubah `GROQ_MODEL` di .env.
- Belum diuji dengan Groq sungguhan (pengembang tidak punya kunci): uji pertama sebaiknya lewat
  fitur yang memakai chatJson() dan perhatikan log server bila ada kegagalan.
- Temuan di repo: `package-lock.json` tidak sinkron dengan `package.json` (`npm ci` gagal:
  "Missing: chokidar@4.0.3 from lock file"). Perbaiki sebelum deploy: jalankan `npm install`
  di folder backend lalu commit `package-lock.json` yang baru.
- `tsconfig.json`: hapus baris `"baseUrl": "./",` (tidak dipakai, deprecated di TypeScript 7).
  Jangan hapus `esModuleInterop` / `allowSyntheticDefaultImports` (dibutuhkan tes e2e).
