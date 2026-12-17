import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { StoredMeasurement } from '@starter/contracts';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';

export interface MeasurementPage {
  items: StoredMeasurement[];
  nextCursor: string | null;
}

@Injectable({ providedIn: 'root' })
export class MeasurementsApi {
  private readonly http = inject(HttpClient);
  history(deviceId: string, from: Date, to: Date, limit = 2000): Observable<MeasurementPage> {
    return this.page(deviceId, from, to, limit).pipe(
      expand((page) => page.nextCursor ? this.page(deviceId, from, to, limit, page.nextCursor) : EMPTY),
      reduce((items, page) => [...items, ...page.items], [] as StoredMeasurement[]),
      map((items) => ({ items: items.sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt)), nextCursor: null })),
    );
  }

  private page(deviceId: string, from: Date, to: Date, limit: number, before?: string): Observable<MeasurementPage> {
    let params = new HttpParams().set('from', from.toISOString()).set('to', to.toISOString()).set('limit', limit);
    if (before) params = params.set('before', before);
    return this.http.get<MeasurementPage>(`/api/monitors/${encodeURIComponent(deviceId)}/measurements`, { params });
  }
}
