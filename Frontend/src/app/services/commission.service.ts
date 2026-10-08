import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Commission, CommissionStatus, NewCommission } from '../models/commission.model';

@Injectable({ providedIn: 'root' })
export class CommissionService {
  private http = inject(HttpClient);
  private readonly baseUrl = '/api/commissions';

  // Users get their own commissions, admins get all of them.
  getCommissions(status?: CommissionStatus): Observable<Commission[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Commission[]>(this.baseUrl, { params });
  }

  getCommission(id: string): Observable<Commission> {
    return this.http.get<Commission>(`${this.baseUrl}/${id}`);
  }

  createCommission(commission: NewCommission): Observable<Commission> {
    return this.http.post<Commission>(this.baseUrl, commission);
  }

  updateStatus(id: string, status: CommissionStatus): Observable<Commission> {
    return this.http.patch<Commission>(`${this.baseUrl}/${id}/status`, { status });
  }

  deleteCommission(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
