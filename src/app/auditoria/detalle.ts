import { Component, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, Sesion } from '../core/api';
import * as C from '../core/campos';
import { fecha, mensaje, numero, tono } from '../core/formato';
import { Dialogo } from '../ui/dialogo';
import { Columna, Crud } from '../ui/tabla';
import { Evaluacion } from './evaluacion';
import { Hallazgos } from './hallazgos';
import { Informes } from './informes';
import { Papeles } from './papeles';

@Component({
  selector: 'app-detalle',
  imports: [RouterLink, Crud, Evaluacion, Hallazgos, Papeles, Informes],
  template: `
    @if (error()) { <p class="error" role="alert">{{ error() }}</p><p><a routerLink="/auditorias">Volver a auditorías</a></p> }
    @if (a(); as a) {
      <p class="migas"><a routerLink="/auditorias">Auditorías</a></p>
      <header class="cab">
        <div><h1>{{ sujeto()?.nombre }}</h1><p class="tenue">{{ a.codigo }}. {{ TIPOS[a.tipo] }}. Vigencia {{ a.vigencia }}.</p></div>
        <div class="campo"><label for="fase">Fase</label><select id="fase" [disabled]="!s.puedeEditar()" (change)="guardar({ fase: $any($event.target).value })">@for (f of fases; track f[0]) { <option [value]="f[0]" [selected]="f[0] === a.fase">{{ f[1] }}</option> }</select></div>
      </header>
      <nav class="pestanas" aria-label="Secciones de la auditoría">@for (p of pestanas(); track p[0]) { <a [routerLink]="['/auditorias', a.id, p[0]]" [class.activo]="p[0] === seccion()" [attr.aria-current]="p[0] === seccion() ? 'page' : null">{{ p[1] }}</a> }</nav>

      @switch (seccion()) {
        @case ('riesgos') {
          @if (ev()?.cfi?.concepto; as c) { <dl class="cifras"><div><dt>Control fiscal interno</dt><dd><div class="cifra">{{ numero(ev().cfi.puntaje) }}</div><span class="chip {{ tono(c) }}">{{ c }}</span> <div class="tenue">De 1 (mejor) a 3 (peor)</div></dd></div></dl> }
          @else if (ev()?.cfi?.total) { <p class="nota" style="margin-bottom:1.2rem">Hay {{ ev().cfi.evaluados }} de {{ ev().cfi.total }} riesgos con el control calificado. Completa los demás para obtener la calificación del control fiscal interno.</p> }
          <app-crud titulo="Riesgos y controles" ayuda="Identifica qué puede salir mal, qué control tiene la entidad y si funciona." ruta="/riesgos" nuevo="Agregar riesgo" vacio="Aún no hay riesgos. Empieza por los procesos que mueven más dinero." [fijos]="fijos()" [inicial]="macro()" [campos]="camposRiesgo()" [columnas]="colRiesgos()" (cambio)="evaluar()" />
        }
        @case ('evaluacion') { <app-evaluacion [auditoria]="a" [ev]="ev()" [guardar]="guardarDatos" /> }
        @case ('criterios') { <app-crud titulo="Fuentes de criterio" ayuda="Las normas contra las que vas a comparar. La app avisa si un hallazgo cita una que no está aquí." ruta="/fuentes" nuevo="Agregar norma" vacio="Aún no hay normas registradas." [fijos]="fijos()" [campos]="C.FUENTE" [columnas]="colFuentes" (cambio)="evaluar()" /> }
        @case ('hallazgos') {
          <app-hallazgos [auditoria]="a" [ev]="ev()" (cambio)="evaluar()" />
          <app-crud titulo="Beneficios del control fiscal" ayuda="Ahorros, recuperaciones y mejoras que se dieron por la auditoría. Deben tener soporte." ruta="/beneficios" nuevo="Agregar beneficio" vacio="Aún no hay beneficios registrados." [fijos]="fijos()" [campos]="C.BENEFICIO" [columnas]="colBeneficios" />
        }
        @case ('papeles') { <app-papeles [auditoriaId]="a.id" /> }
        @case ('mesas') { <app-crud titulo="Mesas de trabajo" ayuda="Ayudas de memoria (Modelo 12-PF). La guía pide una mesa para validar observaciones y hallazgos." ruta="/memorias" nuevo="Agregar mesa" vacio="Aún no hay mesas de trabajo." [fijos]="fijos()" [campos]="C.MEMORIA" [columnas]="colMemorias" /> }
        @case ('calidad') {
          <p class="tenue" style="margin-bottom:1rem;max-width:72ch">Lista inicial basada en la guía. Compárala con el plan de control de calidad de tu contraloría (Anexo 13-PF).</p>
          @for (g of C.CALIDAD; track g.fase) {
            <section class="bloque"><div class="bloque-cab"><h2>{{ g.fase }}</h2></div><ul class="lista">
              @for (i of g.items; track i[0]) { <li><label [for]="'q' + i[0]">{{ i[1] }}</label><select [id]="'q' + i[0]" style="width:150px;flex:none" [disabled]="!s.puedeEditar()" (change)="calidad(i[0], $any($event.target).value)">@for (o of RESP; track o[0]) { <option [value]="o[0]" [selected]="o[0] === (a.datos?.calidad?.[i[0]] ?? '')">{{ o[1] }}</option> }</select></li> }
            </ul></section>
          }
        }
        @case ('informes') { <app-informes [auditoriaId]="a.id" /> }
        @default {
          <div class="dos">
            <section class="bloque">
              <div class="bloque-cab"><div><h2>Paso a paso</h2><p class="tenue">{{ hechos() }} de {{ pasos().length }} listos</p></div></div>
              <ul class="pasos">@for (p of pasos(); track p.texto) { <li [class.hecho]="p.ok"><span class="ms" aria-hidden="true">{{ p.ok ? 'check_circle' : 'radio_button_unchecked' }}</span><div><span class="oculto">{{ p.ok ? 'Listo:' : 'Pendiente:' }}</span>@if (p.ir) { <a [routerLink]="['/auditorias', a.id, p.ir]">{{ p.texto }}</a> } @else { <button type="button" class="enlace" (click)="editar()">{{ p.texto }}</button> }<p class="tenue">{{ p.ayuda }}</p></div></li> }</ul>
            </section>
            <div>
              <section class="bloque">
                <div class="bloque-cab"><h2>Datos generales</h2>@if (s.puedeEditar()) { <button type="button" class="btn" (click)="editar()">Editar</button> }</div>
                <dl class="resultado"><dt>Objetivo</dt><dd>{{ a.objetivo || 'Sin definir' }}</dd><dt>Alcance</dt><dd>{{ a.alcance || 'Sin definir' }}</dd><dt>Equipo</dt><dd>{{ a.equipo || 'Sin asignar' }}</dd><dt>Fechas</dt><dd>{{ fecha(a.inicio) }} a {{ fecha(a.fin) }}</dd></dl>
                @if (s.puedeEditar()) { <p style="margin-top:1.2rem"><button type="button" class="enlace" style="color:var(--mal)" (click)="borrar()">Eliminar auditoría</button></p> }
              </section>
              <section class="bloque">
                <div class="bloque-cab"><div><h2>Plazos</h2><p class="tenue">Se calculan en días hábiles, sin festivos de Colombia.</p></div>@if (s.puedeEditar()) { <button type="button" class="btn" (click)="plazos()">Registrar fechas</button> }</div>
                @if (ev()?.plazos?.length) { <ul class="lista">@for (p of ev().plazos; track p.nombre) { <li><span>{{ p.nombre }}</span><strong class="num">{{ fecha(p.fecha) }}</strong></li> }</ul> } @else { <p class="vacio">Registra cuándo comunicaste el informe preliminar para ver los vencimientos.</p> }
              </section>
            </div>
          </div>
        }
      }
    } @else if (!error()) { <p class="tenue">Cargando…</p> }
  `,
})
export class Detalle {
  readonly id = input.required<string>();
  readonly seccion = input.required<string>();
  private readonly evaluacion = viewChild(Evaluacion);
  readonly puedeSalir = () => !this.evaluacion()?.sucio() || confirm('Hay cambios sin guardar. ¿Quieres salir sin guardarlos?');
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  private readonly router = inject(Router);
  protected readonly C = C; protected readonly TIPOS = C.TIPOS_AUDITORIA; protected readonly fases = Object.entries(C.FASES);
  protected readonly RESP = [['', 'Pendiente'], ['si', 'Cumple'], ['no', 'No cumple'], ['na', 'No aplica']];
  protected readonly fecha = fecha; protected readonly numero = numero; protected readonly tono = tono;
  protected readonly a = signal<any>(null);
  protected readonly sujeto = signal<any>(null);
  protected readonly ev = signal<any>(null);
  protected readonly cuenta = signal<Record<string, any[]>>({});
  protected readonly catalogo = signal<any[]>([]);
  protected readonly error = signal('');
  protected readonly fijos = computed(() => ({ auditoriaId: this.a().id }));
  protected readonly macro = computed(() => (this.a().tipo === 'AFGR' ? {} : { macroproceso: this.a().tipo === 'AD' ? 'desempeno' : 'cumplimiento' }));
  protected readonly camposRiesgo = computed(() => C.riesgo(this.a().tipo, this.catalogo()));
  private readonly nombreEv = computed(() => ({ AFGR: 'Opinión y fenecimiento', AC: 'Concepto', AD: 'Desempeño', AEF: 'Denuncia y pasos' })[this.a()?.tipo as string] ?? '');
  protected readonly pestanas = computed(() => [['resumen', 'Resumen'], ['riesgos', 'Riesgos'], ['criterios', 'Normas'], ['evaluacion', this.nombreEv().split(' ')[0]], ['hallazgos', 'Hallazgos'], ['papeles', 'Papeles de trabajo'], ['mesas', 'Mesas'], ['calidad', 'Calidad'], ['informes', 'Informes']]);
  protected readonly pasos = computed(() => {
    const a = this.a(), ev = this.ev(), n = this.cuenta(), h = n['hallazgos'] ?? [];
    const evaluado = { AFGR: !!ev?.afgr?.fenecimiento, AC: !!ev?.ac?.concepto, AD: ev?.ad?.prioridad != null && !!ev?.ad?.preguntas?.length, AEF: !!a.datos?.aef?.hechos }[a.tipo as 'AFGR'];
    return [
      { texto: 'Define el objetivo y el alcance', ayuda: 'Qué se va a evaluar y hasta dónde llega.', ok: !!(a.objetivo && a.alcance), ir: '' },
      { texto: 'Identifica riesgos y califica controles', ayuda: 'De aquí sale la calificación del control fiscal interno.', ok: !!ev?.cfi?.concepto, ir: 'riesgos' },
      { texto: 'Registra las normas que vas a aplicar', ayuda: 'Son los criterios de los hallazgos.', ok: !!n['fuentes']?.length, ir: 'criterios' },
      { texto: 'Documenta las pruebas en papeles de trabajo', ayuda: 'Cada cambio guarda una versión.', ok: !!n['papeles']?.length, ir: 'papeles' },
      { texto: `Completa ${this.nombreEv().toLowerCase()}`, ayuda: 'La app hace los cálculos con los datos que registres.', ok: evaluado, ir: 'evaluacion' },
      { texto: 'Decide cada observación', ayuda: 'Queda en firme o se desvirtúa después de la respuesta del auditado.', ok: h.length > 0 && h.every((x) => x.estado !== 'observacion'), ir: 'hallazgos' },
      { texto: 'Genera y libera el informe final', ayuda: 'Registra la fecha para calcular los traslados.', ok: !!a.liberado, ir: 'informes' },
    ];
  });
  protected readonly hechos = computed(() => this.pasos().filter((p) => p.ok).length);
  protected readonly colRiesgos = computed<Columna[]>(() => {
    const c = (f: any) => this.ev()?.riesgos?.[f.id];
    return [
      { l: 'Proceso', v: (f) => f.proceso, sub: (f) => [f.descripcion, f.puntoFiscal ? `Riesgo fiscal: ${this.catalogo().find((x) => x.id === f.puntoFiscal)?.texto ?? ''}.` : '', f.fraude ? 'Riesgo de fraude.' : ''].filter(Boolean).join(' ') },
      { l: 'Riesgo inherente', v: (f) => c(f)?.inherente, chip: true },
      { l: 'Diseño del control', v: (f) => c(f)?.disenoNivel ?? 'Sin calificar', chip: true, sub: (f) => f.control || 'Sin control' },
      { l: 'Riesgo combinado', v: (f) => c(f)?.combinado ?? 'Sin calificar', chip: true },
    ];
  });
  protected readonly colFuentes: Columna[] = [{ l: 'Norma', v: (f) => f.norma }, { l: 'Artículo', v: (f) => f.articulo || '-' }, { l: 'Qué exige', v: (f) => f.contenido || '-' }];
  protected readonly colBeneficios: Columna[] = [{ l: 'Descripción', v: (f) => f.descripcion }, { l: 'Tipo', v: (f) => C.TIPOS_BENEFICIO[f.tipo] }, { l: 'Valor', v: (f) => (f.tipo === 'cualificable' ? '-' : `$${f.valor.toLocaleString('es-CO')}`), num: true }];
  protected readonly colMemorias: Columna[] = [{ l: 'Tema', v: (f) => f.tema }, { l: 'Fecha', v: (f) => fecha(f.fecha) }, { l: 'Asistentes', v: (f) => f.asistentes || '-' }, { l: 'Compromisos', v: (f) => f.compromisos || '-' }];

