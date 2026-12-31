import { Component, computed, inject, input, signal } from '@angular/core';
import { Api, Sesion } from '../core/api';
import { papel } from '../core/campos';
import { fechaHora, mensaje } from '../core/formato';
import { Opcion, partes } from '../ui/campos';
import { Dialogo } from '../ui/dialogo';

export const opcionesPapeles = (l: any[]): Opcion[] => l.map((p) => ({ valor: p.codigo, texto: `${p.codigo}. ${p.nombre}` }));

@Component({
  selector: 'app-papeles',
  template: `
    <section class="bloque">
      <div class="bloque-cab"><div><h2>Papeles de trabajo</h2><p class="tenue">Cada cambio guarda la versión anterior, con su autor y fecha.</p></div>@if (s.puedeEditar()) { <button type="button" class="btn primario" (click)="editar()">Agregar papel</button> }</div>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @for (p of filas() ?? []; track p.id) {
        <article class="elemento" [id]="p.codigo" tabindex="-1">
          <header><div><h3>{{ p.codigo }}. {{ p.nombre }}</h3><p class="tenue">Versión {{ p.version }}, {{ fechaHora(p.actualizado) }}</p></div>
            @if (s.puedeEditar()) { <div class="fila-btn" style="flex-wrap:nowrap"><button type="button" class="icono" [attr.aria-label]="'Editar ' + p.nombre" title="Editar" (click)="editar(p)"><span class="ms" aria-hidden="true">edit</span></button><button type="button" class="icono" [attr.aria-label]="'Eliminar ' + p.nombre" title="Eliminar" (click)="borrar(p)"><span class="ms" aria-hidden="true">delete</span></button></div> }</header>
          @if (p.contenido) { <p style="margin-top:.4rem;white-space:pre-wrap">{{ p.contenido }}</p> }
          @if (p.marcas) { <p class="tenue">Marcas: {{ p.marcas }}</p> }
          @for (g of enlaces()[p.codigo]; track g.titulo) { <p class="tenue">{{ g.titulo }}: @for (c of g.codigos; track c; let u = $last) { <button type="button" class="enlace" (click)="ir(c)">{{ c }}</button>{{ u ? '' : ', ' }} }</p> }
          @if (soporta()[p.codigo]; as t) { <p class="tenue">Soporta: {{ t.join('; ') }}</p> }
          <div class="fila-btn" style="margin-top:.7rem">
            @if (p.archivo) { <button type="button" class="enlace" (click)="bajar(p)">Descargar {{ p.archivoNombre }}</button> }
            @if (s.puedeEditar()) { <button type="button" class="btn" (click)="f.click()" [disabled]="subiendo() === p.id">{{ subiendo() === p.id ? 'Subiendo…' : p.archivo ? 'Reemplazar archivo' : 'Adjuntar archivo' }}</button><input #f type="file" hidden (change)="subir(p, f)" /> }
            @if (p.version > 1) { <button type="button" class="btn" [attr.aria-expanded]="abierto() === p.id" (click)="historial(p)">Versiones anteriores</button> }
          </div>
          @if (abierto() === p.id) {
            <ul class="lista" style="margin-top:1rem">@for (v of versiones(); track v.id) { <li><div><strong>Versión {{ v.version }}: {{ v.nombre }}</strong><p class="tenue">Reemplazada por {{ v.autor }}, {{ fechaHora(v.creado) }}</p><p style="white-space:pre-wrap">{{ v.contenido }}</p></div>@if (v.archivo) { <button type="button" class="enlace" (click)="bajar(p, v)">Descargar {{ v.archivoNombre }}</button> }</li> }</ul>
          }
        </article>
      } @empty { <p class="{{ filas() ? 'vacio' : 'tenue' }}">{{ filas() ? 'Aún no hay papeles de trabajo.' : error() ? '' : 'Cargando…' }}</p> }
    </section>
  `,
})
export class Papeles {
  readonly auditoriaId = input.required<number>();
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  protected readonly fechaHora = fechaHora;
  protected readonly filas = signal<any[] | null>(null);
  protected readonly hallazgos = signal<any[]>([]);
  /** Las referencias se ven en los dos sentidos: a cuáles lleva y desde cuáles llegan. */
  protected readonly enlaces = computed(() => Object.fromEntries((this.filas() ?? []).map((p) => [p.codigo, [
    { titulo: 'Va a', codigos: partes(p.referencias) },
    { titulo: 'Viene de', codigos: this.filas()!.filter((x) => partes(x.referencias).includes(p.codigo)).map((x) => x.codigo) },
  ].filter((g) => g.codigos.length)])));
  protected readonly soporta = computed(() => {
    const r: Record<string, string[]> = {};
    for (const h of this.hallazgos()) for (const c of partes(h.papeles)) (r[c] ??= []).push(h.titulo);
    return r;
  });
  protected ir(codigo: string) { const e = document.getElementById(codigo); e?.scrollIntoView({ block: 'center' }); e?.focus(); }
  protected readonly versiones = signal<any[]>([]);
  protected readonly abierto = signal(0);
  protected readonly subiendo = signal(0);
  protected readonly error = signal('');
  ngOnInit() { void this.cargar(); }
  private async cargar() { this.abierto.set(0); const w = { auditoriaId: this.auditoriaId() }; try { const [p, h] = await Promise.all([this.api.get('/papeles', w), this.api.get('/hallazgos', w)]); this.filas.set(p); this.hallazgos.set(h); } catch (e) { this.error.set(mensaje(e)); } }
  protected async editar(p?: any) {
    const r = await this.dlg.formulario({ titulo: p ? `Editar ${p.codigo}` : 'Agregar papel de trabajo', campos: papel(opcionesPapeles((this.filas() ?? []).filter((x) => x.id !== p?.id))), valor: p, guardar: (v) => (p ? this.api.put(`/papeles/${p.id}`, v) : this.api.post('/papeles', { ...v, auditoriaId: this.auditoriaId() })) });
    if (r) { this.dlg.avisar('Guardado'); await this.cargar(); }
  }
  protected async subir(p: any, el: HTMLInputElement) {
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) return this.dlg.avisar('El archivo supera 15 MB', true);
    this.subiendo.set(p.id);
    try { await this.api.put(`/papeles/${p.id}/archivo`, f, { 'Content-Type': 'application/octet-stream', 'X-Nombre': encodeURIComponent(f.name) }); this.dlg.avisar('Archivo adjunto'); await this.cargar(); } catch (e) { this.dlg.avisar(mensaje(e), true); } finally { this.subiendo.set(0); }
  }
  protected async bajar(p: any, v?: any) { try { await this.api.descargar(`/papeles/${p.id}/archivo${v ? `?version=${v.version}` : ''}`, (v ?? p).archivoNombre); } catch (e) { this.dlg.avisar(mensaje(e), true); } }
  protected async historial(p: any) {
    if (this.abierto() === p.id) return this.abierto.set(0);
    try { this.versiones.set(await this.api.get(`/papeles/${p.id}/versiones`)); this.abierto.set(p.id); } catch (e) { this.dlg.avisar(mensaje(e), true); }
  }
  protected async borrar(p: any) {
    if (await this.dlg.confirmar({ titulo: '¿Eliminar este papel de trabajo?', texto: `Se eliminarán ${p.codigo}, sus versiones y sus archivos. No se puede deshacer.`, boton: 'Eliminar', peligro: true, guardar: () => this.api.borrar(`/papeles/${p.id}`) })) await this.cargar();
  }
}
