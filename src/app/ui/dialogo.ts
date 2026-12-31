import { Component, ElementRef, Injectable, effect, inject, signal, viewChild } from '@angular/core';
import { mensaje } from '../core/formato';
import { Campo, Campos, faltante } from './campos';

interface Peticion {
  titulo: string;
  texto?: string;
  campos?: Campo[];
  valor?: any;
  boton: string;
  peligro?: boolean;
  lectura?: boolean;
  guardar?: (v: any) => Promise<unknown>;
  cerrar: (r: any) => void;
}

@Injectable({ providedIn: 'root' })
export class Dialogo {
  readonly actual = signal<Peticion | null>(null);
  readonly aviso = signal<{ texto: string; mal: boolean } | null>(null);
  private reloj?: ReturnType<typeof setTimeout>;

  /** Abre un formulario. Se resuelve con lo que devuelva `guardar`, o con null si se cancela. */
  formulario<T = any>(p: { titulo: string; texto?: string; campos: Campo[]; valor?: any; boton?: string; guardar: (v: any) => Promise<T> }): Promise<T | null> {
    return new Promise((cerrar) => this.actual.set({ boton: 'Guardar', ...p, cerrar }));
  }
  ver(titulo: string, campos: Campo[], valor: any) {
    this.actual.set({ titulo, campos, valor, lectura: true, boton: 'Cerrar', cerrar: () => undefined });
  }
  confirmar(p: { titulo: string; texto: string; boton: string; peligro?: boolean; guardar?: () => Promise<unknown> }): Promise<boolean> {
    return new Promise((r) => this.actual.set({ ...p, cerrar: (v) => r(v !== null) }));
  }
  avisar(texto: string, mal = false) {
    clearTimeout(this.reloj);
    this.aviso.set({ texto, mal });
    this.reloj = setTimeout(() => this.aviso.set(null), mal ? 8000 : 3500);
  }
}

@Component({
  selector: 'app-dialogo',
  imports: [Campos],
  template: `
    <dialog #d (cancel)="$event.preventDefault(); cancelar()" aria-labelledby="dlg-t" [class.corto]="!srv.actual()?.campos">
      @if (srv.actual(); as p) {
        <form (submit)="$event.preventDefault(); aceptar(p)" novalidate>
          <header><h2 id="dlg-t">{{ p.titulo }}</h2></header>
          <div class="cuerpo">
            @if (p.texto) { <p>{{ p.texto }}</p> }
            @if (p.campos) { <app-campos [campos]="p.campos" [valor]="valor()" [bloqueado]="ocupado() || !!p.lectura" (cambio)="valor.set($event); cambiado = true" /> }
          </div>
          <footer>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            @if (!p.lectura) { <button type="button" class="btn" (click)="cancelar()" [disabled]="ocupado()">Cancelar</button> }
            <button type="submit" class="btn" [class.primario]="!p.peligro" [class.peligro]="p.peligro" [disabled]="ocupado()">{{ ocupado() ? 'Un momento…' : p.boton }}</button>
          </footer>
        </form>
      }
    </dialog>
    <div class="aviso-zona" role="status">@if (srv.aviso(); as a) { <div class="toast" [class.mal]="a.mal">{{ a.texto }}</div> }</div>
  `,
})
export class DialogoHost {
  protected readonly srv = inject(Dialogo);
  private readonly d = viewChild.required<ElementRef<HTMLDialogElement>>('d');
  protected readonly valor = signal<any>({});
  protected readonly error = signal('');
  protected readonly ocupado = signal(false);
  protected cambiado = false;

  constructor() {
    effect(() => {
      const p = this.srv.actual();
      const el = this.d().nativeElement;
      if (p) {
        this.valor.set({ ...(p.valor ?? {}) });
        this.error.set('');
        this.cambiado = false;
        if (!el.open) el.showModal();
      } else if (el.open) el.close();
    });
  }
  protected cancelar() {
    if (this.ocupado()) return;
    if (this.cambiado && !confirm('Hay cambios sin guardar. ¿Quieres descartarlos?')) return;
    this.terminar(null);
  }
  private terminar(r: unknown) {
    const p = this.srv.actual();
    this.srv.actual.set(null);
    p?.cerrar(r);
  }
  protected async aceptar(p: Peticion) {
    if (this.ocupado()) return;
    if (p.lectura) return this.terminar(null);
    const falta = p.campos && faltante(p.campos, this.valor());
    if (falta) return this.error.set(falta);
    this.ocupado.set(true);
    this.error.set('');
    try {
      const r = p.guardar ? await p.guardar(this.valor()) : true;
      this.terminar(r ?? true);
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
}
