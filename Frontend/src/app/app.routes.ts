import { Routes } from '@angular/router';
import { AdminComponent } from './admin/admin';
import { PricingComponent } from './pricing/pricing';
import { PortalComponent } from './portal/portal';
import { HomeComponent } from './home/home';
import { LoginComponent } from './login/login';

import { adminGuard } from './guards/admin-guard'; 
import { loginGuard } from './guards/login-guard'; 
import { alreadyLoggedInGuard } from './guards/already-logged-in-guard'; 

export const routes: Routes = [
    { path: '', component: HomeComponent },
    { path: 'home', redirectTo: '', pathMatch: 'full' }, 
    { path: 'admin', component: AdminComponent, canActivate: [adminGuard] },
    { path: 'pricing', component: PricingComponent },
    { path: 'portal', component: PortalComponent, canActivate: [loginGuard] },
    { path: 'auth/login', component: LoginComponent, canActivate: [alreadyLoggedInGuard] }
];  