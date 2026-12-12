import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { AdminComponent } from './admin/admin';
import { App } from './app';
import { HomeComponent } from './home/home';
import { LoginComponent } from './login/login';
import {
  COMMISSION_STATUSES,
  COMMISSION_STATUS_LABELS,
  METALS,
  METAL_LABELS,
  PIECE_TYPES,
  PIECE_TYPE_LABELS
} from './models/commission.model';
import { NavComponent } from './nav/nav';
import { PortalComponent } from './portal/portal';
import { PricingComponent } from './pricing/pricing';

type Dictionary = Record<string, string>;

// The site is bilingual: every visible text needs both an English and a Dutch version.
describe('translations', () => {
  const components: [string, Type<unknown>][] = [
    ['App', App],
    ['Nav', NavComponent],
    ['Home', HomeComponent],
    ['Login', LoginComponent],
    ['Portal', PortalComponent],
    ['Admin', AdminComponent],
    ['Pricing', PricingComponent]
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
  });

  for (const [name, component] of components) {
    it(`${name} has the same keys in en and nl, none empty`, () => {
      // Constructor only: no rendering, no HTTP calls from ngOnInit.
      const instance = TestBed.createComponent(component).componentInstance as {
        PT: { en: Dictionary; nl: Dictionary };
      };
      const { en, nl } = instance.PT;
      expect(Object.keys(nl).sort()).withContext('keys').toEqual(Object.keys(en).sort());
      for (const [key, value] of [...Object.entries(en), ...Object.entries(nl)]) {
        expect(value.trim()).withContext(key).not.toBe('');
      }
    });
  }

  it('labels every status, piece type and metal in both languages', () => {
    for (const lang of ['en', 'nl'] as const) {
      for (const status of COMMISSION_STATUSES) {
        expect(COMMISSION_STATUS_LABELS[lang][status]).withContext(status).toBeTruthy();
      }
      for (const piece of PIECE_TYPES) {
        expect(PIECE_TYPE_LABELS[lang][piece]).withContext(piece).toBeTruthy();
      }
      for (const metal of METALS) {
        expect(METAL_LABELS[lang][metal]).withContext(metal).toBeTruthy();
      }
    }
  });
});
