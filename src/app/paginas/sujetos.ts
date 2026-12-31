import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Sesion } from '../core/api';
import { SUJETO } from '../core/campos';
import { mensaje, millones, numero, tono } from '../core/formato';
import { Dialogo } from '../ui/dialogo';
import { Columna, Tabla } from '../ui/tabla';

@Component({
  selector: 'app-sujetos',
  imports: [Tabla, RouterLink],
  template: `
    <header class="cab">
      <div><h1>Riesgo fiscal</h1><p class="tenue">Las entidades que vigilas, de mayor a menor riesgo. Sirve para decidir a quién auditar primero.</p></div>
      @if (s.puedeEditar()) { <button type="button" class="btn primario" (click)="editar()">Agregar entidad</button> }
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    <section class="bloque">
      @if (!filas()) { <p class="tenue">{{ error() ? 'No se pudo cargar la lista.' : 'Cargando…' }}</p> }
      @else if (!filas()!.length) { <p class="vacio">Aún no hay entidades. Agrega la primera y califica sus recursos, hallazgos y control micro.</p> }
      @else {
        <div class="bloque-cab"><div class="campo"><label for="b">Buscar</label><input id="b" type="search" placeholder="Nombre, NIT o municipio" [value]="busca()" (input)="busca.set($any($event.target).value)" /></div></div>
        <app-tabla [filas]="visibles()" [columnas]="columnas" [abrible]="true" [acciones]="s.puedeEditar()" (abrir)="editar($event)" (editar)="editar($event)" (borrar)="borrar($event)" />
        @if (!visibles().length) { <p class="vacio">Ninguna entidad coincide con "{{ busca() }}".</p> }
      }
    </section>
    <p class="tenue">El puntaje pesa recursos, hallazgos y control micro (PT 01-PF). @if (s.esAdmin()) { Puedes cambiar los pesos en <a routerLink="/configuracion">Configuración</a>. }</p>
  `,
})
export class Sujetos {
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  protected readonly filas = signal<any[] | null>(null);
  protected readonly error = signal('');
  protected readonly busca = signal('');
  protected readonly visibles = computed(() => {
    const n = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return (this.filas() ?? []).filter((f) => n(`${f.nombre} ${f.nit} ${f.municipio}`).includes(n(this.busca().trim())));
  });
  protected readonly columnas: Columna[] = [
    { l: 'Entidad', v: (f) => f.nombre, sub: (f) => [f.tipo, f.municipio].filter(Boolean).join(', ') },
    { l: 'Riesgo', v: (f) => f.nivel ?? 'Sin calificar', chip: true, tono: (f) => tono(f.nivel), sub: (f) => (f.puntaje === null ? '' : `${numero(f.puntaje)} de 100`) },
    { l: 'Presupuesto', v: (f) => (f.presupuesto ? millones(f.presupuesto) : '-'), num: true },
    { l: 'Última vigencia auditada', v: (f) => f.ultimaAuditoria || 'Ninguna', sub: (f) => (f.ficto ? 'Más de 3 años: revisa si aplica el fenecimiento presunto' : f.abreviada ? 'Podría ir por auditoría abreviada' : '') },
  ];
  constructor() { void this.cargar(); }
  private async cargar() { try { this.filas.set(await this.api.get('/matriz-riesgo')); } catch (e) { this.error.set(mensaje(e)); } }
  protected async editar(f?: any) {
    if (!this.s.puedeEditar()) return this.dlg.ver(f.nombre, SUJETO, f);
    const r = await this.dlg.formulario({
      titulo: f ? f.nombre : 'Agregar entidad', campos: SUJETO, valor: f,
      guardar: (v) => (f ? this.api.put(`/sujetos/${f.id}`, v) : this.api.post('/sujetos', v)),
    });
    if (r) { this.dlg.avisar('Guardado'); await this.cargar(); }
  }
  protected async borrar(f: any) {
    if (await this.dlg.confirmar({ titulo: '¿Eliminar esta entidad?', texto: `Se eliminará "${f.nombre}". No se puede deshacer.`, boton: 'Eliminar', peligro: true, guardar: () => this.api.borrar(`/sujetos/${f.id}`) })) await this.cargar();
  }
}
