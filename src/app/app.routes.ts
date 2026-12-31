import { Routes } from '@angular/router';
import { conSesion, soloAdmin } from './core/api';

export const routes: Routes = [
  { path: 'ingresar', title: 'Ingresar | Motor GAT', loadComponent: () => import('./paginas/ingresar').then((m) => m.Ingresar) },
  {
    path: '',
    canActivate: [conSesion],
    loadComponent: () => import('./paginas/marco').then((m) => m.Marco),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tablero' },
      { path: 'tablero', title: 'Inicio | Motor GAT', loadComponent: () => import('./paginas/tablero').then((m) => m.Tablero) },
      { path: 'sujetos', title: 'Riesgo fiscal | Motor GAT', loadComponent: () => import('./paginas/sujetos').then((m) => m.Sujetos) },
      { path: 'cronograma', title: 'Cronograma | Motor GAT', loadComponent: () => import('./paginas/cronograma').then((m) => m.Cronograma) },
      { path: 'auditorias', title: 'Auditorías | Motor GAT', loadComponent: () => import('./paginas/auditorias').then((m) => m.Auditorias) },
      { path: 'auditorias/:id', pathMatch: 'full', redirectTo: 'auditorias/:id/resumen' },
      { path: 'auditorias/:id/:seccion', title: 'Auditoría | Motor GAT', canDeactivate: [(c: { puedeSalir(): boolean }) => c.puedeSalir()], loadComponent: () => import('./auditoria/detalle').then((m) => m.Detalle) },
      { path: 'mejoramiento', title: 'Planes de mejoramiento | Motor GAT', loadComponent: () => import('./paginas/mejoramiento').then((m) => m.Mejoramiento) },
      { path: 'contratos', title: 'Contratos | Motor GAT', loadComponent: () => import('./paginas/contratos').then((m) => m.Contratos) },
      { path: 'asistente', title: 'Asistente | Motor GAT', loadComponent: () => import('./paginas/asistente').then((m) => m.Asistente) },
      { path: 'configuracion', title: 'Configuración | Motor GAT', canActivate: [soloAdmin], loadComponent: () => import('./paginas/configuracion').then((m) => m.Configuracion) },
    ],
  },
  { path: '**', redirectTo: '' },
];
