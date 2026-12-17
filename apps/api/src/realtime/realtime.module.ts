import { Module } from '@nestjs/common';
import { EventBus } from './event-bus.service.js';
import { RealtimeController } from './realtime.controller.js';
@Module({ controllers: [RealtimeController], providers: [EventBus], exports: [EventBus] })
export class RealtimeModule {}
