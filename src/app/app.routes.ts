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
import { DashboardComponent } from './features/panel/dashboard/dashboard.component';
import { acceso, authGuard, conRol, guestGuard, irAlInicio, sinPermiso } from './guards/auth.guard';
import { TicketsComponent } from './features/panel/tickets/tickets.component';
import { PersonalComponent } from './features/panel/personal/personal.component';
import { SettingsComponent } from './features/panel/settings/settings.component';
import { LicensesComponent } from './features/panel/licenses/licenses.component';
import { AccountsComponent } from './features/panel/accounts/accounts.component';
import { ReportsComponent } from './features/panel/reports/reports.component';
import { ActivityComponent } from './features/panel/activity/activity.component';
import { SaDashboardComponent } from './features/panel/sa-dashboard/sa-dashboard.component';
import { EmpresasComponent } from './features/panel/empresas/empresas.component';
import { UsuariosComponent } from './features/panel/usuarios/usuarios.component';
import { LicenciasComponent } from './features/panel/licencias/licencias.component';
import { TarifasComponent } from './features/panel/tarifas/tarifas.component';
import { SaConfiguracionComponent } from './features/panel/sa-configuracion/sa-configuracion.component';
import { Roles } from './core/constants/roles';
import { PanelLayoutComponent } from './layouts/panel-layout/panel-layout.component';
import { RolesPermisosComponent } from './features/panel/sa-roles/sa-roles.component';
import { Permisos, crud } from './core/constants/permisos';
import { CATALOGOS } from './core/constants/navegacion';
import { CatalogoComponent } from './features/panel/catalogos/catalogo.component';

const { SUPERADMIN } = Roles;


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
    // PANEL ÚNICO para todos los roles (SUPERADMIN, ADMIN, USER y los que cree el SuperAdmin).
    // Pantallas de plataforma: conRol(SUPERADMIN). El resto: acceso(alcance, permiso), donde
    // 'empresa' = cualquier rol que no sea SUPERADMIN y 'todos' = cualquier rol;
    // lo que puede abrir cada uno lo deciden los permisos de su rol.
    // Cuando una misma URL muestra algo distinto según el rol, se repite la ruta: Angular usa la primera que coincida.
    // El menú visible se configura en core/constants/navegacion.ts.
    path: 'panel',
    component: PanelLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', canActivate: [irAlInicio], children: [] },

      { path: 'dashboard', component: SaDashboardComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'dashboard', component: DashboardComponent, canMatch: acceso('empresa', Permisos.DASHBOARD_VER) },

      { path: 'tickets', component: TicketsComponent, canMatch: acceso('empresa', Permisos.TICKETS_VER) },
      { path: 'cuentas', component: AccountsComponent, canMatch: acceso('empresa', Permisos.CUENTAS_VER) },
      { path: 'personal', component: PersonalComponent, canMatch: acceso('empresa', Permisos.PERSONAL_VER) },

      { path: 'empresas', component: EmpresasComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'usuarios', component: UsuariosComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'roles', component: RolesPermisosComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'tarifas', component: TarifasComponent, canMatch: acceso('todos', Permisos.TARIFAS_VER) },
      ...CATALOGOS.map(c => ({
        path: `catalogos/${c.seccion}`, component: CatalogoComponent,
        canMatch: acceso('todos', crud(c.modulo).ver), data: { catalogo: c.seccion }
      })),

      { path: 'licencias', component: LicenciasComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'licencias', component: LicensesComponent, canMatch: acceso('empresa', Permisos.LICENCIA_VER) },

      { path: 'reportes', component: ReportsComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'reportes', component: ReportsComponent, canMatch: acceso('empresa', Permisos.REPORTES_VER) },
      { path: 'actividad', component: ActivityComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'actividad', component: ActivityComponent, canMatch: acceso('empresa', Permisos.ACTIVIDAD_VER) },

      { path: 'configuracion', component: SaConfiguracionComponent, canMatch: conRol(SUPERADMIN) },
      { path: 'configuracion', component: SettingsComponent, canMatch: acceso('empresa', Permisos.CONFIGURACION_VER) },

      // Sección inexistente o sin permiso: vuelve al inicio del usuario
      { path: '**', redirectTo: sinPermiso }
    ]
  },
  { path: '**', redirectTo: '' }
];
