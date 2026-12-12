import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { AdminComponent } from './admin';

describe('AdminComponent', () => {
  let fixture: ComponentFixture<AdminComponent>;
  let backend: HttpTestingController;

  const text = (): string => fixture.nativeElement.textContent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
  });

  it('should create and load all commissions', () => {
    expect(fixture.componentInstance).toBeTruthy();
    const req = backend.expectOne(r => r.url === '/api/commissions');
    expect(req.request.params.has('status')).toBeFalse();
    req.flush([]);
  });

  it('shows the commissions it receives', () => {
    backend.expectOne(r => r.url === '/api/commissions').flush([
      {
        _id: 'c1',
        orderNumber: 'AS-2026-0001',
        name: 'Jane Goldsmith',
        email: 'jane@example.com',
        phone: '1',
        description: 'Ring',
        status: 'received',
        referenceFiles: [],
        createdAt: '2026-12-01T10:00:00Z'
      }
    ]);
    fixture.detectChanges();
    expect(text()).toContain('Jane Goldsmith');
    expect(text()).toContain('AS-2026-0001');
  });

  it('shows an error when the server fails', () => {
    backend
      .expectOne(r => r.url === '/api/commissions')
      .flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.componentInstance.error()).toBeTrue();
    expect(text()).toContain('Something went wrong');
  });
});
