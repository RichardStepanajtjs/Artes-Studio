import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Commission } from '../models/commission.model';

@Injectable({ providedIn: 'root' })
export class CommissionService {
  private readonly baseUrl = '/api/commissions';

  constructor(private http: HttpClient) {}

  getCommissions(): Observable<Commission[]> {
    return this.http.get<Commission[]>(`${this.baseUrl}`);
  }

  getCommissionById(id: number): Observable<Commission> {
    return this.http.get<Commission>(`${this.baseUrl}/${id}`);
  }

  addCommission(commission: Omit<Commission, 'id'>): Observable<Commission> {
    return this.http.post<Commission>(`${this.baseUrl}`, commission);
  }

  updateCommission(id: number, commission: Partial<Omit<Commission, 'id'>>): Observable<Commission> {
    return this.http.put<Commission>(`${this.baseUrl}/${id}`, commission);
  }

  deleteCommission(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
