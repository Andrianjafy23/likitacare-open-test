import { z } from 'zod';
export const commandSchema = z.discriminatedUnion('command', [
  z.object({ command: z.literal('start') }), z.object({ command: z.literal('stop') }),
  z.object({ command: z.literal('set-parameters'), spo2: z.boolean().optional(), temperature: z.boolean().optional() }).refine((v) => v.spo2 !== undefined || v.temperature !== undefined),
  z.object({ command: z.literal('set-threshold'), parameter: z.enum(['spo2', 'temperature']), operator: z.enum(['lt', 'gt']), value: z.number().finite() }),
  z.object({ command: z.literal('remove-threshold'), parameter: z.enum(['spo2', 'temperature']), operator: z.enum(['lt', 'gt']) }),
  z.object({ command: z.literal('set-scenario'), scenario: z.enum(['normal', 'desaturation', 'fever', 'hypothermia', 'sensor-disconnected']) }),
]);
