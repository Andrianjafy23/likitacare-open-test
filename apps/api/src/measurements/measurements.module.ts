import { Module } from '@nestjs/common';
import { MeasurementsController } from './measurements.controller.js';
import { MeasurementsRepository } from './measurements.repository.js';
@Module({ controllers: [MeasurementsController], providers: [MeasurementsRepository], exports: [MeasurementsRepository] })
export class MeasurementsModule {}
