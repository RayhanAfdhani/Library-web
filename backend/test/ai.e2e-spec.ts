// Tes e2e fondasi AI: butuh database uji (TEST_DATABASE_URL). Tidak memanggil Groq sungguhan.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? '';
process.env.JWT_SECRET = 'rahasia-uji-minimal-16-karakter';
process.env.LOGIN_RATE_LIMIT = '1000';
process.env.GROQ_API_KEY = ''; // pastikan kondisi "belum dikonfigurasi"

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

const describeDb = process.env.TEST_DATABASE_URL ? describe : describe.skip;
const USERS = ['ai-member', 'ai-staff'];

describeDb('AI status (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const api = () => request(app.getHttpServer());
  const tokenOf = async (u: string) => (await api().post('/api/auth/login').send({ username: u, password: 'Rahasia123' })).body.accessToken as string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { username: { in: USERS } } });
    const hash = await bcrypt.hash('Rahasia123', 10);
    await prisma.user.createMany({
      data: [
        { username: 'ai-member', email: 'ai-member@t.id', name: 'AI Member', role: 'MEMBER', passwordHash: hash, memberCode: 'LIB-AI-1' },
        { username: 'ai-staff', email: 'ai-staff@t.id', name: 'AI Staf', role: 'STAFF', passwordHash: hash, staffCode: 'STF-AI' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: { in: USERS } } });
    await app.close();
  });

  it('GET /api/ai/status: tanpa token 401, anggota 403, staf 200', async () => {
    await api().get('/api/ai/status').expect(401);
    const member = await tokenOf('ai-member');
    await api().get('/api/ai/status').set('Authorization', `Bearer ${member}`).expect(403);
    const staff = await tokenOf('ai-staff');
    const res = await api().get('/api/ai/status').set('Authorization', `Bearer ${staff}`).expect(200);
    expect(res.body).toEqual({ configured: false, model: 'openai/gpt-oss-120b' });
    expect(JSON.stringify(res.body)).not.toMatch(/gsk_/);
  });
});
