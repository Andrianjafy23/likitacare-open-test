import { MeasurementsRepository } from './measurements.repository.js';
import type { VitalsMessage } from '@starter/contracts';

describe('MeasurementsRepository', () => {
  it('treats a repeated QoS delivery as already stored when PostgreSQL reports a unique conflict', async () => {
    const responses = [[{ id: 'stored-row' }], []];
    const returning = vi.fn(async () => responses.shift() ?? []);
    const onConflictDoNothing = vi.fn(() => ({ returning }));
    const values = vi.fn(() => ({ onConflictDoNothing }));
    const db = { insert: vi.fn(() => ({ values })) };
    const repository = new MeasurementsRepository({ db } as never);
    const message: VitalsMessage = {
      deviceId: 'MON-001', patientId: 'PAT-0001', sequence: 7,
      timestamp: '2026-12-17T10:00:00.000Z', scenario: 'normal',
      spo2: { value: 98, unit: '%' }, temperature: { value: 36.8, unit: '°C' },
    };

    expect(await repository.insertIfNew(message)).toBe(true);
    expect(await repository.insertIfNew(message)).toBe(false);
    expect(db.insert).toHaveBeenCalledTimes(2);
    expect(returning).toHaveBeenCalledTimes(2);
  });
});
