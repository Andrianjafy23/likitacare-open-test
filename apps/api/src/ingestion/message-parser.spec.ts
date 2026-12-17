import { parseVitals } from './message-parser.js';

describe('parseVitals', () => {
  it('rejects a payload with a non-positive sequence', () => {
    const payload = Buffer.from(JSON.stringify({
      deviceId: 'MON-001', patientId: 'PAT-0001', sequence: 0,
      timestamp: '2026-12-17T10:00:00.000Z', scenario: 'normal', spo2: null, temperature: null,
    }));
    expect(() => parseVitals(payload)).toThrow();
  });

  it('rejects values with a unit that does not match the parameter', () => {
    const payload = Buffer.from(JSON.stringify({
      deviceId: 'MON-001', patientId: 'PAT-0001', sequence: 1,
      timestamp: '2026-12-17T10:00:00.000Z', scenario: 'normal',
      spo2: { value: 98, unit: '°C' }, temperature: null,
    }));
    expect(() => parseVitals(payload)).toThrow();
  });
});
