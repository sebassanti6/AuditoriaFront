import { Component, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { actividad } from '../core/campos';
import { fecha } from '../core/formato';
import { Campo } from '../ui/campos';
import { Columna, Crud } from '../ui/tabla';

@Component({
  selector: 'app-cronograma',
  imports: [Crud],
  template: `
    <header class="cab"><div><h1>Cronograma</h1><p class="tenue">Actividades del plan de vigilancia y de cada auditoría (Modelo 09-PF).</p></div></header>
    @if (campos(); as c) { <app-crud titulo="Actividades" ruta="/actividades" nuevo="Agregar actividad" vacio="Aún no hay actividades. Agrega la primera con su fecha y responsable." [campos]="c" [columnas]="columnas" /> }
  `,
})
export class Cronograma {
  protected readonly campos = signal<Campo[] | null>(null);
  private nombres = new Map<number, string>();
  private readonly hoy = new Date().toLocaleDateString('en-CA');
  private estado = (f: any) => (f.avance >= 100 ? 'Terminada' : f.fin < this.hoy ? 'Atrasada' : f.inicio > this.hoy ? 'Por iniciar' : 'En curso');
  protected readonly columnas: Columna[] = [
    { l: 'Actividad', v: (f) => f.nombre, sub: (f) => this.nombres.get(f.auditoriaId) ?? '' },
    { l: 'Responsable', v: (f) => f.responsable || '-' },
    { l: 'Inicio', v: (f) => fecha(f.inicio) },
    { l: 'Fin', v: (f) => fecha(f.fin) },
    { l: 'Avance', v: (f) => `${f.avance}%`, num: true },
    { l: 'Estado', v: this.estado, chip: true, tono: (f) => (this.estado(f) === 'Terminada' ? 'bien' : this.estado(f) === 'Atrasada' ? 'mal' : '') },
  ];
  constructor() {
    inject(Api).get<any[]>('/auditorias').catch(() => []).then((a) => {
      this.nombres = new Map(a.map((x) => [x.id, x.codigo]));
      this.campos.set(actividad(a.map((x) => ({ valor: x.id, texto: x.codigo }))));
    });
  }
}