  constructor() {
    this.api.get<any[]>('/riesgos-fiscales').then((l) => this.catalogo.set(l), () => undefined);
    effect(() => { const id = this.id(); untracked(() => void this.cargar(id)); });
    effect(() => { if (this.seccion() === 'resumen') untracked(() => this.a() && void this.contar()); });
  }
  private async cargar(id: string) {
    this.a.set(null); this.error.set('');
    try {
      const a = await this.api.get(`/auditorias/${id}`);
      this.sujeto.set(await this.api.get(`/sujetos/${a.sujetoId}`));
      this.a.set(a);
      await Promise.all([this.evaluar(), this.contar()]);
    } catch (e) { this.error.set(mensaje(e)); }
  }
  protected async evaluar() { try { this.ev.set(await this.api.get(`/auditorias/${this.a().id}/evaluacion`)); } catch (e) { this.dlg.avisar(mensaje(e), true); } }
  private async contar() {
    const r = ['fuentes', 'papeles', 'hallazgos'];
    const l = await Promise.all(r.map((x) => this.api.get<any[]>(`/${x}`, this.fijos()).catch(() => [])));
    this.cuenta.set(Object.fromEntries(r.map((x, i) => [x, l[i]])));
  }
  protected async guardar(d: any) {
    try { this.a.set(await this.api.put(`/auditorias/${this.a().id}`, d)); await this.evaluar(); return true; } catch (e) { this.dlg.avisar(mensaje(e), true); this.a.set({ ...this.a() }); return false; }
  }
  protected readonly guardarDatos = (k: string, v: any) => this.guardar({ datos: { ...this.a().datos, [k]: v } });
  protected calidad(k: string, v: string) { void this.guardarDatos('calidad', { ...this.a().datos?.calidad, [k]: v }); }
  protected async editar() {
    if (!this.s.puedeEditar()) return;
    const r = await this.dlg.formulario({ titulo: 'Datos generales', campos: C.auditoria([{ valor: this.sujeto().id, texto: this.sujeto().nombre }], false), valor: this.a(), guardar: ({ datos, ...v }) => this.api.put(`/auditorias/${this.a().id}`, v) });
    if (r) { this.a.set(r); this.dlg.avisar('Cambios guardados'); }
  }
  protected async plazos() {
    const { comunicado, prorroga, liberado } = this.a();
    const r = await this.dlg.formulario({
      titulo: 'Fechas del informe', valor: { comunicado, prorroga, liberado },
      campos: [{ k: 'comunicado', l: 'Comunicación del informe preliminar', t: 'fecha', ancho: true }, { k: 'prorroga', l: 'Se concedió prórroga', t: 'bool', ancho: true }, { k: 'liberado', l: 'Liberación del informe final', t: 'fecha', ancho: true }],
      guardar: (v) => this.api.put(`/auditorias/${this.a().id}`, v),
    });
    if (r) { this.a.set(r); await this.evaluar(); }
  }
  protected async borrar() {
    const si = await this.dlg.confirmar({ titulo: '¿Eliminar esta auditoría?', texto: 'Solo se puede eliminar si no tiene riesgos, hallazgos, papeles ni otros registros. No se puede deshacer.', boton: 'Eliminar', peligro: true, guardar: () => this.api.borrar(`/auditorias/${this.a().id}`) });
    if (si) void this.router.navigateByUrl('/auditorias');
  }
}
