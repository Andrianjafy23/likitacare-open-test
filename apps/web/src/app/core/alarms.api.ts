import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { AcknowledgeAlarmRequest, AlarmDto } from '@starter/contracts';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AlarmsApi {
  private readonly http = inject(HttpClient);
  list(): Observable<AlarmDto[]> { return this.http.get<AlarmDto[]>('/api/alarms'); }
  acknowledge(alertId: string, request: AcknowledgeAlarmRequest): Observable<unknown> {
    return this.http.post(`/api/alarms/${encodeURIComponent(alertId)}/acknowledge`, request);
  }
}
