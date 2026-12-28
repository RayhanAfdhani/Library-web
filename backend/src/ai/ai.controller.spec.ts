import { AiController } from './ai.controller';

describe('AiController', () => {
  it('status melaporkan konfigurasi tanpa membuka kunci', () => {
    const ctrl = new AiController({ isConfigured: () => true, model: 'm' } as never);
    expect(ctrl.status()).toEqual({ configured: true, model: 'm' });
    const off = new AiController({ isConfigured: () => false, model: 'm' } as never);
    expect(off.status()).toEqual({ configured: false, model: 'm' });
  });
});
