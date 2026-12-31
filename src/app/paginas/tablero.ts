import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Sesion } from '../core/api';
import { FASES } from '../core/campos';
import { fecha, mensaje, millones, numero, tono } from '../core/formato';

@Component({
  selector: 'app-tablero',
  imports: [RouterLink],
  template: `
    <header class="cab"><div><h1>Inicio</h1><p class="tenue">Lo que vence pronto y cómo van las auditorías.</p></div></header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (d(); as d) {
      @if (!d.sujetos) {
        <section class="bloque">
          <h2>Empieza en tres pasos</h2>
          <ul class="pasos">
            <li><span class="ms" aria-hidden="true">counter_1</span><div><a routerLink="/sujetos">Registra las entidades que vas a auditar</a><p class="tenue">Califica su riesgo para saber cuál va primero.</p></div></li>
            <li><span class="ms" aria-hidden="true">counter_2</span><div><a routerLink="/auditorias">Crea una auditoría</a><p class="tenue">Cada tipo trae sus propios pasos.</p></div></li>
            <li><span class="ms" aria-hidden="true">counter_3</span><div><a routerLink="/mejoramiento">Haz seguimiento al plan de mejoramiento</a><p class="tenue">Cuando haya hallazgos.</p></div></li>
          </ul>
        </section>
      } @else {
        <dl class="cifras">
          <div><dt>Cuentas fenecidas</dt><dd><div class="cifra">{{ d.fenecimiento ? d.fenecimiento.porcentaje + '%' : 'Sin dato' }}</div><span class="tenue">{{ d.fenecimiento ? 'de ' + d.fenecimiento.evaluadas + (d.fenecimiento.evaluadas === 1 ? ' cuenta evaluada' : ' cuentas evaluadas') : 'Ninguna cuenta evaluada' }}</span></dd></div>
          <div><dt>Control fiscal interno</dt><dd><div class="cifra">{{ d.cfi ? numero(d.cfi.puntaje) : 'Sin dato' }}</div>@if (d.cfi) { <span class="chip {{ tono(d.cfi.concepto) }}">{{ d.cfi.concepto }}</span> } @else { <span class="tenue">Faltan controles por calificar</span> }</dd></div>
          <div><dt>Hallazgos fiscales</dt><dd><div class="cifra">{{ millones(d.hallazgos.cuantia) }}</div><span class="tenue">{{ d.hallazgos.fiscal }} con incidencia fiscal</span></dd></div>
          <div><dt>Beneficios del control</dt><dd><div class="cifra">{{ millones(d.beneficios.valor) }}</div><span class="tenue">y {{ d.beneficios.cualificables }} sin valor en pesos</span></dd></div>
        </dl>
        <div class="dos">
          <section class="bloque">
            <div class="bloque-cab"><h2>Pendientes de los próximos 15 días</h2></div>
            @if (d.alertas.length) {
              <ul class="lista">@for (a of d.alertas; track $index) {
                <li><div><a [routerLink]="a.ruta">{{ a.texto }}</a><p class="tenue">{{ a.detalle }}</p></div><div class="num">{{ fecha(a.fecha) }}<br />@if (a.vencida) { <span class="chip mal">Vencido</span> }</div></li>
              }</ul>
            } @else { <p class="vacio">No hay nada por vencer.</p> }
          </section>
          <div>
            <section class="bloque">
              <div class="bloque-cab"><h2>Auditorías por fase</h2></div>
              <ul class="lista">@for (f of d.fases; track f.fase) { <li><span>{{ FASES[f.fase] }}</span><strong class="num">{{ f.n }}</strong></li> }</ul>
            </section>
            <section class="bloque">
              <div class="bloque-cab"><h2>Observaciones y hallazgos</h2></div>
              <ul class="lista">
                <li><span>Vigentes</span><strong class="num">{{ d.hallazgos.total }}</strong></li><li><span>En firme</span><strong class="num">{{ d.hallazgos.enFirme }}</strong></li>
                <li><span>Con incidencia disciplinaria</span><strong class="num">{{ d.hallazgos.disciplinario }}</strong></li><li><span>Con incidencia penal</span><strong class="num">{{ d.hallazgos.penal }}</strong></li>
              </ul>
            </section>
          </div>
        </div>
        @if (d.sinCalificar) { <p>{{ d.sinCalificar === 1 ? 'Falta calificar el riesgo de 1 entidad.' : 'Falta calificar el riesgo de ' + d.sinCalificar + ' entidades.' }} <a routerLink="/sujetos">Ir a riesgo fiscal</a></p> }
      }
    } @else if (!error()) { <p class="tenue">Cargando…</p> }
  `,
})
export class Tablero {
  protected readonly s = inject(Sesion);
  protected readonly d = signal<any>(null);
  protected readonly error = signal('');
  protected readonly FASES = FASES;
  protected readonly fecha = fecha; protected readonly millones = millones; protected readonly numero = numero; protected readonly tono = tono;
  constructor() { inject(Api).get('/tablero').then((d) => this.d.set(d), (e) => this.error.set(mensaje(e))); }
}
