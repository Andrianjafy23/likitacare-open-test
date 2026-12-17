import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { MonitorSummary } from '@starter/contracts';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MonitorsApi {
  private readonly http = inject(HttpClient);
  list(): Observable<MonitorSummary[]> { return this.http.get<MonitorSummary[]>('/api/monitors'); }
}
