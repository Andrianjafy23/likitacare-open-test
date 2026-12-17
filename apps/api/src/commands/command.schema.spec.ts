import { commandSchema } from './command.schema.js';

describe('commandSchema', () => {
  it('accepts valid monitor commands with physiologic threshold bounds', () => {
    expect(commandSchema.safeParse({ command: 'set-threshold', parameter: 'spo2', operator: 'lt', value: 90 }).success).toBe(true);
    expect(commandSchema.safeParse({ command: 'set-scenario', scenario: 'desaturation' }).success).toBe(true);
  });

  it('rejects unsupported fields and out-of-range thresholds', () => {
    expect(commandSchema.safeParse({ command: 'stop', spo2: true }).success).toBe(false);
    expect(commandSchema.safeParse({ command: 'set-threshold', parameter: 'spo2', operator: 'lt', value: 120 }).success).toBe(false);
    expect(commandSchema.safeParse({ command: 'set-parameters' }).success).toBe(false);
  });
});
