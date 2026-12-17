import { Module } from '@nestjs/common';
import { IngestionModule } from '../ingestion/ingestion.module.js';
import { MqttClientService } from './mqtt-client.service.js';
@Module({ imports: [IngestionModule], providers: [MqttClientService], exports: [MqttClientService] })
export class MqttModule {}
