import { Inject, Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import mqtt, { type MqttClient } from 'mqtt';
import { topics } from '@starter/contracts';
import { IngestionService } from '../ingestion/ingestion.service.js';

@Injectable()
export class MqttClientService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(MqttClientService.name);
  private client?: MqttClient;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  constructor(private readonly config: ConfigService, private readonly ingestion: IngestionService) {}
  get connected(): boolean { return this.client?.connected ?? false; }
  onModuleInit(): void {
    this.client = mqtt.connect(this.config.get('MQTT_URL', 'mqtt://localhost:1883'), { clientId: 'vitals-api', clean: false, reconnectPeriod: 1000, connectTimeout: 10_000, resubscribe: true });
    this.client.on('connect', () => { this.logger.log('Connected to monitor MQTT broker'); this.client?.subscribe([topics.allVitals, topics.allAlerts], { qos: 1 }, (error) => { if (error) this.logger.error(`MQTT subscription failed: ${error.message}`); }); });
    this.client.on('reconnect', () => this.logger.warn('Reconnecting to MQTT broker'));
    this.client.on('error', (error) => this.logger.error(`MQTT client error: ${error.message}`));
    const pending = new WeakMap<object, Promise<void>>();
    let ingestionQueue = Promise.resolve();
    this.client.on('message', (topic, payload, packet) => {
      const handle = () => topic.endsWith('/vitals') ? this.ingestion.onVitals(payload) : topic.endsWith('/alerts') ? this.ingestion.onAlert(payload) : Promise.resolve();
      const queued = ingestionQueue.then(handle);
      ingestionQueue = queued.catch(() => undefined);
      pending.set(packet, queued);
    });
    // MQTT.js sends PUBACK only after handleMessage calls back. Delay it until
    // PostgreSQL has committed so QoS 1 can redeliver on a database failure.
    const acknowledge = this.client.handleMessage.bind(this.client);
    this.client.handleMessage = (packet, callback) => {
      const write = pending.get(packet);
      if (!write) return acknowledge(packet, callback);
      void write.then(() => callback(), (error: unknown) => {
        this.logger.error(`Message persistence failed; MQTT will retry: ${String(error)}`);
        callback(error instanceof Error ? error : new Error(String(error)));
        // MQTT 3.1.1 has no negative PUBACK. Reconnect without acknowledging
        // the delivery so the broker can redeliver it through the persistent session.
        if (!this.reconnectTimer) this.reconnectTimer = setTimeout(() => { this.reconnectTimer = undefined; this.client?.reconnect(); }, 1000);
      });
    };
  }
  async onApplicationShutdown(): Promise<void> {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.client) await new Promise<void>((resolve, reject) => this.client!.end(false, {}, (error) => error ? reject(error) : resolve()));
  }
  publish(topic: string, payload: object): Promise<void> {
    const client = this.client;
    if (!client?.connected) return Promise.reject(new Error('MQTT broker is not connected.'));
    return new Promise((resolve, reject) => client.publish(topic, JSON.stringify(payload), { qos: 1 }, (error) => error ? reject(error) : resolve()));
  }
}
