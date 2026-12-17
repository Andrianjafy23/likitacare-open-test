import { z } from 'zod';
export const commandSchema = z.discriminatedUnion('command', [
  z.object({ command: z.literal('start') }).strict(), z.object({ command: z.literal('stop') }).strict(),
  z.object({ command: z.literal('set-parameters'), spo2: z.boolean().optional(), temperature: z.boolean().optional() }).strict().refine((v) => v.spo2 !== undefined || v.temperature !== undefined),
  z.object({ command: z.literal('set-threshold'), parameter: z.enum(['spo2', 'temperature']), operator: z.enum(['lt', 'gt']), value: z.number().finite() }).strict().superRefine((command, context) => {
    const min = command.parameter === 'spo2' ? 0 : 20;
    const max = command.parameter === 'spo2' ? 100 : 50;
    if (command.value < min || command.value > max) context.addIssue({ code: 'custom', message: `Threshold must be between ${min} and ${max}.`, path: ['value'] });
  }),
  z.object({ command: z.literal('remove-threshold'), parameter: z.enum(['spo2', 'temperature']), operator: z.enum(['lt', 'gt']) }).strict(),
  z.object({ command: z.literal('set-scenario'), scenario: z.enum(['normal', 'desaturation', 'fever', 'hypothermia', 'sensor-disconnected']) }).strict(),
]);
