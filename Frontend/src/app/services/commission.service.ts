import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Commission } from '../models/commission.model';

@Injectable({ providedIn: 'root' })
export class CommissionService {
  private readonly baseUrl = 'http://localhost:3000';

  constructor(private http: HttpClient) {}

  getCommissions(): Observable<Commission[]> {
    return this.http.get<Commission[]>(`${this.baseUrl}/commissions`);
  }

  getCommissionById(id: number): Observable<Commission> {
    return this.http.get<Commission>(`${this.baseUrl}/commissions/${id}`);
  }

  addCommission(commission: Omit<Commission, 'id'>): Observable<Commission> {
    return this.http.post<Commission>(`${this.baseUrl}/commissions`, commission);
  }

  updateCommission(id: number, commission: Partial<Omit<Commission, 'id'>>): Observable<Commission> {
    return this.http.put<Commission>(`${this.baseUrl}/commissions/${id}`, commission);
  }

  deleteCommission(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/commissions/${id}`);
  }
}
