import { Controller, Sse } from '@nestjs/common';
import { map } from 'rxjs';
import { EventBus } from './event-bus.service.js';

@Controller()
export class RealtimeController {
  constructor(private readonly events: EventBus) {}
  @Sse('stream') stream() { return this.events.events$.pipe(map((data) => ({ type: data.type, data }))); }
}
