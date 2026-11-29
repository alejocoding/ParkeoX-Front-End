import { Routes } from '@angular/router';
import { LoginComponent } from './features/dashboard/Login/login.component';
import { HomeComponent } from './features/home/home.component';
import { RegisterComponent } from './features/dashboard/register/register.component';
import { ForgotPasswordComponent } from './features/dashboard/recover-password/forgot-password/forgot-password.component';
import { VerifyCodeComponent } from './features/dashboard/recover-password/verify-code/verify-code.component';
import { ResetPasswordComponent } from './features/dashboard/recover-password/reset-password/reset-password.component';
import { ServicesComponent } from './features/dashboard/services/services.component';
import { ContactComponent } from './features/dashboard/contacto/contacto.component';
import { AuthLayoutComponent } from './layouts/auth-layout/auth-layout.component';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { AdminLayoutComponent } from './layouts/admin-layout/admin-layout.component';
import { DashboardComponent } from './features/admin/dashboard/dashboard.component';
import { authGuard, guestGuard } from './guards/auth.guard';
import { TicketsComponent } from './features/admin/tickets/tickets.component';
import { PersonalComponent } from './features/admin/personal/personal.component';
import { SettingsComponent } from './features/admin/settings/settings.component';
import { LicensesComponent } from './features/admin/licenses/licenses.component';
import { AccountsComponent } from './features/admin/accounts/accounts.component';
import { ReportsComponent } from './features/admin/reports/reports.component';
import { ActivityComponent } from './features/admin/activity/activity.component';
import { SuperAdminLayoutComponent } from './layouts/superadmin-layout/superadmin-layout.component';
import { SaDashboardComponent } from './features/superadmin/dashboard/sa-dashboard.component';
import { EmpresasComponent } from './features/superadmin/empresas/empresas.component';
import { UsuariosComponent } from './features/superadmin/usuarios/usuarios.component';
import { LicenciasComponent } from './features/superadmin/licencias/licencias.component';
import { TarifasComponent } from './features/superadmin/tarifas/tarifas.component';
import { SaConfiguracionComponent } from './features/superadmin/configuracion/sa-configuracion.component';
import { Roles } from './core/constants/roles';


export const routes: Routes = [



  {
    // RUTAS PUBLICAS
    path: '', component: PublicLayoutComponent ,
    children: [

        { path: '', component: HomeComponent },
        { path: 'services', component: ServicesComponent },
        { path: 'contact', component: ContactComponent },

    ]
  },
  {
    // RUTAS PRIVADAS
    path: '',
    component: AuthLayoutComponent,
    children: [

      {
        path: 'login',
        component: LoginComponent,
        canActivate: [guestGuard]
      },

      {
        path: 'register',
        component: RegisterComponent
      },

      {
        path: 'forgot-password',
        component: ForgotPasswordComponent
      },

      {
        path: 'verify-code',
        component: VerifyCodeComponent
      },

      {
        path: 'reset-password',
        component: ResetPasswordComponent
      }
    ]
  },
  {
    // INTERFAZ DEL ADMINISTRADOR (cliente): opera su propio parqueadero
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    data: { roles: [Roles.ADMIN] },
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'tickets', component: TicketsComponent },
      { path: 'personal', component: PersonalComponent },
      { path: 'settings', component: SettingsComponent },
      { path: 'licenses', component: LicensesComponent },
      { path: 'accounts', component: AccountsComponent },
      { path: 'reports', component: ReportsComponent },
      { path: 'activity', component: ActivityComponent }
    ]
  },
  {
    // INTERFAZ DEL SUPERADMIN: gestión global de la plataforma
    path: 'superadmin',
    component: SuperAdminLayoutComponent,
    canActivate: [authGuard],
    data: { roles: [Roles.SUPERADMIN] },
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: SaDashboardComponent },
      { path: 'empresas', component: EmpresasComponent },
      { path: 'usuarios', component: UsuariosComponent },
      { path: 'licencias', component: LicenciasComponent },
      { path: 'tarifas', component: TarifasComponent },
      { path: 'reportes', component: ReportsComponent },
      { path: 'actividad', component: ActivityComponent },
      { path: 'configuracion', component: SaConfiguracionComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
