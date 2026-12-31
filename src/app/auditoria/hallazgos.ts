import { Component, inject, input, output, signal } from '@angular/core';
import { Api, Sesion } from '../core/api';
import { ESTADOS_HALLAZGO, hallazgo } from '../core/campos';
import { opcionesPapeles } from './papeles';
import { partes } from '../ui/campos';
import { mensaje, pesos } from '../core/formato';
import { Dialogo } from '../ui/dialogo';

@Component({
  selector: 'app-hallazgos',
  template: `
    <section class="bloque">
      <div class="bloque-cab">
        <div><h2>Observaciones y hallazgos</h2><p class="tenue">Una observación pasa a hallazgo cuando queda en firme, después de la respuesta del auditado.</p></div>
        @if (s.puedeEditar()) { <div class="fila-btn">@if (s.perfil()?.ia) { <button type="button" class="btn" (click)="redactar()">Redactar con el asistente</button> }<button type="button" class="btn primario" (click)="editar()">Agregar observación</button></div> }
      </div>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @for (h of filas() ?? []; track h.id) {
        <article class="elemento">
          <header><h3><button type="button" class="enlace" (click)="editar(h)">{{ h.titulo }}</button></h3>@if (s.puedeEditar()) { <div class="fila-btn" style="flex-wrap:nowrap"><button type="button" class="icono" [attr.aria-label]="'Editar ' + h.titulo" title="Editar" (click)="editar(h)"><span class="ms" aria-hidden="true">edit</span></button><button type="button" class="icono" [attr.aria-label]="'Eliminar ' + h.titulo" title="Eliminar" (click)="borrar(h)"><span class="ms" aria-hidden="true">delete</span></button></div> }</header>
          <div class="chips"><span class="chip" [class.bien]="h.estado === 'hallazgo'" [class.ojo]="h.estado === 'observacion'">{{ ESTADOS[h.estado] }}</span>@for (i of incidencias(h); track i) { <span class="chip">{{ i }}</span> }@if (h.cuantia) { <strong>{{ pesos(h.cuantia) }}</strong> }</div>
          <p>{{ h.condicion || 'Falta describir la condición.' }}</p>
          @if (h.papeles) { <p class="tenue">Soporte: {{ h.papeles }}</p> }
          @if (avisos(h).length) { <div class="nota">@for (x of avisos(h); track x) { <div>{{ x }}</div> }</div> }
        </article>
      } @empty { <p class="{{ filas() ? 'vacio' : 'tenue' }}">{{ filas() ? 'Aún no hay observaciones.' : error() ? '' : 'Cargando…' }}</p> }
    </section>
  `,
})
export class Hallazgos {
  readonly auditoria = input.required<any>();
  readonly ev = input.required<any>();
  readonly cambio = output<void>();
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  protected readonly ESTADOS = ESTADOS_HALLAZGO;
  protected readonly pesos = pesos;
  protected readonly filas = signal<any[] | null>(null);
  protected readonly error = signal('');
  protected incidencias = (h: any) => [h.fiscal && 'Fiscal', h.disciplinario && 'Disciplinaria', h.penal && 'Penal', h.sancionatorio && 'Sancionatoria'].filter(Boolean) as string[];
  protected avisos(h: any): string[] {
    const falta = [['condicion', 'condición'], ['criterio', 'criterio'], ['causa', 'causa'], ['efecto', 'efecto']].filter(([k]) => !h[k]?.trim()).map(([, n]) => n);
    const c = this.ev()?.criterios?.[h.id];
    return [
      falta.length ? `Falta: ${falta.join(', ')}.` : '',
      c?.sinRegistrar.length ? `Cita normas que no están en la pestaña Normas: ${c.sinRegistrar.join(', ')}.` : '',
      c?.sinNorma ? 'El criterio no cita una norma con su número.' : '',
      h.fiscal && !h.cuantia ? 'Falta la cuantía del daño.' : '',
      h.estado !== 'desvirtuado' && !partes(h.papeles).length ? 'Falta indicar el papel de trabajo que lo soporta.' : '',
    ].filter(Boolean);
  }
  ngOnInit() { void this.cargar(); }
  private async cargar() { try { this.filas.set(await this.api.get('/hallazgos', { auditoriaId: this.auditoria().id })); } catch (e) { this.error.set(mensaje(e)); } }
  protected async editar(h?: any, texto?: string) {
    const auditoriaId = this.auditoria().id;
    let campos;
    try { campos = hallazgo(this.auditoria().tipo, opcionesPapeles(await this.api.get('/papeles', { auditoriaId }))); } catch (e) { return this.dlg.avisar(mensaje(e), true); }
    if (!this.s.puedeEditar()) return this.dlg.ver(h.titulo, campos, h);
    const r = await this.dlg.formulario({
      titulo: h?.id ? 'Editar hallazgo' : 'Agregar observación', texto, campos, valor: { estado: 'observacion', efectoTipo: 'incorreccion', ...h },
      guardar: (v) => (h?.id ? this.api.put(`/hallazgos/${h.id}`, v) : this.api.post('/hallazgos', { ...v, auditoriaId })),
    });
    if (r) { this.dlg.avisar('Guardado'); await this.cargar(); this.cambio.emit(); }
  }
  protected async redactar() {
    const r = await this.dlg.formulario({
      titulo: 'Redactar con el asistente', boton: 'Redactar',
      texto: 'Escribe tus notas como las tengas. El asistente las organiza en condición, criterio, causa y efecto, y tú revisas antes de guardar.',
      campos: [{ k: 'notas', l: 'Notas', t: 'largo', req: true, ayuda: 'Se envían a Anthropic junto con las normas registradas. Quita nombres, cédulas e información reservada.' }],
      guardar: (v) => this.api.post('/ia/hallazgo', { notas: v.notas, auditoriaId: this.auditoria().id }),
    });
    if (!r) return;
    const { faltantes, ...h } = r;
    await this.editar({ ...h, titulo: h.titulo.slice(0, 200) }, `Texto propuesto por el asistente. Verifica cada dato contra la evidencia.${faltantes ? ` Falta: ${faltantes}` : ''}`);
  }
  protected async borrar(h: any) {
    if (await this.dlg.confirmar({ titulo: '¿Eliminar este registro?', texto: `Se eliminará "${h.titulo}". Si la entidad lo desvirtuó, mejor cambia su estado para conservar el rastro.`, boton: 'Eliminar', peligro: true, guardar: () => this.api.borrar(`/hallazgos/${h.id}`) })) { await this.cargar(); this.cambio.emit(); }
  }
}
