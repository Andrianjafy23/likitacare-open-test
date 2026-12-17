import { Controller, Get, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { MqttClientService } from '../mqtt/mqtt-client.service.js';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  uptimeSeconds: number;
  timestamp: string;
  dependencies: { database: 'ok' | 'unavailable'; mqtt: 'ok' | 'unavailable' };
}

@Controller('health')
export class HealthController {
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }, private readonly mqtt: MqttClientService) {}

  @Get()
  async check(): Promise<HealthStatus> {
    let database: HealthStatus['dependencies']['database'] = 'ok';
    try { await this.connection.db.execute(sql`select 1`); } catch { database = 'unavailable'; }
    const mqtt = this.mqtt.connected ? 'ok' : 'unavailable';
    return {
      status: database === 'ok' && mqtt === 'ok' ? 'ok' : 'degraded',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: { database, mqtt },
    };
  }
}
