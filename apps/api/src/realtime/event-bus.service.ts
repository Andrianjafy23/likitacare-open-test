import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import type { RealtimeEvent } from '@starter/contracts';

@Injectable()
export class EventBus {
  private readonly subject = new Subject<RealtimeEvent>();
  readonly events$ = this.subject.asObservable();
  publish(event: RealtimeEvent): void { this.subject.next(event); }
}
