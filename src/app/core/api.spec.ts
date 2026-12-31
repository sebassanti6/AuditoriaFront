import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Api, Sesion, conSesion, conToken, soloAdmin } from './api';

const perfil = (rol: string): any => ({ usuario: { id: 1, nombre: 'Ana', correo: 'a@b.test', rol }, organizacion: { id: 1, nombre: 'O', tipo: 'contraloria', demo: false }, ia: false });
const preparar = (token = '') => {
  sessionStorage.clear();
  if (token) sessionStorage.setItem('motor-gat-sesion', token);
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(withInterceptors([conToken])), provideHttpClientTesting()] });
  vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  return { api: TestBed.inject(Api), sesion: TestBed.inject(Sesion), http: TestBed.inject(HttpTestingController) };
};
const guardia = (g: any) => TestBed.runInInjectionContext(() => g({}, {})) as Promise<boolean | UrlTree>;
const texto = (x: unknown) => (x instanceof UrlTree ? x.toString() : x);

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('sesión', () => {
  it('envía el token y lo olvida al cerrar', async () => {
    const { api, sesion, http } = preparar();
    sesion.abrir({ token: 'abc', ...perfil('auditor') });
    const r = api.get('/x');
    const req = http.expectOne('/api/x');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush({ ok: 1 });
    expect(await r).toEqual({ ok: 1 });
    sesion.cerrar();
    expect(sessionStorage.getItem('motor-gat-sesion')).toBeNull();
    expect(sesion.perfil()).toBeNull();
  });

  it('define los permisos según el rol', () => {
    const { sesion } = preparar();
    const de = (rol: string) => { sesion.abrir({ token: 't', ...perfil(rol) }); return [sesion.puedeEditar(), sesion.esAdmin()]; };
    expect([de('admin'), de('auditor'), de('consulta')]).toEqual([[true, true], [true, false], [false, false]]);
    expect(texto(guardia(soloAdmin))).toBe('/tablero');
  });

  it('un 401 cierra la sesión; una clave mala al ingresar no', async () => {
    const a = preparar('vencido');
    const r = a.api.get('/x').catch((e) => e.message);
    a.http.expectOne('/api/x').flush({ message: 'La sesión venció' }, { status: 401, statusText: '' });
    expect(await r).toBe('La sesión venció');
    expect(a.sesion.token()).toBe('');
    const navegar = vi.mocked(TestBed.inject(Router).navigateByUrl);
    navegar.mockClear();
    const i = a.api.post('/auth/ingreso', {}).catch((e) => e.message);
    a.http.expectOne('/api/auth/ingreso').flush({ message: 'Correo o contraseña incorrectos' }, { status: 401, statusText: '' });
    expect(await i).toBe('Correo o contraseña incorrectos');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('explica los errores de red y del servidor', async () => {
    const { api, http } = preparar();
    const con = async (status: number) => {
      const r = api.get('/x').catch((e) => e.message);
      http.expectOne('/api/x').flush('<html>', { status, statusText: 'x' });
      return r;
    };
    expect(await con(504)).toContain('No hay conexión');
    expect(await con(413)).toContain('demasiado grande');
    expect(await con(500)).toContain('Algo falló en el servidor');
  });
});

describe('entrada a la app', () => {
  it('sin sesión lleva a ingresar', async () => {
    preparar();
    expect(texto(await guardia(conSesion))).toBe('/ingresar');
  });

  it('un corte breve del servidor no saca a la persona', async () => {
    vi.useFakeTimers();
    const { http, sesion } = preparar('abc');
    const r = guardia(conSesion);
    http.expectOne('/api/auth/yo').flush('', { status: 502, statusText: 'x' });
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne('/api/auth/yo').flush(perfil('admin'));
    expect(await r).toBe(true);
    expect(sesion.token()).toBe('abc');
  });

  it('una sesión vencida no se reintenta', async () => {
    vi.useFakeTimers();
    const { http } = preparar('abc');
    const r = guardia(conSesion);
    http.expectOne('/api/auth/yo').flush({}, { status: 401, statusText: 'x' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(texto(await r)).toBe('/ingresar');
    http.verify();
  });
});
