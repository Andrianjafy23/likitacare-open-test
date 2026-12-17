import { z } from 'zod';
const environmentSchema = z.object({
  API_PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url().default('postgresql://starter:starter@localhost:5432/starter'),
  MQTT_URL: z.string().url().default('mqtt://localhost:1883'),
});
export function validateEnvironment(values: Record<string, unknown>) {
  const result = environmentSchema.safeParse(values);
  if (!result.success) throw new Error(`Invalid environment configuration: ${z.prettifyError(result.error)}`);
  return { ...values, ...result.data };
}
