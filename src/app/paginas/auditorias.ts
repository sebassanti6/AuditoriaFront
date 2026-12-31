import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, Sesion } from '../core/api';
import { FASES, TIPOS_AUDITORIA, auditoria } from '../core/campos';
import { fecha, mensaje } from '../core/formato';
import { Dialogo } from '../ui/dialogo';
import { Columna, Tabla } from '../ui/tabla';

@Component({
  selector: 'app-auditorias',
  imports: [Tabla, RouterLink],
  template: `
    <header class="cab">
      <div><h1>Auditorías</h1><p class="tenue">Abre una para ver qué paso sigue.</p></div>
      @if (s.puedeEditar() && sujetos().length) { <button type="button" class="btn primario" (click)="crear()">Nueva auditoría</button> }
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    <section class="bloque">
      @if (!filas()) { <p class="tenue">{{ error() ? 'No se pudo cargar la lista.' : 'Cargando…' }}</p> }
      @else if (!sujetos().length) { <p class="vacio">Primero registra la entidad que vas a auditar. <a routerLink="/sujetos">Ir a riesgo fiscal</a></p> }
      @else if (!filas()!.length) { <p class="vacio">Aún no hay auditorías.</p> }
      @else { <app-tabla [filas]="filas()!" [columnas]="columnas()" [abrible]="true" (abrir)="ir($event)" /> }
    </section>
  `,
})
export class Auditorias {
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  private readonly router = inject(Router);
  protected readonly filas = signal<any[] | null>(null);
  protected readonly sujetos = signal<any[]>([]);
  protected readonly error = signal('');
  protected readonly columnas = computed<Columna[]>(() => {
    const n = new Map(this.sujetos().map((x) => [x.id, x.nombre]));
    return [
      { l: 'Entidad', v: (f) => n.get(f.sujetoId), sub: (f) => f.codigo },
      { l: 'Tipo', v: (f) => TIPOS_AUDITORIA[f.tipo] },
      { l: 'Vigencia', v: (f) => f.vigencia },
      { l: 'Fase', v: (f) => FASES[f.fase], chip: true },
      { l: 'Termina', v: (f) => fecha(f.fin) },
    ];
  });
  constructor() {
    Promise.all([this.api.get('/auditorias'), this.api.get('/sujetos')]).then(([a, s]) => { this.sujetos.set(s); this.filas.set(a.reverse()); }, (e) => this.error.set(mensaje(e)));
  }
  protected ir(f: any) { void this.router.navigate(['/auditorias', f.id, 'resumen']); }
  protected async crear() {
    const r = await this.dlg.formulario({
      titulo: 'Nueva auditoría', boton: 'Crear auditoría', valor: { vigencia: new Date().getFullYear() - 1 },
      campos: auditoria(this.sujetos().map((x) => ({ valor: x.id, texto: x.nombre })), true), guardar: (v) => this.api.post('/auditorias', v),
    });
    if (r) this.ir(r);
  }
}
