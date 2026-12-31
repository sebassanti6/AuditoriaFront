import { Component, inject, input, signal } from '@angular/core';
import { Api, guardarArchivo } from '../core/api';
import { mensaje } from '../core/formato';

const escapar = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

@Component({
  selector: 'app-informes',
  template: `
    <section class="bloque no-imprimir">
      <div class="bloque-cab"><div><h2>Informes</h2><p class="tenue">Se arman con lo que ya registraste. Si cambias un dato, vuelve a abrir el informe.</p></div></div>
      <div class="fila-btn">@for (t of tipos; track t[0]) { <button type="button" class="btn" [class.primario]="actual() === t[0]" [attr.aria-pressed]="actual() === t[0]" (click)="ver(t[0])">{{ t[1] }}</button> }</div>
      @if (error()) { <p class="error" role="alert" style="margin-top:.8rem">{{ error() }}</p> }
      @if (inf()?.avisos?.length) { <div class="nota">Revisa antes de enviarlo:<ul>@for (a of inf().avisos; track a) { <li>{{ a }}</li> }</ul></div> }
      @if (inf()) { <div class="fila-btn" style="margin-top:1rem"><button type="button" class="btn" (click)="imprimir()">Imprimir o guardar en PDF</button><button type="button" class="btn" (click)="word()">Descargar para Word</button></div> }
    </section>
    @if (inf(); as i) {
      <article class="hoja">
        <h1>{{ i.titulo }}</h1>
        <table><tbody>@for (e of i.encabezado; track e[0]) { <tr><th scope="row">{{ e[0] }}</th><td>{{ e[1] }}</td></tr> }</tbody></table>
        @for (s of i.secciones; track $index) {
          @if (s.nivel === 3) { <h3>{{ s.titulo }}</h3> } @else { <h2>{{ s.titulo }}</h2> }
          @for (p of s.parrafos ?? []; track $index) { <p>{{ p }}</p> }
          @if (s.tabla) { <table><thead><tr>@for (c of s.tabla.columnas; track c) { <th>{{ c }}</th> }</tr></thead><tbody>@for (f of s.tabla.filas; track $index) { <tr>@for (c of f; track $index) { <td>{{ c }}</td> }</tr> }</tbody></table> }
        }
        <p class="pie">{{ i.modelo ? 'Estructura de referencia: ' + i.modelo + ', GAT 4.0. ' : '' }}{{ i.nota }}</p>
      </article>
    }
  `,
})
export class Informes {
  readonly auditoriaId = input.required<number>();
  private readonly api = inject(Api);
  protected readonly tipos = [['preliminar', 'Informe preliminar'], ['carta', 'Carta de observaciones'], ['final', 'Informe final'], ['traslado', 'Traslado de hallazgos fiscales']];
  protected readonly actual = signal('');
  protected readonly inf = signal<any>(null);
  protected readonly error = signal('');
  protected async ver(t: string) {
    this.actual.set(t); this.error.set('');
    try { const i = await this.api.get(`/auditorias/${this.auditoriaId()}/informe/${t}`); if (this.actual() === t) this.inf.set(i); } catch (e) { this.inf.set(null); this.error.set(mensaje(e)); }
  }
  protected imprimir() { window.print(); }
  protected word() {
    const i = this.inf();
    const tabla = (cab: string[], filas: string[][]) => `<table border="1" cellspacing="0" cellpadding="5" width="100%">${cab.length ? `<tr>${cab.map((c) => `<th align="left">${escapar(c)}</th>`).join('')}</tr>` : ''}${filas.map((f) => `<tr>${f.map((c) => `<td>${escapar(c)}</td>`).join('')}</tr>`).join('')}</table>`;
    const cuerpo = i.secciones.map((s: any) => `<h${s.nivel ?? 2}>${escapar(s.titulo)}</h${s.nivel ?? 2}>${(s.parrafos ?? []).map((p: string) => `<p>${escapar(p).replace(/\n/g, '<br>')}</p>`).join('')}${s.tabla ? tabla(s.tabla.columnas, s.tabla.filas) : ''}`).join('');
    const html = `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${escapar(i.titulo)}</title><style>body{font-family:Arial;font-size:11pt}h1{font-size:16pt;text-align:center}h2{font-size:13pt}h3{font-size:11pt}</style></head><body><h1>${escapar(i.titulo)}</h1>${tabla([], i.encabezado)}${cuerpo}<p><small>${escapar(i.nota)}</small></p></body></html>`;
    guardarArchivo(new Blob(['\uFEFF' + html], { type: 'application/msword' }), `${i.titulo.toLowerCase().replace(/\s+/g, '-')}-${this.auditoriaId()}.doc`);
  }
}
