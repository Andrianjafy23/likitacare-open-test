import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Command } from '@starter/contracts';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CommandsApi {
  private readonly http = inject(HttpClient);
  send(deviceId: string, command: Command): Observable<{ accepted: boolean }> {
    return this.http.post<{ accepted: boolean }>(`/api/monitors/${encodeURIComponent(deviceId)}/commands`, command);
  }
}
