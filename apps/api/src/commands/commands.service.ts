import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Command } from '@starter/contracts';
import { topics } from '@starter/contracts';
import { MqttClientService } from '../mqtt/mqtt-client.service.js';
@Injectable()
export class CommandsService {
  constructor(private readonly mqtt: MqttClientService) {}
  send(deviceId: string, command: Command): Promise<void> {
    return this.mqtt.publish(topics.commands(deviceId), command).catch(() => {
      throw new ServiceUnavailableException('The monitor broker is not available.');
    });
  }
}
