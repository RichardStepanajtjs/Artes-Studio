import { Routes } from '@angular/router';
import { AdminComponent } from './admin/admin';
import { PricingComponent } from './pricing/pricing';
import { PortalComponent } from './portal/portal';
import { HomeComponent } from './home/home';

export const routes: Routes = [
    {path: '', component: HomeComponent},
    {path: 'admin', component: AdminComponent},
    {path: 'pricing', component: PricingComponent},
    {path: 'portal', component: PortalComponent}
];