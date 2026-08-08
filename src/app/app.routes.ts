import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/welcome/welcome.component').then((m) => m.WelcomeComponent),
  },
  {
    path: 'intake',
    loadComponent: () => import('./pages/intake/intake.component').then((m) => m.IntakeComponent),
  },
  {
    path: 'options',
    loadComponent: () => import('./pages/options/options.component').then((m) => m.OptionsComponent),
  },
  {
    path: 'plan/:id',
    loadComponent: () => import('./pages/plan/plan.component').then((m) => m.PlanComponent),
  },
  { path: '**', redirectTo: '' },
];
