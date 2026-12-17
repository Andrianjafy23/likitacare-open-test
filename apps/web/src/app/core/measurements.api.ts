import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { StoredMeasurement } from '@starter/contracts';
import { Observable } from 'rxjs';

export interface MeasurementPage {
  items: StoredMeasurement[];
  nextCursor: string | null;
}

@Injectable({ providedIn: 'root' })
export class MeasurementsApi {
  private readonly http = inject(HttpClient);
  history(deviceId: string, from: Date, to: Date, limit = 2000): Observable<MeasurementPage> {
    const params = new HttpParams().set('from', from.toISOString()).set('to', to.toISOString()).set('limit', limit);
    return this.http.get<MeasurementPage>(`/api/monitors/${encodeURIComponent(deviceId)}/measurements`, { params });
  }
}
