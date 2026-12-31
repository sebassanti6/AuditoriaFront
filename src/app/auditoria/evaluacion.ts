import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Sesion } from '../core/api';
import * as C from '../core/campos';
import { numero, pesos, tono } from '../core/formato';
import { Campos } from '../ui/campos';
import { Dialogo } from '../ui/dialogo';
import { Columna, Tabla } from '../ui/tabla';

const FALTA: Record<string, string> = { opinionAnterior: 'opinión anterior', cfiAnterior: 'control fiscal interno anterior', fenecimientoAnterior: 'cuenta anterior', disenoControl: 'calificar controles', riesgoCombinado: 'calificar riesgos' };

/** Datos y resultado propios de cada tipo de auditoría. Los cálculos los hace el servidor. */
@Component({
  selector: 'app-evaluacion',
  imports: [Campos, Tabla],
  template: `
    @let a = auditoria();
    <div class="dos">
      <section class="bloque">
        <form (submit)="$event.preventDefault(); enviar()">
          <div class="bloque-cab"><h2>{{ TITULO[a.tipo] }}</h2></div>
          <app-campos [campos]="CAMPOS[a.tipo]" [valor]="valor()" [bloqueado]="!s.puedeEditar()" (cambio)="valor.set($event); sucio.set(true)" />
          @if (a.tipo === 'AD') { <h3 style="margin:1.4rem 0 .8rem">Prioridad del tema</h3><app-campos [campos]="C.AD_CRITERIOS" [valor]="valor().criterios ?? {}" [bloqueado]="!s.puedeEditar()" (cambio)="valor.set({ ...valor(), criterios: $event }); sucio.set(true)" /> }
          @if (a.tipo === 'AEF') {
            <h3 style="margin:1.4rem 0 .5rem">Pasos</h3><p class="tenue">Anota la fecha en que terminaste cada uno.</p>
            <ul class="lista" style="margin-top:.8rem">@for (p of C.PASOS_AEF; track p[0]) { <li><label [for]="'p' + p[0]">{{ p[1] }}</label><input type="date" [id]="'p' + p[0]" style="width:170px;flex:none" [disabled]="!s.puedeEditar()" [value]="valor().pasos?.[p[0]] ?? ''" (input)="paso(p[0], $any($event.target).value)" /></li> }</ul>
          }
          @if (s.puedeEditar()) { <div class="fila-btn" style="margin-top:1.3rem"><button class="btn primario" [disabled]="ocupado()">Guardar y calcular</button>@if (sucio()) { <span class="tenue" role="status">Hay cambios sin guardar</span> }</div> }
        </form>
      </section>

      <section class="bloque">
        <div class="bloque-cab"><div><h2>Resultado</h2>@if (a.tipo !== 'AEF') { <p class="tenue">Propuesta calculada con la GAT 4.0. La decisión es del equipo auditor.</p> }</div></div>
        @if (a.tipo === 'AFGR' && ev()?.afgr; as _) {
          @let r = ev().afgr;
          @if (r.fenecimiento) { <p class="veredicto {{ tono(r.fenecimiento) }}">{{ r.fenecimiento === 'Fenece' ? 'La cuenta fenece' : 'La cuenta no fenece' }}</p>@if (r.preliminar) { <p class="tenue">Puede cambiar: hay observaciones sin decidir.</p> } }
          @if (r.pendientes.length) { <div class="nota">Para obtener el resultado falta:<ul>@for (p of r.pendientes; track p) { <li>{{ p }}</li> }</ul></div> }
          <dl class="resultado">
            <dt>Opinión sobre los estados financieros</dt><dd>@if (r.opinionFinanciera) { <span class="chip {{ tono(r.opinionFinanciera.opinion) }}">{{ r.opinionFinanciera.opinion }}</span> <span class="tenue">{{ numero(r.opinionFinanciera.veces) }} veces la materialidad</span> } @else { Pendiente }</dd>
            <dt>Gestión presupuestal</dt><dd>@if (r.conceptoPresupuestal) { <span class="chip {{ tono(r.conceptoPresupuestal) }}">{{ r.conceptoPresupuestal }}</span> <span class="tenue">{{ numero(r.vecesPresupuestal) }} veces la materialidad</span> } @else { Pendiente }</dd>
            <dt>Gestión y resultados</dt><dd>@if (r.gestion) { <span class="chip {{ tono(r.gestion.concepto) }}">{{ r.gestion.concepto }}</span> <span class="tenue">{{ numero(r.gestion.puntaje) }}%</span> } @else { Pendiente }</dd>
            <dt>Concepto consolidado</dt><dd>@if (r.consolidado) { <span class="chip {{ tono(r.consolidado) }}">{{ r.consolidado }}</span> } @else { Pendiente }</dd>
          </dl>
          @for (m of [{ t: 'Materialidad, estados financieros', v: r.materialidadFinanciera, e: r.efectosFinancieros }, { t: 'Materialidad, presupuesto', v: r.materialidadPresupuestal, e: r.efectosPresupuestales }]; track m.t) {
            <h3 style="margin-top:1.4rem">{{ m.t }}</h3>
            <dl class="resultado">
              <dt>De planeación</dt><dd>{{ m.v.planeacion === null ? 'Pendiente' : pesos(m.v.planeacion) }}@if (m.v.porcentaje) { <span class="tenue">&nbsp;({{ numero(m.v.porcentaje) }}% de la base)</span> }</dd>
              <dt>De ejecución</dt><dd>{{ m.v.ejecucion === null ? 'Pendiente' : pesos(m.v.ejecucion) }}</dd>
              <dt>Incorrecciones e imposibilidades</dt><dd>{{ pesos(m.e.incorrecciones + m.e.imposibilidades) }}</dd>
            </dl>
            @if (!m.v.planeacion && m.v.faltan.length) { <p class="tenue" style="margin-top:.5rem">Falta: {{ faltan(m.v.faltan) }}.</p> }
          }
        } @else if (a.tipo === 'AC' && ev()?.ac) {
          @let r = ev().ac;
          @if (r.concepto) { <p class="veredicto {{ tono(r.concepto) }}">{{ r.concepto }}</p>@if (a.fase === 'planeacion' || a.fase === 'ejecucion') { <p class="tenue">Provisional: la auditoría sigue en curso y solo cuenta los hallazgos registrados hasta hoy.</p> } } @else { <div class="nota">Escribe el valor de la materia para calcular la materialidad.</div> }
          <dl class="resultado"><dt>Materialidad</dt><dd>{{ r.material === null ? 'Pendiente' : pesos(r.material) }} <span class="tenue">({{ numero(r.porcentaje) }}%)</span></dd><dt>Suma de los incumplimientos</dt><dd>{{ pesos(r.suma) }}</dd><dt>Materiales por su valor</dt><dd>{{ r.cuantitativos }}</dd><dt>Materiales por su naturaleza</dt><dd>{{ r.cualitativos }}</dd></dl>
        } @else if (a.tipo === 'AD' && ev()?.ad) {
          @let r = ev().ad;
          @if (r.prioridad !== null) { <p class="veredicto">{{ numero(r.prioridad) }} de 100</p><p class="tenue">Prioridad del tema. Los seis criterios pesan igual.</p> } @else { <div class="nota">Calificaste {{ r.calificados }} de 6 criterios. Completa los demás para ver la prioridad.</div> }
        } @else if (a.tipo === 'AEF') {
          <p class="veredicto">{{ pasosListos() }} de {{ C.PASOS_AEF.length }} pasos</p>
          @if (dias() !== null) { <p>{{ dias() === 1 ? 'Ha pasado 1 día' : 'Han pasado ' + dias() + ' días' }} desde el radicado.</p> }
        }
      </section>
    </div>
    @if (a.tipo === 'AD') {
      <section class="bloque">
        <div class="bloque-cab"><div><h2>Preguntas de auditoría</h2><p class="tenue">Cada pregunta con su criterio, fuente y método (PT 02-AD).</p></div>@if (s.puedeEditar()) { <button type="button" class="btn primario" (click)="pregunta()">Agregar pregunta</button> }</div>
        @if (preguntas().length) { <app-tabla [filas]="preguntas()" [columnas]="colPreguntas" [acciones]="s.puedeEditar()" (editar)="pregunta($event)" (borrar)="borrar($event)" /> } @else { <p class="vacio">Aún no hay preguntas.</p> }
      </section>
    }
  `,
})
export class Evaluacion {
  readonly auditoria = input.required<any>();
  readonly ev = input.required<any>();
  readonly guardar = input.required<(k: string, v: any) => Promise<boolean>>();
  protected readonly s = inject(Sesion);
  private readonly dlg = inject(Dialogo);
  protected readonly C = C; protected readonly numero = numero; protected readonly pesos = pesos; protected readonly tono = tono;
  protected readonly TITULO: Record<string, string> = { AFGR: 'Datos para la opinión', AC: 'Datos para el concepto', AD: 'Tema y enfoque', AEF: 'Denuncia o alerta' };
  protected readonly CAMPOS: Record<string, any[]> = { AFGR: C.AFGR, AC: C.AC, AD: C.AD_GENERAL, AEF: C.AEF };
  private readonly clave = computed(() => this.auditoria().tipo.toLowerCase() as string);
  protected readonly valor = linkedSignal<any>(() => this.auditoria().datos?.[this.clave()] ?? {});
  readonly sucio = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly faltan = (l: string[]) => l.map((x) => FALTA[x]).join(', ');
  protected readonly pasosListos = computed(() => C.PASOS_AEF.filter((p) => this.valor().pasos?.[p[0]]).length);
  protected readonly dias = computed(() => { const f = this.valor().fechaRadicado; return f ? Math.max(0, Math.floor((Date.now() - Date.parse(`${f}T00:00:00`)) / 86_400_000)) : null; });
  protected readonly preguntas = computed<any[]>(() => (this.auditoria().datos?.ad?.preguntas ?? []).map((p: any, id: number) => ({ ...p, id })));
  protected readonly colPreguntas: Columna[] = [
    { l: 'Pregunta', v: (f) => f.pregunta }, { l: 'Criterio', v: (f) => f.criterio || '-' }, { l: 'Método', v: (f) => f.metodo || '-' },
    { l: 'CREMA', v: (f) => `${Object.values(f.crema ?? {}).filter(Boolean).length} de 5`, num: true }, { l: 'Conclusión', v: (f) => f.conclusion || 'Pendiente' },
  ];
  protected paso(k: string, v: string) { this.valor.set({ ...this.valor(), pasos: { ...this.valor().pasos, [k]: v } }); this.sucio.set(true); }
  protected async enviar() {
    this.ocupado.set(true);
    if (await this.guardar()(this.clave(), this.valor())) { this.sucio.set(false); this.dlg.avisar('Guardado'); }
    this.ocupado.set(false);
  }
  private async lista(preguntas: any[]) {
    const ok = await this.guardar()('ad', { ...this.valor(), preguntas: preguntas.map(({ id, ...p }) => p) });
    if (!ok) throw new Error('No se pudo guardar');
    this.sucio.set(false);
    return true;
  }
  protected pregunta(f?: any) {
    const CREMA = ['claro', 'relevante', 'economico', 'medible', 'adecuado'];
    return this.dlg.formulario({
      titulo: f ? 'Editar pregunta' : 'Agregar pregunta', campos: C.AD_PREGUNTA, valor: f ? { ...f, ...f.crema } : {},
      guardar: (v) => {
        const p = { pregunta: v.pregunta, criterio: v.criterio, fuente: v.fuente, metodo: v.metodo, conclusion: v.conclusion, crema: Object.fromEntries(CREMA.map((k) => [k, !!v[k]])) };
        return this.lista(f ? this.preguntas().map((x) => (x.id === f.id ? p : x)) : [...this.preguntas(), p]);
      },
    });
  }
  protected borrar(f: any) {
    return this.dlg.confirmar({ titulo: '¿Eliminar esta pregunta?', texto: f.pregunta, boton: 'Eliminar', peligro: true, guardar: () => this.lista(this.preguntas().filter((x) => x.id !== f.id)) });
  }
}
