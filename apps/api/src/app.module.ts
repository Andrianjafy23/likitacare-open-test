import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { DatabaseModule } from './database/database.module.js';
import { MqttModule } from './mqtt/mqtt.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { MonitorsModule } from './monitors/monitors.module.js';
import { AlarmsModule } from './alarms/alarms.module.js';
import { CommandsModule } from './commands/commands.module.js';
import { MeasurementsModule } from './measurements/measurements.module.js';
import { validateEnvironment } from './config/app.config.js';

/**
 * No database library is wired in on purpose: choose the ORM or driver you
 * prefer (Prisma, TypeORM, Drizzle, MikroORM, pg…). Connection settings are
 * provided as environment variables (see .env.example).
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'], validate: validateEnvironment }),
    DatabaseModule, RealtimeModule, MqttModule, MonitorsModule, MeasurementsModule, AlarmsModule, CommandsModule, HealthModule,
  ],
})
export class AppModule {}
