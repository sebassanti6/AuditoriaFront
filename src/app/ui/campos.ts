import { Component, computed, input, linkedSignal, output } from '@angular/core';

export interface Opcion { valor: string | number; texto: string; }
export interface Campo {
  k: string;
  l: string;
  t: 'texto' | 'largo' | 'num' | 'dinero' | 'fecha' | 'sel' | 'bool' | 'seccion' | 'varios' | 'clave' | 'correo';
  op?: Opcion[];
  /** En 'varios', permite escribir opciones que no están en la lista. */
  libre?: string;
  req?: boolean;
  max?: number;
  ayuda?: string;
  ancho?: boolean;
  si?: (v: any) => unknown;
}

/** Separa una lista guardada con comas, como las marcas o las referencias. */
export const partes = (s: unknown): string[] => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);

let serie = 0;

/** Dibuja una lista de campos sobre un objeto y avisa cada cambio con el objeto completo. */
@Component({
  selector: 'app-campos',
  host: { class: 'campos' },
  template: `
    @for (c of visibles(); track c.k) {
      @if (c.t === 'seccion') {
        <div class="seccion ancho"><h3>{{ c.l }}</h3>@if (c.ayuda) { <p class="tenue">{{ c.ayuda }}</p> }</div>
      } @else if (c.t === 'bool') {
        <label class="marca"><input type="checkbox" [checked]="!!v()[c.k]" [disabled]="bloqueado()" (change)="poner(c.k, $any($event.target).checked)" /><span>{{ c.l }}</span></label>
      } @else if (c.t === 'varios') {
        <fieldset class="campo ancho varios"><legend>{{ c.l }}</legend>
          @if (c.ayuda) { <p class="ayuda">{{ c.ayuda }}</p> }
          @for (o of c.op; track o.valor) { <label class="marca"><input type="checkbox" [checked]="partes(v()[c.k]).includes($any(o.valor))" [disabled]="bloqueado()" (change)="alternar(c, $any(o.valor), $any($event.target).checked)" /><span>{{ o.texto }}</span></label> }
          @if (c.libre) { <label [for]="id + c.k">{{ c.libre }}</label><input [id]="id + c.k" type="text" autocomplete="off" [value]="otras(c)" [disabled]="bloqueado()" (change)="ponerOtras(c, $any($event.target).value)" /> }
        </fieldset>
      } @else {
        <div class="campo" [class.ancho]="c.ancho || c.t === 'largo'">
          <label [for]="id + c.k">{{ c.l }}@if (c.req) { <span class="req">(obligatorio)</span> }</label>
          @switch (c.t) {
            @case ('largo') {
              <textarea [id]="id + c.k" rows="3" maxlength="15000" [value]="v()[c.k] ?? ''" [disabled]="bloqueado()" [attr.aria-describedby]="c.ayuda ? id + c.k + 'a' : null" (input)="poner(c.k, $any($event.target).value)"></textarea>
            }
            @case ('sel') {
              <select [id]="id + c.k" [disabled]="bloqueado()" [attr.aria-describedby]="c.ayuda ? id + c.k + 'a' : null" (change)="elegir(c, $any($event.target).value)">
                <option value="" [selected]="vacio(c)">Elegir…</option>
                @for (o of opciones(c); track o.valor) { <option [value]="o.valor" [selected]="o.valor === v()[c.k]">{{ o.texto }}</option> }
              </select>
            }
            @case ('dinero') {
              <input [id]="id + c.k" inputmode="numeric" autocomplete="off" placeholder="$" [value]="dinero(v()[c.k])" [disabled]="bloqueado()" [attr.aria-describedby]="c.ayuda ? id + c.k + 'a' : null" (input)="escribirDinero(c.k, $any($event.target))" />
            }
            @case ('num') {
              <input [id]="id + c.k" type="number" step="any" min="0" [max]="c.max ?? null" [value]="v()[c.k] || (v()[c.k] === 0 && c.max === 100 ? 0 : '')" [disabled]="bloqueado()" [attr.aria-describedby]="c.ayuda ? id + c.k + 'a' : null" (input)="poner(c.k, $any($event.target).value === '' ? null : +$any($event.target).value)" />
            }
            @default {
              <input [id]="id + c.k" [type]="TIPO[c.t]" [attr.autocomplete]="c.t === 'clave' ? 'new-password' : 'off'" [value]="v()[c.k] ?? ''" [disabled]="bloqueado()" [attr.aria-describedby]="c.ayuda ? id + c.k + 'a' : null" (input)="poner(c.k, $any($event.target).value)" />
            }
          }
          @if (c.ayuda) { <p class="ayuda" [id]="id + c.k + 'a'">{{ c.ayuda }}</p> }
        </div>
      }
    }
  `,
})
export class Campos {
  readonly campos = input.required<Campo[]>();
  readonly valor = input.required<any>();
  readonly bloqueado = input(false);
  /** Copia local: dos cambios seguidos, como los del autocompletado, no se pisan. */
  protected readonly v = linkedSignal<any>(() => this.valor() ?? {});
  readonly cambio = output<any>();
  protected readonly id = `c${++serie}-`;
  protected readonly TIPO: Record<string, string> = { texto: 'text', fecha: 'date', clave: 'password', correo: 'email' };
  protected readonly visibles = computed(() => this.campos().filter((c) => !c.si || c.si(this.v())));

