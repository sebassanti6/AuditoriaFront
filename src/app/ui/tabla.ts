import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Api, Sesion } from '../core/api';
import { mensaje, tono } from '../core/formato';
import { Campo } from './campos';
import { Dialogo } from './dialogo';

export interface Columna { l: string; v: (f: any) => string | number | null | undefined; sub?: (f: any) => string; chip?: boolean; num?: boolean; tono?: (f: any) => string; }

@Component({
  selector: 'app-tabla',
  template: `
    @if (filas().length) {
      <div class="tabla-marco"><table>
        <thead><tr>@for (c of columnas(); track c.l) { <th [class.num]="c.num">{{ c.l }}</th> } @if (acciones()) { <th><span class="oculto">Acciones</span></th> }</tr></thead>
        <tbody>
          @for (f of filas(); track f.id ?? $index) {
            <tr>
              @for (c of columnas(); track c.l; let primera = $first) {
                <td [class.num]="c.num">
                  @let t = c.v(f);
                  @if (primera && abrible()) { <button type="button" class="enlace" (click)="abrir.emit(f)">{{ t }}</button> }
                  @else if (c.chip && t) { <span class="chip {{ c.tono ? c.tono(f) : tono('' + t) }}">{{ t }}</span> }
                  @else { {{ t ?? '-' }} }
                  @if (c.sub?.(f); as s) { <div class="tenue">{{ s }}</div> }
                </td>
              }
              @if (acciones()) {
                <td class="acciones">
                  <button type="button" class="icono" (click)="editar.emit(f)" [attr.aria-label]="'Editar ' + nombre(f)" title="Editar"><span class="ms" aria-hidden="true">edit</span></button>
                  <button type="button" class="icono" (click)="borrar.emit(f)" [attr.aria-label]="'Eliminar ' + nombre(f)" title="Eliminar"><span class="ms" aria-hidden="true">delete</span></button>
                </td>
              }
            </tr>
          }
        </tbody>
      </table></div>
    }
  `,
})
export class Tabla {
  readonly filas = input.required<any[]>();
  readonly columnas = input.required<Columna[]>();
  readonly acciones = input(false);
  readonly abrible = input(false);
  readonly abrir = output<any>();
  readonly editar = output<any>();
  readonly borrar = output<any>();
  protected readonly tono = tono;
  protected nombre = (f: any) => String(this.columnas()[0].v(f) ?? '').slice(0, 60);
}

/** Lista con crear, editar y eliminar sobre una ruta de la API. */
@Component({
  selector: 'app-crud',
  imports: [Tabla],
  template: `
    <section class="bloque">
      <header class="bloque-cab">
        <div><h2>{{ titulo() }}</h2>@if (ayuda()) { <p class="tenue">{{ ayuda() }}</p> }</div>
        <div class="fila-btn"><ng-content />@if (sesion.puedeEditar()) { <button type="button" class="btn primario" (click)="crear()">{{ nuevo() }}</button> }</div>
      </header>
      @if (error()) { <p class="error" role="alert">{{ error() }} <button type="button" class="enlace" (click)="cargar()">Reintentar</button></p> }
      @else if (!filas()) { <p class="tenue">Cargando…</p> }
      @else if (!filas()!.length) { <p class="vacio">{{ vacio() }}</p> }
      @else { <app-tabla [filas]="filas()!" [columnas]="columnas()" [abrible]="true" [acciones]="sesion.puedeEditar()" (abrir)="modificar($event)" (editar)="modificar($event)" (borrar)="quitar($event)" /> }
    </section>
  `,
})
export class Crud {
  readonly titulo = input.required<string>();
  readonly ayuda = input('');
  readonly ruta = input.required<string>();
  readonly fijos = input<Record<string, any>>({});
  readonly inicial = input<Record<string, any>>({});
  readonly campos = input.required<Campo[]>();
  readonly columnas = input.required<Columna[]>();
  readonly nuevo = input('Agregar');
  readonly vacio = input('Aún no hay registros.');
  readonly cambio = output<void>();
  protected readonly sesion = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  protected readonly filas = signal<any[] | null>(null);
  protected readonly error = signal('');
  private readonly singular = computed(() => this.titulo().toLowerCase());

  ngOnInit() { void this.cargar(); }
  async cargar() {
    this.error.set('');
    try { this.filas.set(await this.api.get(this.ruta(), this.fijos())); } catch (e) { this.error.set(mensaje(e)); }
  }
  async crear(valor: any = this.inicial()) {
    const r = await this.dlg.formulario({ titulo: this.nuevo(), campos: this.campos(), valor, guardar: (v) => this.api.post(this.ruta(), { ...v, ...this.fijos() }) });
    if (r) await this.listo('Guardado');
  }
  protected async modificar(f: any) {
    if (!this.sesion.puedeEditar()) return this.dlg.ver(String(this.columnas()[0].v(f)), this.campos(), f);
    const r = await this.dlg.formulario({ titulo: `Editar: ${this.columnas()[0].v(f)}`, campos: this.campos(), valor: f, guardar: (v) => this.api.put(`${this.ruta()}/${f.id}`, v) });
    if (r) await this.listo('Cambios guardados');
  }
  protected async quitar(f: any) {
    const si = await this.dlg.confirmar({ titulo: '¿Eliminar este registro?', texto: `Se eliminará "${this.columnas()[0].v(f)}" de ${this.singular()}. No se puede deshacer.`, boton: 'Eliminar', peligro: true, guardar: () => this.api.borrar(`${this.ruta()}/${f.id}`) });
    if (si) await this.listo('Eliminado');
  }
  private async listo(t: string) {
    this.dlg.avisar(t);
    await this.cargar();
    this.cambio.emit();
  }
}
