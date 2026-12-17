import { Module } from '@nestjs/common';
import { IngestionService } from './ingestion.service.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { MeasurementsModule } from '../measurements/measurements.module.js';
@Module({ imports: [RealtimeModule, MeasurementsModule], providers: [IngestionService], exports: [IngestionService] })
export class IngestionModule {}
