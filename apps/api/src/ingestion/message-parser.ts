import { z } from 'zod';
import type { AlertMessage, VitalsMessage } from '@starter/contracts';

const deviceId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const spo2Measurement = z.object({ value: z.number().finite().min(0).max(100), unit: z.literal('%') }).strict().nullable();
const temperatureMeasurement = z.object({ value: z.number().finite().min(20).max(50), unit: z.literal('°C') }).strict().nullable();
const commonAlert = {
  alertId: z.string().uuid(), deviceId, patientId: z.string().min(1).max(64), timestamp: z.string().datetime(),
  state: z.enum(['raised', 'cleared']), parameter: z.enum(['spo2', 'temperature']), message: z.string().min(1).max(300),
};
export const vitalsSchema = z.object({ deviceId, patientId: z.string().min(1).max(64), sequence: z.number().int().positive(), timestamp: z.string().datetime(), scenario: z.enum(['normal', 'desaturation', 'fever', 'hypothermia', 'sensor-disconnected']), spo2: spo2Measurement, temperature: temperatureMeasurement }).strict();
export const alertSchema = z.discriminatedUnion('type', [
  z.object({ ...commonAlert, type: z.literal('threshold'), severity: z.literal('critical'), operator: z.enum(['lt', 'gt']), threshold: z.number().finite(), value: z.number().finite() }).strict(),
  z.object({ ...commonAlert, type: z.literal('technical'), severity: z.literal('warning'), operator: z.never().optional(), threshold: z.never().optional(), value: z.null() }).strict(),
]);

export function parseVitals(payload: Buffer): VitalsMessage { return vitalsSchema.parse(JSON.parse(payload.toString('utf8'))); }
export function parseAlert(payload: Buffer): AlertMessage { return alertSchema.parse(JSON.parse(payload.toString('utf8'))); }
