import { Component, inject, input, signal } from '@angular/core';
import { Api } from '../core/api';
import { mensaje } from '../core/formato';
import { Hoja } from '../ui/hoja';

@Component({
  selector: 'app-informes',
  imports: [Hoja],
  template: `
    <section class="bloque no-imprimir">
      <div class="bloque-cab"><div><h2>Informes</h2><p class="tenue">Se arman con lo que ya registraste. Si cambias un dato, vuelve a abrir el informe.</p></div></div>
      <div class="fila-btn">@for (t of tipos; track t[0]) { <button type="button" class="btn" [class.primario]="actual() === t[0]" [attr.aria-pressed]="actual() === t[0]" (click)="ver(t[0])">{{ t[1] }}</button> }</div>
      @if (error()) { <p class="error" role="alert" style="margin-top:.8rem">{{ error() }}</p> }
    </section>
    @if (inf(); as i) { <app-hoja [informe]="i" [sufijo]="auditoriaId()" /> }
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
}