  protected vacio(c: Campo) {
    const v = this.v()[c.k];
    return v === undefined || v === null || v === '' || v === 0;
  }
  /** Conserva un valor guardado que ya no está en la lista, como una modalidad que llegó por CSV. */
  protected opciones(c: Campo): Opcion[] {
    const v = this.v()[c.k];
    return this.vacio(c) || c.op!.some((o) => o.valor === v) ? c.op! : [...c.op!, { valor: v, texto: String(v) }];
  }
  protected readonly partes = partes;
  private deLista(c: Campo) { return partes(this.v()[c.k]).filter((x) => c.op!.some((o) => o.valor === x)); }
  protected otras(c: Campo) { return partes(this.v()[c.k]).filter((x) => !c.op!.some((o) => o.valor === x)).join(', '); }
  protected alternar(c: Campo, valor: string, si: boolean) {
    const l = partes(this.v()[c.k]).filter((x) => x !== valor);
    this.poner(c.k, (si ? [...l, valor] : l).join(', '));
  }
  protected ponerOtras(c: Campo, texto: string) { this.poner(c.k, [...new Set([...this.deLista(c), ...partes(texto)])].join(', ')); }
  protected poner(k: string, v: unknown) {
    this.v.set({ ...this.v(), [k]: v });
    this.cambio.emit(this.v());
  }
  protected elegir(c: Campo, v: string) {
    this.poner(c.k, this.opciones(c).find((o) => String(o.valor) === v)?.valor ?? (typeof c.op?.[0]?.valor === 'number' ? 0 : ''));
  }
  protected dinero(v: unknown) {
    return Number(v) ? `$${Math.round(Number(v)).toLocaleString('es-CO')}` : '';
  }
  protected escribirDinero(k: string, el: HTMLInputElement) {
    const antes = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, '').length;
    const n = Number(el.value.replace(/\D/g, '').slice(0, 15)) || 0;
    el.value = this.dinero(n);
    // Mantiene el cursor junto a la misma cifra al agregar puntos.
    let pos = 0;
    for (let vistos = 0; pos < el.value.length && vistos < antes; pos++) if (/\d/.test(el.value[pos])) vistos++;
    el.setSelectionRange(pos || el.value.length, pos || el.value.length);
    this.poner(k, n);
  }
}
/** Primer campo obligatorio sin llenar, o null. */
export function faltante(campos: Campo[], v: any): string | null {
  const c = campos.find((x) => x.req && (!x.si || x.si(v)) && (v[x.k] === undefined || v[x.k] === null || v[x.k] === '' || v[x.k] === 0 || (typeof v[x.k] === 'string' && !v[x.k].trim())));
  return c ? `Falta: ${c.l}` : null;
}
