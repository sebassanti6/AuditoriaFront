import { Component, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Sesion, guardarArchivo } from '../core/api';
import { CONTRATO } from '../core/campos';
import { fecha, mensaje, millones } from '../core/formato';
import { Dialogo } from '../ui/dialogo';
import { Hoja } from '../ui/hoja';
import { Columna, Crud } from '../ui/tabla';

@Component({
  selector: 'app-contratos',
  imports: [Crud, Hoja, RouterLink],
  template: `
    <header class="cab">
      <div><h1>Contratos</h1><p class="tenue">Carga los contratos de una entidad y revisa las señales de riesgo antes de elegir la muestra.</p></div>
      @if (sujetos().length) { <div class="campo"><label for="s">Entidad</label><select id="s" (change)="elegir(+$any($event.target).value)">@for (x of sujetos(); track x.id) { <option [value]="x.id" [selected]="x.id === sujeto()">{{ x.nombre }}</option> }</select></div> }
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (listo() && !sujetos().length) { <section class="bloque"><p class="vacio">Primero registra una entidad. <a routerLink="/sujetos">Ir a riesgo fiscal</a></p></section> }
    @if (d(); as d) {
      @if (d.contratos.length) {
        <div class="dos">
          <section class="bloque">
            <div class="bloque-cab"><div><h2>Señales de riesgo</h2><p class="tenue">Orientan la revisión. Ninguna prueba por sí sola una irregularidad.</p></div><button type="button" class="btn" (click)="verInforme()" [disabled]="armando()">Ver informe</button></div>
            @if (d.alertas.length) {
              <ul class="lista">@for (a of d.alertas; track $index) { <li><div><strong>{{ a.regla }}</strong><p>{{ a.detalle }}</p><p class="tenue">{{ a.contratos.length === 1 ? 'Contrato' : 'Contratos' }} {{ a.contratos.join(', ') }}. Riesgo fiscal por revisar: {{ a.riesgo }}.</p></div><span class="chip" [class.mal]="a.gravedad === 'Alta'" [class.ojo]="a.gravedad === 'Media'">{{ a.gravedad }}</span></li> }</ul>
            } @else { <p class="vacio">No se encontraron señales con las reglas actuales.</p> }
          </section>
          <div>
            <section class="bloque">
              <div class="bloque-cab"><div><h2>Valor por modalidad</h2><p class="tenue">{{ d.contratos.length }} contratos por {{ millones(d.total) }}</p></div></div>
              <ul class="lista">@for (m of d.modalidades; track m.nombre) { <li><div style="flex:1"><div class="fila-btn" style="justify-content:space-between"><span>{{ m.nombre }}</span><span class="num">{{ millones(m.valor) }}</span></div><div class="barra" aria-hidden="true"><span [style.width.%]="d.total ? (m.valor / d.total) * 100 : 0"></span></div></div></li> }</ul>
            </section>
            <section class="bloque">
              <div class="bloque-cab"><div><h2>Tamaño de la muestra</h2><p class="tenue">Fórmula del aplicativo de muestreo (PT 08-PF).</p></div></div>
              <form class="campos" (submit)="$event.preventDefault(); calcular($any($event.target))">
                <div class="campo"><label for="N">Población</label><input id="N" name="poblacion" type="number" min="1" step="1" required [value]="d.contratos.length" /></div>
                <div class="campo"><label for="Z">Confianza</label><select id="Z" name="confianza"><option value="90">90%</option><option value="95" selected>95%</option><option value="99">99%</option></select></div>
                <div class="campo"><label for="P">Éxito esperado (%)</label><input id="P" name="exito" type="number" min="90" max="99" step="any" value="95" required /></div>
                <div class="campo"><label for="E">Error muestral (%)</label><input id="E" name="error" type="number" min="1" max="10" step="any" value="5" required /></div>
                <div class="ancho fila-btn"><button class="btn">Calcular</button><span role="status">@if (muestra()) { <strong>{{ muestra() }}</strong> elementos para revisar }</span></div>
              </form>
            </section>
          </div>
        </div>
      }
    }
    @if (informe(); as i) {
      <section class="bloque no-imprimir"><div class="bloque-cab"><div><h2 id="informe" tabindex="-1">Informe de analítica</h2>@if (s.perfil()?.ia) { <p class="tenue">El asistente puede agregar una lectura de los resultados. Solo recibe totales y tipos de señal, sin nombres ni números de contrato.</p> }</div>
        <div class="fila-btn">@if (s.perfil()?.ia) { <button type="button" class="btn" (click)="verInforme(true)" [disabled]="armando()">{{ armando() ? 'Un momento…' : 'Agregar lectura del asistente' }}</button> }<button type="button" class="btn" (click)="informe.set(null)">Cerrar informe</button></div></div></section>
      <app-hoja [informe]="i" [sufijo]="sujeto()" />
    }
    @if (sujeto()) {
      @for (id of [sujeto()]; track id) {
        <app-crud titulo="Contratos cargados" ruta="/contratos" nuevo="Agregar contrato" vacio="Aún no hay contratos de esta entidad. Importa un archivo CSV o agrégalos a mano." [fijos]="{ sujetoId: id }" [campos]="CONTRATO" [columnas]="columnas" (cambio)="cargar()">
          <button type="button" class="btn" (click)="plantilla()">Descargar plantilla</button>
          @if (s.puedeEditar()) { <button type="button" class="btn" (click)="f.click()" [disabled]="ocupado()">{{ ocupado() ? 'Importando…' : 'Importar CSV' }}</button><input #f type="file" accept=".csv,.txt" hidden (change)="importar(f)" /> }
        </app-crud>
      }
      @if (errores().length) { <div class="nota" role="alert">No se importaron estas filas, o tienen un aviso:<ul>@for (e of errores(); track $index) { <li>{{ e }}</li> }</ul></div> }
    }
  `,
})
export class Contratos {
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  private readonly crud = viewChild(Crud);
  protected readonly CONTRATO = CONTRATO;
  protected readonly millones = millones;
  protected readonly sujetos = signal<any[]>([]);
  protected readonly sujeto = signal(0);
  protected readonly d = signal<any>(null);
  protected readonly listo = signal(false);
  protected readonly error = signal('');
  protected readonly errores = signal<string[]>([]);
  protected readonly ocupado = signal(false);
  protected readonly muestra = signal(0);
  protected readonly informe = signal<any>(null);
  protected readonly armando = signal(false);
  protected readonly columnas: Columna[] = [
    { l: 'Contrato', v: (f) => f.numero, sub: (f) => f.objeto ?? '' },
    { l: 'Contratista', v: (f) => f.contratista },
    { l: 'Modalidad', v: (f) => f.modalidad || '-', sub: (f) => (f.fecha ? fecha(f.fecha) : '') },
    { l: 'Valor', v: (f) => millones(f.valorInicial + f.adiciones), num: true },
    { l: 'Pagado', v: (f) => millones(f.pagado), num: true },
    { l: 'Avance', v: (f) => `${f.avance}%`, num: true },
  ];
  constructor() {
    this.api.get<any[]>('/matriz-riesgo').then((l) => { this.sujetos.set(l); this.listo.set(true); if (l[0]) this.elegir(l[0].id); }, (e) => this.error.set(mensaje(e)));
  }
  protected elegir(id: number) { this.sujeto.set(id); this.d.set(null); this.informe.set(null); this.errores.set([]); this.muestra.set(0); void this.cargar(); }
  protected async verInforme(conAsistente = false) {
    const id = this.sujeto();
    this.armando.set(true);
    try {
      const i = await (conAsistente ? this.api.post(`/ia/analitica/${id}`) : this.api.get(`/analitica/${id}/informe`));
      if (id !== this.sujeto()) return;
      this.informe.set(i);
      setTimeout(() => { const t = document.getElementById('informe'); t?.scrollIntoView(); t?.focus(); });
    } catch (e) { this.dlg.avisar(mensaje(e), true); } finally { this.armando.set(false); }
  }
  protected async cargar() {
    this.informe.set(null);
    const id = this.sujeto();
    try { const d = await this.api.get(`/analitica/${id}`); if (id === this.sujeto()) this.d.set(d); } catch (e) { this.error.set(mensaje(e)); }
  }
  protected plantilla() {
    guardarArchivo(new Blob(['\uFEFFNúmero;Contratista;NIT contratista;Objeto;Modalidad;Valor inicial;Adiciones;Pagado;Avance;Fecha;Supervisor\r\n'], { type: 'text/csv' }), 'plantilla-contratos.csv');
  }
  protected async importar(el: HTMLInputElement) {
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    this.ocupado.set(true);
    this.errores.set([]);
    try {
      // Excel en español suele guardar CSV en Windows-1252.
      const b = await f.arrayBuffer();
      let t: string;
      try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); }
      const r = await this.api.post(`/analitica/${this.sujeto()}/importar`, t, { 'Content-Type': 'text/csv' });
      this.errores.set(r.totalErrores > r.errores.length ? [...r.errores, `Y ${r.totalErrores - r.errores.length} más`] : r.errores);
      this.dlg.avisar(`Contratos nuevos: ${r.nuevos}. Actualizados: ${r.actualizados}`);
      await Promise.all([this.cargar(), this.crud()?.cargar()]);
    } catch (e) { this.dlg.avisar(mensaje(e), true); } finally { this.ocupado.set(false); }
  }
  protected async calcular(f: HTMLFormElement) {
    try { this.muestra.set((await this.api.post('/muestreo', Object.fromEntries(new FormData(f)))).muestra); } catch (e) { this.dlg.avisar(mensaje(e), true); }
  }
}
