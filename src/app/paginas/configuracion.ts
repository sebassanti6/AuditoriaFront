import { Component, computed, inject, signal } from '@angular/core';
import { Api, Sesion } from '../core/api';
import { ROLES } from '../core/campos';
import { fechaHora, mensaje, numero } from '../core/formato';
import { Dialogo } from '../ui/dialogo';
import { Columna, Tabla } from '../ui/tabla';

@Component({
  selector: 'app-configuracion',
  imports: [Tabla],
  template: `
    <header class="cab"><div><h1>Configuración</h1><p class="tenue">Reglas de cálculo, usuarios y registro de cambios de tu organización.</p></div></header>
    <nav class="pestanas" aria-label="Secciones">@for (x of secciones; track x[0]) { <a href="#" [class.activo]="ver() === x[0]" [attr.aria-current]="ver() === x[0] ? 'page' : null" (click)="$event.preventDefault(); ver.set(x[0])">{{ x[1] }}</a> }</nav>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @switch (ver()) {
      @case ('reglas') {
        <p style="max-width:72ch;margin-bottom:1.2rem">Los valores marcados <span class="chip ojo">Por confirmar</span> no están en el texto de la GAT 4.0: la guía remite a anexos o papeles de trabajo. Compáralos con los de tu contraloría antes de usarlos en un informe.</p>
        <form (submit)="$event.preventDefault(); guardar()">
          @for (g of grupos(); track g.nombre) {
            <section class="bloque"><div class="bloque-cab"><h2>{{ g.nombre }}</h2></div>
              <div class="tabla-marco"><table><thead><tr><th>Regla</th><th>Valor</th><th>Origen</th></tr></thead><tbody>
                @for (p of g.items; track p.clave) {
                  <tr><td><label [for]="p.clave">{{ p.etiqueta }}</label>@if (p.valor !== p.inicial) { <div class="tenue">Valor inicial: {{ numero(p.inicial) }}</div> }</td>
                    <td style="width:130px"><input [id]="p.clave" type="number" step="any" min="0" [max]="p.max" required [value]="p.valor" (input)="cambiar(p.clave, $any($event.target).value)" /></td>
                    <td><span class="chip" [class.ojo]="p.fuente === 'Por confirmar'">{{ p.fuente }}</span>@if (p.nota) { <div class="tenue">{{ p.nota }}</div> }</td></tr>
                }
              </tbody></table></div>
            </section>
          }
          <button class="btn primario" [disabled]="ocupado()">Guardar reglas</button>
        </form>
      }
      @case ('usuarios') {
        <section class="bloque">
          <div class="bloque-cab"><div><h2>Usuarios</h2><p class="tenue">Un auditor registra y edita. Quien solo consulta no puede cambiar nada.</p></div><button type="button" class="btn primario" (click)="agregar()">Agregar usuario</button></div>
          <ul class="lista">@for (u of usuarios(); track u.id) {
            <li><div><strong>{{ u.nombre }}</strong><p class="tenue">{{ u.correo }}</p></div>
              <div class="fila-btn"><span class="chip" [class.mal]="!u.activo">{{ u.activo ? rol(u.rol) : 'Sin acceso' }}</span>
                @if (u.id !== s.perfil()?.usuario?.id) { <button type="button" class="btn" (click)="cambiarRol(u)">Cambiar rol</button><button type="button" class="btn" (click)="acceso(u)">{{ u.activo ? 'Quitar acceso' : 'Dar acceso' }}</button> }</div></li>
          }</ul>
        </section>
      }
      @case ('cambios') { <section class="bloque"><div class="bloque-cab"><div><h2>Registro de cambios</h2><p class="tenue">Los últimos 200.</p></div></div>@if (bitacora().length) { <app-tabla [filas]="bitacora()" [columnas]="colBitacora" /> } @else { <p class="vacio">Aún no hay cambios.</p> }</section> }
    }
  `,
})
export class Configuracion {
  protected readonly s = inject(Sesion);
  private readonly api = inject(Api);
  private readonly dlg = inject(Dialogo);
  protected readonly numero = numero;
  protected readonly secciones = [['reglas', 'Reglas de cálculo'], ['usuarios', 'Usuarios'], ['cambios', 'Registro de cambios']];
  protected readonly ver = signal('reglas');
  protected readonly error = signal('');
  protected readonly ocupado = signal(false);
  protected readonly params = signal<any[]>([]);
  protected readonly usuarios = signal<any[]>([]);
  protected readonly bitacora = signal<any[]>([]);
  protected readonly grupos = computed(() => [...new Set(this.params().map((p) => p.grupo))].map((nombre) => ({ nombre, items: this.params().filter((p) => p.grupo === nombre) })));
  protected readonly colBitacora: Columna[] = [{ l: 'Quién', v: (f) => f.usuario }, { l: 'Qué hizo', v: (f) => `${f.accion} ${f.entidad} n.º ${f.entidadId}` }, { l: 'Cuándo', v: (f) => fechaHora(f.creado) }];
  protected rol = (r: string) => ROLES.find((x) => x.valor === r)?.texto ?? r;
  constructor() { void this.cargar(); }
  private async cargar() {
    try {
      const [p, u, b] = await Promise.all([this.api.get('/parametros'), this.api.get('/usuarios'), this.api.get('/bitacora')]);
      this.params.set(p); this.usuarios.set(u); this.bitacora.set(b);
    } catch (e) { this.error.set(mensaje(e)); }
  }
  protected cambiar(clave: string, v: string) { this.params.update((l) => l.map((p) => (p.clave === clave ? { ...p, valor: v === '' ? null : Number(v) } : p))); }
  protected async guardar() {
    this.ocupado.set(true);
    try { await this.api.put('/parametros', Object.fromEntries(this.params().map((p) => [p.clave, p.valor]))); this.dlg.avisar('Reglas guardadas'); await this.cargar(); } catch (e) { this.dlg.avisar(mensaje(e), true); } finally { this.ocupado.set(false); }
  }
  protected async agregar() {
    const r = await this.dlg.formulario({
      titulo: 'Agregar usuario', valor: { rol: 'auditor' },
      campos: [{ k: 'nombre', l: 'Nombre', t: 'texto', req: true }, { k: 'correo', l: 'Correo', t: 'correo', req: true }, { k: 'rol', l: 'Rol', t: 'sel', op: ROLES, req: true }, { k: 'clave', l: 'Contraseña inicial', t: 'clave', req: true, ayuda: 'Mínimo 10 caracteres. Entrégala en persona y pide que la cambie.' }],
      guardar: (v) => this.api.post('/usuarios', v),
    });
    if (r) { this.dlg.avisar('Usuario agregado'); await this.cargar(); }
  }
  protected async cambiarRol(u: any) {
    if (await this.dlg.formulario({ titulo: `Rol de ${u.nombre}`, valor: { rol: u.rol }, campos: [{ k: 'rol', l: 'Rol', t: 'sel', op: ROLES, req: true, ancho: true }], guardar: (v) => this.api.put(`/usuarios/${u.id}`, v) })) await this.cargar();
  }
  protected async acceso(u: any) {
    const si = await this.dlg.confirmar({ titulo: u.activo ? '¿Quitar el acceso?' : '¿Dar acceso?', texto: u.activo ? `${u.nombre} no podrá ingresar y se cerrarán sus sesiones. Sus registros se conservan.` : `${u.nombre} podrá ingresar de nuevo.`, boton: u.activo ? 'Quitar acceso' : 'Dar acceso', peligro: u.activo, guardar: () => this.api.put(`/usuarios/${u.id}`, { activo: !u.activo }) });
    if (si) await this.cargar();
  }
}
