import { BadGatewayException, BadRequestException, GatewayTimeoutException, HttpException, ServiceUnavailableException } from '@nestjs/common';
import { GroqService, isReasoningModel } from './groq.service';

const KEY = 'gsk_rahasia_untuk_tes_1234567890';

function makeService(env: Record<string, string | undefined> = { GROQ_API_KEY: KEY }) {
  return new GroqService({ get: (k: string) => env[k] } as never);
}

function groqReply(content: string | null, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => ({ choices: [{ message: { content } }] }) } as unknown as Response;
}

describe('GroqService', () => {
  let fetchMock: jest.SpyInstance;
  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch');
  });
  afterEach(() => jest.restoreAllMocks());

  describe('konfigurasi', () => {
    it('isConfigured false bila kunci kosong atau hanya spasi', () => {
      expect(makeService({}).isConfigured()).toBe(false);
      expect(makeService({ GROQ_API_KEY: '   ' }).isConfigured()).toBe(false);
      expect(makeService().isConfigured()).toBe(true);
    });
    it('model default dan model dari env', () => {
      expect(makeService().model).toBe('openai/gpt-oss-120b');
      expect(makeService({ GROQ_API_KEY: KEY, GROQ_MODEL: 'model-lain' }).model).toBe('model-lain');
    });
    it('tanpa kunci: 503 dan tidak memanggil jaringan', async () => {
      await expect(makeService({}).chat([{ role: 'user', content: 'hai' }])).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('chat', () => {
    it('mengirim permintaan yang benar dan mengembalikan teks jawaban', async () => {
      fetchMock.mockResolvedValue(groqReply('  Halo!  '));
      const out = await makeService().chat([{ role: 'user', content: 'hai' }], { temperature: 0.5, maxTokens: 200, model: 'llama-3.3-70b-versatile' });
      expect(out).toBe('Halo!');

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe(`Bearer ${KEY}`);
      expect(init.signal).toBeInstanceOf(AbortSignal);
      expect(JSON.parse(init.body)).toEqual({
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: 'hai' }],
        temperature: 0.5,
        max_tokens: 200,
      });
    });

    it('model gpt-oss (bawaan): memakai max_completion_tokens, reasoning_effort low, include_reasoning false', async () => {
      fetchMock.mockResolvedValue(groqReply('ok'));
      await makeService().chat([{ role: 'user', content: 'hai' }]);
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body).toEqual({
        model: 'openai/gpt-oss-120b',
        messages: [{ role: 'user', content: 'hai' }],
        temperature: 0.2,
        max_completion_tokens: 4096,
        reasoning_effort: 'low',
        include_reasoning: false,
      });
      expect(body).not.toHaveProperty('max_tokens');
      expect(body).not.toHaveProperty('reasoning_format'); // tidak didukung gpt-oss
    });

    it('gpt-oss: effort dan batas token bisa diubah per panggilan', async () => {
      fetchMock.mockResolvedValue(groqReply('ok'));
      await makeService().chat([{ role: 'user', content: 'hai' }], { reasoningEffort: 'high', maxTokens: 8000 });
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body).toMatchObject({ reasoning_effort: 'high', max_completion_tokens: 8000 });
    });

    it('model non-reasoning (Llama) tidak menerima parameter reasoning', async () => {
      fetchMock.mockResolvedValue(groqReply('ok'));
      await makeService({ GROQ_API_KEY: KEY, GROQ_MODEL: 'llama-3.3-70b-versatile' }).chat([{ role: 'user', content: 'hai' }], { reasoningEffort: 'high' });
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.max_tokens).toBe(1024);
      for (const k of ['max_completion_tokens', 'reasoning_effort', 'include_reasoning']) expect(body).not.toHaveProperty(k);
    });

    it('jawaban kosong karena token habis (finish_reason=length) -> 502 dengan pesan khusus', async () => {
      fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '' }, finish_reason: 'length' }] }) } as unknown as Response);
      await expect(makeService().chat([{ role: 'user', content: 'a' }])).rejects.toThrow(/terpotong/);
    });

    it('mode json menambahkan response_format', async () => {
      fetchMock.mockResolvedValue(groqReply('{}'));
      await makeService().chat([{ role: 'user', content: 'JSON' }], { json: true, model: 'm-x' });
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.response_format).toEqual({ type: 'json_object' });
      expect(body.model).toBe('m-x');
    });

    it('menolak pesan kosong dan prompt terlalu panjang (400) tanpa memanggil jaringan', async () => {
      const s = makeService();
      await expect(s.chat([])).rejects.toBeInstanceOf(BadRequestException);
      await expect(s.chat([{ role: 'user', content: '' }])).rejects.toBeInstanceOf(BadRequestException);
      await expect(s.chat([{ role: 'user', content: 'x'.repeat(20_001) }])).rejects.toBeInstanceOf(BadRequestException);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('jawaban kosong atau tanpa choices -> 502', async () => {
      const s = makeService();
      fetchMock.mockResolvedValueOnce(groqReply(null));
      await expect(s.chat([{ role: 'user', content: 'a' }])).rejects.toBeInstanceOf(BadGatewayException);
      fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({}) } as unknown as Response);
      await expect(s.chat([{ role: 'user', content: 'a' }])).rejects.toBeInstanceOf(BadGatewayException);
      fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => { throw new Error('bukan json'); } } as unknown as Response);
      await expect(s.chat([{ role: 'user', content: 'a' }])).rejects.toBeInstanceOf(BadGatewayException);
    });
  });

  describe('pemetaan error', () => {
    const ask = () => makeService().chat([{ role: 'user', content: 'a' }]);
    const statusOf = async (p: Promise<unknown>) => (await p.catch((e: HttpException) => e)) as HttpException;

    it.each([
      [429, 429],
      [401, 503],
      [403, 503],
      [400, 502],
      [404, 502],
      [500, 502],
      [503, 502],
    ])('Groq HTTP %i -> API %i', async (groq, ours) => {
      fetchMock.mockResolvedValue({ ok: false, status: groq, json: async () => ({ error: { message: `detail rahasia ${KEY}` } }) } as unknown as Response);
      const err = await statusOf(ask());
      expect(err.getStatus()).toBe(ours);
      // detail dari Groq dan kunci tidak boleh bocor ke klien
      expect(JSON.stringify(err.getResponse())).not.toContain(KEY);
      expect(JSON.stringify(err.getResponse())).not.toContain('detail rahasia');
    });

    it('waktu tunggu habis -> 504', async () => {
      fetchMock.mockRejectedValue(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
      await expect(ask()).rejects.toBeInstanceOf(GatewayTimeoutException);
    });

    it('jaringan gagal -> 502 tanpa membocorkan kunci', async () => {
      fetchMock.mockRejectedValue(new TypeError(`fetch failed ${KEY}`));
      const err = await statusOf(ask());
      expect(err.getStatus()).toBe(502);
      expect(JSON.stringify(err.getResponse())).not.toContain(KEY);
    });
  });

  describe('chatJson', () => {
    it('mengirim system+user, mode JSON, lalu mem-parse hasilnya', async () => {
      fetchMock.mockResolvedValue(groqReply('{"genre":"Fiksi","publishYear":2005}'));
      const out = await makeService().chatJson<{ genre: string; publishYear: number }>('Balas JSON.', 'Laskar Pelangi');
      expect(out).toEqual({ genre: 'Fiksi', publishYear: 2005 });
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.messages.map((m: { role: string }) => m.role)).toEqual(['system', 'user']);
      expect(body.response_format).toEqual({ type: 'json_object' });
    });
    it('jawaban bukan JSON valid -> 502', async () => {
      fetchMock.mockResolvedValue(groqReply('maaf, saya tidak tahu'));
      await expect(makeService().chatJson('JSON', 'x')).rejects.toBeInstanceOf(BadGatewayException);
    });
  });

  it('isReasoningModel mengenali keluarga gpt-oss saja', () => {
    expect(isReasoningModel('openai/gpt-oss-120b')).toBe(true);
    expect(isReasoningModel('openai/gpt-oss-20b')).toBe(true);
    expect(isReasoningModel('llama-3.3-70b-versatile')).toBe(false);
  });

  it('timeout dibaca dari GROQ_TIMEOUT_MS dan nilai tidak valid memakai default', async () => {
    const spy = jest.spyOn(AbortSignal, 'timeout');
    fetchMock.mockResolvedValue(groqReply('ok'));
    await makeService({ GROQ_API_KEY: KEY, GROQ_TIMEOUT_MS: '5000' }).chat([{ role: 'user', content: 'a' }]);
    expect(spy).toHaveBeenLastCalledWith(5000);
    await makeService({ GROQ_API_KEY: KEY, GROQ_TIMEOUT_MS: 'abc' }).chat([{ role: 'user', content: 'a' }]);
    expect(spy).toHaveBeenLastCalledWith(15000);
  });
});
