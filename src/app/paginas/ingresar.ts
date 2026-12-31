import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api, Sesion } from '../core/api';
import { TIPOS_ORG } from '../core/campos';
import { mensaje } from '../core/formato';

@Component({
  selector: 'app-ingresar',
  template: `
    <main class="ingreso">
      <section class="ingreso-texto">
        <p class="logo">Motor GAT</p>
        <h1>La auditoría territorial, de la planeación al informe</h1>
        <p>Organiza riesgos, papeles de trabajo, hallazgos e informes con la metodología de la GAT 4.0.</p>
        <p class="tenue">Es una herramienta de apoyo técnico. No ejerce control fiscal ni reemplaza el pronunciamiento de la contraloría.</p>
      </section>
      <section class="ingreso-forma">
        <h2>{{ nueva() ? 'Crear cuenta' : 'Ingresar' }}</h2>
        <form (submit)="$event.preventDefault(); enviar($any($event.target))">
          @if (nueva()) {
            <div class="campo"><label for="org">Organización</label><input id="org" name="organizacion" required maxlength="200" autocomplete="organization" /></div>
            <div class="campo"><label for="tipo">Tipo</label><select id="tipo" name="tipo" required>@for (t of tipos; track t.valor) { <option [value]="t.valor">{{ t.texto }}</option> }</select></div>
            <div class="campo"><label for="nom">Tu nombre</label><input id="nom" name="nombre" required maxlength="200" autocomplete="name" /></div>
          }
          <div class="campo"><label for="correo">Correo</label><input id="correo" name="correo" type="email" required autocomplete="username" /></div>
          <div class="campo">
            <label for="clave">Contraseña</label>
            <input id="clave" name="clave" type="password" required [attr.minlength]="nueva() ? 10 : null" [autocomplete]="nueva() ? 'new-password' : 'current-password'" />
            @if (nueva()) { <p class="ayuda">Mínimo 10 caracteres.</p> }
          </div>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button class="btn primario grande" [disabled]="ocupado()">{{ ocupado() ? 'Un momento…' : nueva() ? 'Crear cuenta' : 'Ingresar' }}</button>
        </form>
        <p>{{ nueva() ? '¿Ya tienes cuenta?' : '¿Primera vez aquí?' }} <button type="button" class="enlace" (click)="nueva.set(!nueva()); error.set('')">{{ nueva() ? 'Ingresar' : 'Crear cuenta' }}</button></p>
        @if (demo()) {
          <div class="demo"><p>Explora la app con datos ficticios, sin registrarte.</p><button type="button" class="btn" (click)="probar()" [disabled]="ocupado()">Probar la demostración</button></div>
        }
      </section>
    </main>
  `,
})
export class Ingresar {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  protected readonly tipos = TIPOS_ORG;
  protected readonly nueva = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly demo = signal(false);

  constructor() {
    if (this.sesion.token()) this.api.get('/auth/yo').then(() => this.router.navigateByUrl('/tablero'), () => undefined);
    this.api.get('/auth/opciones').then((o) => this.demo.set(o.demo), (e) => this.error.set(mensaje(e)));
  }
  protected enviar(f: HTMLFormElement) {
    return this.entrar(this.nueva() ? '/auth/registro' : '/auth/ingreso', Object.fromEntries(new FormData(f)));
  }
  protected probar() { return this.entrar('/auth/demo', {}); }
  private async entrar(ruta: string, datos: object) {
    this.ocupado.set(true);
    this.error.set('');
    try {
      this.sesion.abrir(await this.api.post(ruta, datos));
      await this.router.navigateByUrl('/tablero');
    } catch (e) { this.error.set(mensaje(e)); } finally { this.ocupado.set(false); }
  }
}
