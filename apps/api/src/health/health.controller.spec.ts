import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('reports dependency status and degrades when MQTT is disconnected', async () => {
    const database = { db: { execute: vi.fn().mockResolvedValue(undefined) } };
    const mqtt = { connected: false };
    const controller = new HealthController(database as never, mqtt as never);
    await expect(controller.check()).resolves.toMatchObject({
      status: 'degraded',
      dependencies: { database: 'ok', mqtt: 'unavailable' },
    });
  });
});
