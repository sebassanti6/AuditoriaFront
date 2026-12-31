import { Component, computed, inject, signal } from '@angular/core';
import { Api, Sesion } from '../core/api';
import { accion } from '../core/campos';
import { fecha, mensaje, numero } from '../core/formato';
import { Dialogo } from '../ui/dialogo';
import { Columna, Tabla } from '../ui/tabla';

const NIVEL: Record<string, string> = { total: 'Total', parcial: 'Parcial', no: 'No' };
@Component({
  selector: 'app-mejoramiento',
  imports: [Tabla],
  template: `
    <header class="cab">
      <div><h1>Planes de mejoramiento</h1><p class="tenue">Las acciones con las que cada entidad corrige sus hallazgos. El puntaje solo cuenta las que ya llegaron a su fecha límite.</p></div>
      @if (s.puedeEditar() && hallazgos().length) { <button type="button" class="btn primario" (click)="editar()">Agregar acción</button> }
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (d(); as d) {
      @if (d.planes.length) {
        <section class="bloque"><div class="bloque-cab"><h2>Resultado por entidad</h2></div><app-tabla [filas]="d.planes" [columnas]="colPlanes" /></section>
        <section class="bloque">
          <div class="bloque-cab"><h2>Acciones</h2>
            <div class="campo"><label for="f">Mostrar</label><select id="f" (change)="filtro.set($any($event.target).value)"><option value="">Todas</option><option>Vencida</option><option>En curso</option><option>Cumplida</option></select></div></div>
          @if (acciones().length) { <app-tabla [filas]="acciones()" [columnas]="colAcciones" [abrible]="true" [acciones]="s.puedeEditar()" (abrir)="editar($event)" (editar)="editar($event)" (borrar)="borrar($event)" /> }
          @else { <p class="vacio">No hay acciones en ese estado.</p> }
        </section>
      } @else { <section class="bloque"><p class="vacio">{{ hallazgos().length ? 'Aún no hay acciones de mejoramiento. Agrega una para cada hallazgo.' : 'Los planes parten de los hallazgos. Registra primero los de una auditoría.' }}</p></section> }
    } @else if (!error()) { <p class="tenue">Cargando…</p> }
  `,
})
export class Mejoramiento {
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  protected readonly d = signal<any>(null);
  protected readonly hallazgos = signal<any[]>([]);
  protected readonly error = signal('');
  protected readonly filtro = signal('');
  protected readonly acciones = computed(() => this.d().acciones.filter((a: any) => !this.filtro() || a.estado === this.filtro()));
  protected readonly colPlanes: Columna[] = [
    { l: 'Entidad', v: (f) => f.sujeto },
    { l: 'Acciones', v: (f) => f.total, num: true },
    { l: 'Evaluadas', v: (f) => `${f.evaluadas} de ${f.evaluables}`, num: true },
    { l: 'Puntaje', v: (f) => (f.puntaje === null ? '-' : numero(f.puntaje)), num: true },
    { l: 'Resultado', v: (f) => f.concepto ?? (f.evaluables ? 'Falta evaluar' : 'Aún no se evalúa'), chip: true },
  ];
  protected readonly colAcciones: Columna[] = [
    { l: 'Acción', v: (f) => f.accion, sub: (f) => `${f.sujeto}. Hallazgo: ${f.hallazgo}` },
    { l: 'Responsable', v: (f) => f.responsable || '-' },
    { l: 'Fecha límite', v: (f) => fecha(f.fin) },
    { l: 'Cumplió', v: (f) => NIVEL[f.cumplimiento] ?? '-' },
    { l: 'Efectiva', v: (f) => NIVEL[f.efectividad] ?? '-' },
    { l: 'Estado', v: (f) => f.estado, chip: true },
  ];
  constructor() { void this.cargar(); }
  private async cargar() {
    try {
      const [d, h] = await Promise.all([this.api.get('/mejoramiento'), this.api.get<any[]>('/hallazgos')]);
      this.hallazgos.set(h.filter((x) => x.estado !== 'desvirtuado'));
      this.d.set(d);
    } catch (e) { this.error.set(mensaje(e)); }
  }
  protected async editar(f?: any) {
    const opciones = this.hallazgos().map((h) => ({ valor: h.id, texto: h.titulo }));
    // El hallazgo pudo desvirtuarse después de crear la acción.
    if (f && !opciones.some((o) => o.valor === f.hallazgoId)) opciones.push({ valor: f.hallazgoId, texto: f.hallazgo });
    const campos = accion(opciones);
    if (!this.s.puedeEditar()) return this.dlg.ver('Acción de mejoramiento', campos, f);
    const r = await this.dlg.formulario({
      titulo: f ? 'Acción de mejoramiento' : 'Agregar acción', valor: f,
      campos,
      guardar: (v) => (f ? this.api.put(`/acciones/${f.id}`, v) : this.api.post('/acciones', v)),
    });
    if (r) { this.dlg.avisar('Guardado'); await this.cargar(); }
  }
  protected async borrar(f: any) {
    if (await this.dlg.confirmar({ titulo: '¿Eliminar esta acción?', texto: 'Se eliminará junto con su seguimiento. No se puede deshacer.', boton: 'Eliminar', peligro: true, guardar: () => this.api.borrar(`/acciones/${f.id}`) })) await this.cargar();
  }
}
