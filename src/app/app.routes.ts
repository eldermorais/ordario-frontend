import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { roleGuard } from './core/auth/role.guard';

export const routes: Routes = [
  // Rotas Públicas
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'esqueci-senha',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then((m) => m.ForgotPasswordComponent)
  },
  {
    path: 'redefinir-senha/:token',
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password.component').then((m) => m.ResetPasswordComponent)
  },
  {
    path: 'cadastro',
    loadComponent: () =>
      import('./features/auth/onboarding/clinic-onboarding.component').then((m) => m.ClinicOnboardingComponent)
  },
  {
    path: '403',
    loadComponent: () =>
      import('./features/auth/forbidden/forbidden.component').then((m) => m.ForbiddenComponent)
  },
  {
    path: 'validar',
    loadComponent: () =>
      import('./features/documents/public-document-verify.component').then((m) => m.PublicDocumentVerifyComponent)
  },
  {
    path: 'validar/:code',
    loadComponent: () =>
      import('./features/documents/public-document-verify.component').then((m) => m.PublicDocumentVerifyComponent)
  },
  {
    path: 'documento/:token',
    loadComponent: () =>
      import('./features/documents/public-secure-document-page.component').then((m) => m.PublicSecureDocumentPageComponent)
  },

  // Rotas Autenticadas
  {
    path: 'agenda',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/agenda/agenda-page.component').then((m) => m.AgendaPageComponent)
  },
  {
    path: 'pacientes',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/patients/patients-page.component').then((m) => m.PatientsPageComponent)
  },
  {
    path: 'pacientes/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/patients/patients-page.component').then((m) => m.PatientsPageComponent)
  },
  {
    path: 'recepcao',
    canActivate: [authGuard, roleGuard(['ADMIN', 'RECEPTIONIST'])],
    loadComponent: () =>
      import('./features/reception/reception-page.component').then((m) => m.ReceptionPageComponent)
  },
  {
    path: 'atendimento',
    canActivate: [authGuard, roleGuard(['DOCTOR'])],
    loadComponent: () =>
      import('./features/clinical/encounter-list/encounter-list.component').then((m) => m.EncounterListComponent)
  },
  {
    path: 'atendimento/:id',
    canActivate: [authGuard, roleGuard(['DOCTOR'])],
    loadComponent: () =>
      import('./features/clinical/encounter-workspace/encounter-workspace.component').then((m) => m.EncounterWorkspaceComponent)
  },
  {
    path: 'atendimentos',
    redirectTo: 'atendimento',
    pathMatch: 'full'
  },
  {
    path: 'atendimentos/:id',
    redirectTo: 'atendimento/:id',
    pathMatch: 'full'
  },
  {
    path: 'prontuario/:patientId',
    canActivate: [authGuard, roleGuard(['DOCTOR', 'ADMIN'])],
    loadComponent: () =>
      import('./features/clinical/chart/patient-chart.component').then((m) => m.PatientChartComponent)
  },
  {
    path: 'documentos',
    canActivate: [authGuard, roleGuard(['DOCTOR', 'ADMIN', 'RECEPTIONIST'])],
    loadComponent: () =>
      import('./features/documents/documents-page.component').then((m) => m.DocumentsPageComponent)
  },
  {
    path: 'financeiro',
    canActivate: [authGuard, roleGuard(['ADMIN', 'FINANCE_MANAGER', 'TISS_BILLER', 'RECEPTIONIST'])],
    loadComponent: () =>
      import('./features/finance/finance-page.component').then((m) => m.FinancePageComponent)
  },
  {
    path: 'meus-repasses',
    canActivate: [authGuard, roleGuard(['DOCTOR'])],
    loadComponent: () =>
      import('./features/finance/my-payouts-page.component').then((m) => m.MyPayoutsPageComponent)
  },
  {
    path: 'relatorios',
    canActivate: [authGuard, roleGuard(['ADMIN', 'FINANCE_MANAGER'])],
    loadComponent: () =>
      import('./features/reports/reports-page.component').then((m) => m.ReportsPageComponent)
  },
  {
    path: 'usuarios',
    canActivate: [authGuard, roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/settings/settings-page.component').then((m) => m.SettingsPageComponent)
  },
  {
    path: 'dashboard',
    canActivate: [authGuard, roleGuard(['ADMIN', 'FINANCE_MANAGER'])],
    loadComponent: () =>
      import('./features/dashboard/dashboard-page.component').then((m) => m.DashboardPageComponent)
  },
  {
    path: 'painel',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'retornos',
    canActivate: [authGuard, roleGuard(['ADMIN', 'RECEPTIONIST'])],
    loadComponent: () =>
      import('./features/returns/returns-page.component').then((m) => m.ReturnsPageComponent)
  },
  {
    path: 'confirmacoes',
    canActivate: [authGuard, roleGuard(['ADMIN', 'RECEPTIONIST', 'DOCTOR'])],
    loadComponent: () =>
      import('./features/confirmations/confirmations-page.component').then((m) => m.ConfirmationsPageComponent)
  },
  {
    path: 'configuracoes',
    canActivate: [authGuard, roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/settings/settings-page.component').then((m) => m.SettingsPageComponent)
  },
  {
    path: 'plataforma/contatos-lestia',
    canActivate: [authGuard, roleGuard(['SUPER_ADMIN'])],
    data: { site: 'lestia' },
    loadComponent: () =>
      import('./features/platform/site-inbox-page.component').then((m) => m.SiteInboxPageComponent)
  },
  {
    path: 'plataforma/contatos-ordario',
    canActivate: [authGuard, roleGuard(['SUPER_ADMIN'])],
    data: { site: 'ordario' },
    loadComponent: () =>
      import('./features/platform/site-inbox-page.component').then((m) => m.SiteInboxPageComponent)
  },
  {
    path: 'plataforma',
    canActivate: [authGuard, roleGuard(['SUPER_ADMIN'])],
    loadComponent: () =>
      import('./features/platform/platform-tenants-page.component').then((m) => m.PlatformTenantsPageComponent)
  },
  {
    path: 'perfil',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/profile-page.component').then((m) => m.ProfilePageComponent)
  },

  // Redirecionamento Padrão
  {
    path: '',
    redirectTo: 'agenda',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'agenda'
  }
];
