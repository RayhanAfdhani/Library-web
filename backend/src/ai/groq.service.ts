import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GroqChatOptions, GroqMessage } from './ai.types';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';
const DEFAULT_TIMEOUT_MS = 15_000;
/** Batas total karakter prompt, supaya satu permintaan tidak menghabiskan kuota/biaya. */
const MAX_PROMPT_CHARS = 20_000;
const DEFAULT_MAX_TOKENS = 1024;
/** Model reasoning memakai sebagian jatah token untuk berpikir, jadi jatahnya dibuat lebih besar. */
const DEFAULT_MAX_TOKENS_REASONING = 4096;

/** Model GPT-OSS di Groq adalah model reasoning (mendukung reasoning_effort, include_reasoning). */
export function isReasoningModel(model: string): boolean {
  return /gpt-oss/i.test(model);
}

/**
 * Pembungkus tipis untuk Groq Chat Completions (API kompatibel OpenAI).
 * Tanpa SDK: cukup `fetch` bawaan Node 18+. Kunci API hanya dibaca dari .env dan
 * tidak pernah ditulis ke log maupun ke pesan error.
 */
@Injectable()
export class GroqService {
  private readonly logger = new Logger(GroqService.name);

  constructor(private readonly config: ConfigService) {}

  /** Fitur AI aktif hanya bila GROQ_API_KEY diisi. Aplikasi tetap berjalan normal tanpa kunci. */
  isConfigured(): boolean {
    return Boolean(this.apiKey());
  }

  get model(): string {
    return this.config.get<string>('GROQ_MODEL') || DEFAULT_MODEL;
  }

  /** Kirim percakapan ke Groq dan kembalikan teks jawabannya. */
  async chat(messages: GroqMessage[], options: GroqChatOptions = {}): Promise<string> {
    const apiKey = this.apiKey();
    if (!apiKey) throw new ServiceUnavailableException('Fitur AI belum dikonfigurasi (GROQ_API_KEY kosong).');

    const totalChars = messages.reduce((n, m) => n + m.content.length, 0);
    if (messages.length === 0 || totalChars === 0) throw new BadRequestException('Pesan untuk AI tidak boleh kosong.');
    if (totalChars > MAX_PROMPT_CHARS) throw new BadRequestException('Teks untuk AI terlalu panjang.');

    const model = options.model ?? this.model;
    const reasoning = isReasoningModel(model);
    const body = {
      model,
      messages,
      temperature: options.temperature ?? 0.2,
      ...(reasoning
        ? {
            // Parameter khusus model reasoning (sesuai dokumentasi Groq):
            max_completion_tokens: options.maxTokens ?? DEFAULT_MAX_TOKENS_REASONING,
            reasoning_effort: options.reasoningEffort ?? 'low',
            include_reasoning: false, // proses berpikir tidak dibutuhkan, hemat bandwidth
          }
        : { max_tokens: options.maxTokens ?? DEFAULT_MAX_TOKENS }),
      ...(options.json ? { response_format: { type: 'json_object' } } : {}),
    };

    let res: Response;
    try {
      res = await fetch(GROQ_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs()),
      });
    } catch (err) {
      const name = (err as { name?: string }).name;
      if (name === 'TimeoutError' || name === 'AbortError') {
        this.logger.warn('Groq: waktu tunggu habis');
        throw new GatewayTimeoutException('Layanan AI terlalu lama merespons. Coba lagi.');
      }
      this.logger.warn(`Groq: gagal terhubung (${name ?? 'error'})`);
      throw new BadGatewayException('Tidak dapat terhubung ke layanan AI.');
    }

    if (!res.ok) throw this.toHttpError(res.status);

    let data: { choices?: { message?: { content?: string | null }; finish_reason?: string }[] };
    try {
      data = (await res.json()) as typeof data;
    } catch {
      throw new BadGatewayException('Respons layanan AI tidak dapat dibaca.');
    }
    const choice = data.choices?.[0];
    const content = choice?.message?.content?.trim();
    if (!content) {
      // Pada model reasoning, jatah token yang habis untuk "berpikir" menghasilkan jawaban kosong.
      if (choice?.finish_reason === 'length') {
        this.logger.warn('Groq: jawaban terpotong (finish_reason=length); naikkan maxTokens');
        throw new BadGatewayException('Jawaban AI terpotong sebelum selesai. Coba lagi.');
      }
      throw new BadGatewayException('Layanan AI mengembalikan jawaban kosong.');
    }
    return content;
  }

  /** Seperti chat(), tetapi meminta dan mem-parse jawaban JSON. Cocok untuk "auto-isi" formulir. */
  async chatJson<T = Record<string, unknown>>(system: string, user: string, options: Omit<GroqChatOptions, 'json'> = {}): Promise<T> {
    const text = await this.chat(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      { ...options, json: true },
    );
    try {
      return JSON.parse(text) as T;
    } catch {
      this.logger.warn('Groq: jawaban bukan JSON yang valid');
      throw new BadGatewayException('Jawaban AI bukan JSON yang valid. Coba lagi.');
    }
  }

  /** Pesan untuk klien sengaja umum; detail dari Groq tidak diteruskan. */
  private toHttpError(status: number): HttpException {
    this.logger.warn(`Groq membalas HTTP ${status}`);
    if (status === 429) return new HttpException('Layanan AI sedang sibuk. Coba lagi sebentar lagi.', HttpStatus.TOO_MANY_REQUESTS);
    // 401/403 = kunci salah atau tidak berhak: urusan konfigurasi server, bukan salah pengguna.
    if (status === 401 || status === 403) return new ServiceUnavailableException('Layanan AI menolak kunci API server. Hubungi admin.');
    if (status === 400 || status === 404) return new BadGatewayException('Permintaan ke layanan AI ditolak (periksa GROQ_MODEL).');
    return new BadGatewayException('Layanan AI sedang bermasalah.');
  }

  private apiKey(): string {
    return (this.config.get<string>('GROQ_API_KEY') ?? '').trim();
  }

  private timeoutMs(): number {
    const n = Number(this.config.get<string>('GROQ_TIMEOUT_MS'));
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_TIMEOUT_MS;
  }
}
