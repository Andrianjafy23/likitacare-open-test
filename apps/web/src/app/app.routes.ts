import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
  { path: 'patients', redirectTo: 'patients/MON-001', pathMatch: 'full' },
  { path: 'patients/:deviceId', loadComponent: () => import('./pages/patient-detail/patient-detail.page').then((m) => m.PatientDetailPage) },
  { path: 'alarms', loadComponent: () => import('./pages/alarms/alarms.page').then((m) => m.AlarmsPage) },
  { path: '**', redirectTo: '' },
];
