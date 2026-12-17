import { Module } from '@nestjs/common';
import { MqttModule } from '../mqtt/mqtt.module.js';
import { CommandsController } from './commands.controller.js';
import { CommandsService } from './commands.service.js';
@Module({ imports: [MqttModule], controllers: [CommandsController], providers: [CommandsService] })
export class CommandsModule {}
