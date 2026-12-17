import { z } from 'zod';
import type { AlertMessage, VitalsMessage } from '@starter/contracts';

const measurement = z.object({ value: z.number().finite(), unit: z.string() }).nullable();
export const vitalsSchema = z.object({ deviceId: z.string().min(1), patientId: z.string().min(1), sequence: z.number().int().positive(), timestamp: z.string().datetime(), scenario: z.enum(['normal', 'desaturation', 'fever', 'hypothermia', 'sensor-disconnected']), spo2: measurement, temperature: measurement });
export const alertSchema = z.object({ alertId: z.string().uuid(), deviceId: z.string().min(1), patientId: z.string().min(1), timestamp: z.string().datetime(), type: z.enum(['threshold', 'technical']), state: z.enum(['raised', 'cleared']), severity: z.enum(['critical', 'warning']), parameter: z.enum(['spo2', 'temperature']), operator: z.enum(['lt', 'gt']).optional(), threshold: z.number().finite().optional(), value: z.number().finite().nullable(), message: z.string() });

export function parseVitals(payload: Buffer): VitalsMessage { return vitalsSchema.parse(JSON.parse(payload.toString('utf8'))); }
export function parseAlert(payload: Buffer): AlertMessage { return alertSchema.parse(JSON.parse(payload.toString('utf8'))); }
