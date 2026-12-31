import { Component, inject, signal } from '@angular/core';
import { Api, Sesion } from '../core/api';
import { mensaje } from '../core/formato';

@Component({
  selector: 'app-asistente',
  template: `
    <header class="cab">
      <div><h1>Asistente</h1><p class="tenue">Resuelve dudas sobre la GAT y las normas ISSAI. Puede equivocarse: confirma en el texto oficial antes de usar una respuesta.</p></div>
      @if (mensajes().length) { <button type="button" class="btn" (click)="mensajes.set([]); error.set('')" [disabled]="ocupado()">Nueva conversación</button> }
    </header>
    @if (!s.perfil()?.ia) {
      <section class="bloque"><h2>El asistente no está activado</h2><p>Quien administra el servidor puede activarlo con la opción IA_HABILITADA. El resto de la app funciona sin él.</p></section>
    } @else {
      <div class="chat" aria-live="polite">
        @for (m of mensajes(); track $index) { <div class="msj" [class.yo]="m.rol === 'usuario'">{{ m.texto }}</div> }
        @if (ocupado()) { <p class="tenue">Escribiendo…</p> }
      </div>
      @if (!mensajes().length) { <div class="fila-btn" style="margin-bottom:1.2rem">@for (e of ejemplos; track e) { <button type="button" class="btn" style="white-space:normal;text-align:left" (click)="enviar(e)">{{ e }}</button> }</div> }
      <form class="bloque" (submit)="$event.preventDefault(); enviar(t.value); t.value = ''">
        <div class="campo"><label for="p">Tu pregunta</label><textarea id="p" #t rows="3" maxlength="8000" required></textarea><p class="ayuda">El texto se envía a Anthropic para responder. No incluyas datos personales ni información reservada.</p></div>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button class="btn primario" style="margin-top:.8rem" [disabled]="ocupado()">Preguntar</button>
      </form>
    }
  `,
})
export class Asistente {
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  protected readonly ejemplos = ['¿Qué diferencia hay entre una observación y un hallazgo?', '¿Cuándo una incorrección es generalizada?', '¿Qué debe llevar la causa de un hallazgo?'];
  protected readonly mensajes = signal<{ rol: string; texto: string }[]>([]);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected async enviar(texto: string) {
    texto = texto.trim();
    if (!texto || this.ocupado()) return;
    const antes = this.mensajes();
    this.mensajes.set([...antes, { rol: 'usuario', texto }]);
    this.ocupado.set(true);
    this.error.set('');
    try {
      const r = await this.api.post('/ia/consulta', { mensajes: this.mensajes() });
      this.mensajes.update((m) => [...m, { rol: 'asistente', texto: r.texto }]);
    } catch (e) { this.mensajes.set(antes); this.error.set(`${mensaje(e)}. Tu pregunta fue: "${texto}"`); } finally { this.ocupado.set(false); }
  }
}
