import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api, Sesion } from '../core/api';
import { Dialogo } from '../ui/dialogo';

@Component({
  selector: 'app-marco',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <a class="saltar" href="#contenido" (click)="$event.preventDefault(); c.focus()">Ir al contenido</a>
    <div class="marco">
      <header class="barra-movil"><button type="button" class="icono" (click)="abierto.set(!abierto())" [attr.aria-expanded]="abierto()" aria-label="Menú"><span class="ms" aria-hidden="true">menu</span></button><span class="logo">Motor GAT</span></header>
      <aside [class.abierto]="abierto()">
        <a class="logo" routerLink="/tablero">Motor GAT</a>
        <p class="org">{{ s.perfil()?.organizacion?.nombre }}</p>
        <nav aria-label="Principal">
          @for (e of enlaces(); track e.ruta) {
            <a [routerLink]="e.ruta" routerLinkActive="activo" ariaCurrentWhenActive="page" (click)="abierto.set(false)"><span class="ms" aria-hidden="true">{{ e.icono }}</span>{{ e.texto }}</a>
          }
        </nav>
        <div class="pie-menu">
          <p>{{ s.perfil()?.usuario?.nombre }}</p>
          @if (!s.perfil()?.organizacion?.demo) { <button type="button" class="enlace" (click)="clave()">Cambiar contraseña</button> }
          <button type="button" class="enlace" (click)="salir()">Cerrar sesión</button>
        </div>
      </aside>
      <main id="contenido" #c tabindex="-1">
        @if (s.perfil()?.organizacion?.demo) { <p class="cinta">Estás en la demostración. Todos los datos son ficticios.</p> }
        <router-outlet />
      </main>
    </div>
  `,
})
export class Marco {
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  protected readonly abierto = signal(false);
  protected readonly enlaces = computed(() => [
    { ruta: '/tablero', icono: 'home', texto: 'Inicio' },
    { ruta: '/sujetos', icono: 'account_balance', texto: 'Riesgo fiscal' },
    { ruta: '/auditorias', icono: 'fact_check', texto: 'Auditorías' },
    { ruta: '/mejoramiento', icono: 'task_alt', texto: 'Mejoramiento' },
    { ruta: '/contratos', icono: 'contract', texto: 'Contratos' },
    { ruta: '/cronograma', icono: 'calendar_month', texto: 'Cronograma' },
    { ruta: '/asistente', icono: 'forum', texto: 'Asistente' },
    ...(this.s.esAdmin() ? [{ ruta: '/configuracion', icono: 'settings', texto: 'Configuración' }] : []),
  ]);
  protected async salir() {
    await this.api.post('/auth/salir').catch(() => undefined);
    this.s.cerrar();
  }
  protected async clave() {
    const r = await this.dlg.formulario({
      titulo: 'Cambiar contraseña',
      campos: [{ k: 'actual', l: 'Contraseña actual', t: 'clave', req: true, ancho: true }, { k: 'nueva', l: 'Contraseña nueva', t: 'clave', req: true, ancho: true, ayuda: 'Mínimo 10 caracteres.' }],
      guardar: async (v) => { await this.api.post('/auth/clave', v); return true; },
    });
    if (r) this.dlg.avisar('Contraseña actualizada');
  }
}
