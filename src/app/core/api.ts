import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';

const CLAVE = 'motor-gat-sesion';
export interface Perfil {
  usuario: { id: number; nombre: string; correo: string; rol: 'admin' | 'auditor' | 'consulta' };
  organizacion: { id: number; nombre: string; tipo: string; demo: boolean };
  ia: boolean;
}

@Injectable({ providedIn: 'root' })
export class Sesion {
  private readonly router = inject(Router);
  readonly token = signal(sessionStorage.getItem(CLAVE) ?? '');
  readonly perfil = signal<Perfil | null>(null);
  readonly puedeEditar = computed(() => this.perfil()?.usuario.rol !== 'consulta');
  readonly esAdmin = computed(() => this.perfil()?.usuario.rol === 'admin');

  abrir(r: Perfil & { token: string }) {
    sessionStorage.setItem(CLAVE, r.token);
    this.token.set(r.token);
    this.perfil.set({ usuario: r.usuario, organizacion: r.organizacion, ia: r.ia });
  }
  cerrar() {
    sessionStorage.removeItem(CLAVE);
    this.token.set('');
    this.perfil.set(null);
    void this.router.navigateByUrl('/ingresar');
  }
}

export const conToken: HttpInterceptorFn = (req, next) => {
  const t = inject(Sesion).token();
  return next(t ? req.clone({ setHeaders: { Authorization: `Bearer ${t}` } }) : req);
};

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(Sesion);

  get = <T = any>(ruta: string, params?: Record<string, any>) => this.pedir(this.http.get<T>(`/api${ruta}`, { params }));
  post = <T = any>(ruta: string, cuerpo: unknown = {}, headers: Record<string, string> = {}) => this.pedir(this.http.post<T>(`/api${ruta}`, cuerpo, { headers }));
  put = <T = any>(ruta: string, cuerpo: unknown, headers: Record<string, string> = {}) => this.pedir(this.http.put<T>(`/api${ruta}`, cuerpo, { headers }));
  borrar = (ruta: string) => this.pedir(this.http.delete(`/api${ruta}`));

  async descargar(ruta: string, nombre: string) {
    const r = (await this.pedir(this.http.get(`/api${ruta}`, { responseType: 'blob', observe: 'response' }))) as HttpResponse<Blob>;
    guardarArchivo(r.body!, nombre);
  }

  private async pedir<T>(o: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(o);
    } catch (e) {
      const r = e as HttpErrorResponse;
      if (r.status === 401 && this.sesion.token()) this.sesion.cerrar();
      if (r.status === 0 || r.status === 504) throw new Error('No hay conexión con el servidor. Revisa que esté encendido e intenta de nuevo');
      if (r.status === 413) throw new Error('El archivo es demasiado grande');
      throw new Error(r.error?.message ?? 'Algo falló en el servidor. Intenta de nuevo');
    }
  }
}

export function guardarArchivo(b: Blob, nombre: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const conSesion: CanActivateFn = async () => {
  const sesion = inject(Sesion);
  const api = inject(Api);
  const router = inject(Router);
  if (!sesion.token()) return router.parseUrl('/ingresar');
  if (sesion.perfil()) return true;
  // Un corte breve del servidor no debe sacar a la persona de su sesión.
  for (let intento = 0; intento < 4 && sesion.token(); intento++) {
    if (intento) await new Promise((r) => setTimeout(r, 1000));
    try {
      sesion.perfil.set(await api.get<Perfil>('/auth/yo'));
      return true;
    } catch {
      // Con 401, Api ya cerró la sesión y el ciclo termina.
    }
  }
  return router.parseUrl('/ingresar');
};
export const soloAdmin: CanActivateFn = () => inject(Sesion).esAdmin() || inject(Router).parseUrl('/tablero');
