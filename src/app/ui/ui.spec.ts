import { TestBed } from '@angular/core/testing';
import { Api, Sesion } from '../core/api';
import { fecha, millones, numero, tono } from '../core/formato';
import { hallazgo } from '../core/campos';
import { Evaluacion } from '../auditoria/evaluacion';
import { Hallazgos } from '../auditoria/hallazgos';
import { Papeles } from '../auditoria/papeles';
import { Contratos } from '../paginas/contratos';
import { provideRouter } from '@angular/router';
import { papel } from '../core/campos';
import { Informes } from '../auditoria/informes';
import { Campo, Campos } from './campos';
import { Dialogo, DialogoHost } from './dialogo';
import { Crud } from './tabla';

const esperar = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const campos: Campo[] = [{ k: 'nombre', l: 'Nombre', t: 'texto', req: true }];
const boton = (e: HTMLElement, t: string) => [...e.querySelectorAll('button')].find((b) => b.textContent!.trim() === t || b.getAttribute('aria-label')?.startsWith(t));
const escribir = (e: HTMLElement, sel: string, v: string) => { const i = e.querySelector(sel) as HTMLInputElement; i.value = v; i.dispatchEvent(new Event(i.tagName === 'SELECT' ? 'change' : 'input')); };
let api: any;

beforeAll(() => {
  // jsdom no implementa los diálogos nativos.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
beforeEach(() => {
  api = { get: vi.fn().mockResolvedValue([]), post: vi.fn().mockResolvedValue({ id: 1 }), put: vi.fn().mockResolvedValue({ id: 1 }), borrar: vi.fn().mockResolvedValue(null) };
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Api, useValue: api }] });
});
afterEach(() => vi.restoreAllMocks());

const entrar = (rol: string) => TestBed.inject(Sesion).perfil.set({ usuario: { id: 1, nombre: 'A', correo: '', rol }, organizacion: { id: 1, nombre: '', tipo: '', demo: false }, ia: false } as any);
async function host() {
  const f = TestBed.createComponent(DialogoHost);
  await f.whenStable();
  return { f, e: f.nativeElement as HTMLElement, srv: TestBed.inject(Dialogo) };
}

describe('formatos', () => {
  it('fechas sin corrimiento de día, vacíos y tonos', () => {
    expect(fecha('2026-01-01')).toContain('2026');
    expect(fecha('2026-01-01').startsWith('1')).toBe(true);
    expect([fecha(''), fecha(null), numero('x'), millones(-2_500_000)]).toEqual(['-', '-', '0', '$-2,5 M']);
    expect([tono('Fenece'), tono('No fenece'), tono(null)]).toEqual(['bien', 'mal', '']);
  });
});

describe('campos', () => {
  const crear = async (c: Campo[], valor: any, bloqueado = false) => {
    const f = TestBed.createComponent(Campos);
    f.componentRef.setInput('campos', c); f.componentRef.setInput('valor', valor); f.componentRef.setInput('bloqueado', bloqueado);
    let ultimo: any;
    f.componentInstance.cambio.subscribe((v) => (ultimo = v));
    await f.whenStable();
    return { e: f.nativeElement as HTMLElement, ultimo: () => ultimo };
  };
  it('una lista numérica entrega números y conserva valores desconocidos', async () => {
    const { e, ultimo } = await crear([{ k: 'n', l: 'N', t: 'sel', op: [{ valor: 1, texto: 'Uno' }] }], { n: 7 });
    expect(e.querySelector('select')!.value).toBe('7');
    escribir(e, 'select', '1');
    expect(ultimo()).toEqual({ n: 1 });
    escribir(e, 'select', '');
    expect(ultimo()).toEqual({ n: 0 });
  });
  it('las marcas se eligen de la lista y admiten las propias del equipo', async () => {
    const { e, ultimo } = await crear(papel([{ valor: 'PT-002', texto: 'PT-002. Dos' }]), { marcas: '✓ Verificado, § Propia', referencias: '' });
    const casilla = (t: string) => [...e.querySelectorAll('label')].find((l) => l.textContent!.includes(t))!.querySelector('input')!;
    expect(casilla('Verificado').checked).toBe(true);
    casilla('Sumado').click();
    expect(ultimo().marcas).toBe('✓ Verificado, § Propia, Σ Sumado');
    casilla('✓ Verificado').click();
    const otras = e.querySelector('fieldset input[type=text]') as HTMLInputElement;
    expect(otras.value).toBe('§ Propia');
    otras.value = '§ Propia, ¤ Nueva'; otras.dispatchEvent(new Event('change'));
    expect(ultimo().marcas).toBe('Σ Sumado, § Propia, ¤ Nueva');
    casilla('PT-002').click();
    expect(ultimo().referencias).toBe('PT-002');
  });
  it('un número borrado queda vacío, no en cero', async () => {
    const { e, ultimo } = await crear([{ k: 'n', l: 'N', t: 'num', max: 100 }], { n: 80 });
    escribir(e, 'input', '');
    expect(ultimo()).toEqual({ n: null });
  });
  it('cada campo tiene su etiqueta y se puede bloquear', async () => {
    const { e } = await crear(hallazgo('AFGR'), { fiscal: true, afecta: 'financiero' }, true);
    for (const l of e.querySelectorAll('label[for]')) expect(e.querySelector(`#${CSS.escape((l as HTMLLabelElement).htmlFor)}`)).toBeTruthy();
    expect([...e.querySelectorAll('input,select,textarea')].every((x) => (x as HTMLInputElement).disabled)).toBe(true);
  });
});

describe('diálogo', () => {
  it('valida, muestra el error del servidor y conserva lo escrito', async () => {
    const { f, e, srv } = await host();
    const guardar = vi.fn().mockRejectedValueOnce(new Error('Ya existe')).mockResolvedValueOnce({ id: 3 });
    const r = srv.formulario({ titulo: 'T', campos, guardar });
    await f.whenStable();
    const enviar = async () => { e.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); await esperar(); await f.whenStable(); };
    await enviar();
    expect(e.querySelector('.error')!.textContent).toBe('Falta: Nombre');
    expect(guardar).not.toHaveBeenCalled();
    escribir(e, 'input', 'Ana');
    await enviar();
    expect(e.querySelector('.error')!.textContent).toBe('Ya existe');
    expect(e.querySelector('input')!.value).toBe('Ana');
    await enviar();
    expect(await r).toEqual({ id: 3 });
    expect(e.querySelector('form')).toBeNull();
  });
  it('pregunta antes de descartar cambios', async () => {
    const { f, e, srv } = await host();
    const r = srv.formulario({ titulo: 'T', campos, guardar: vi.fn() });
    await f.whenStable();
    escribir(e, 'input', 'x');
    const c = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    boton(e, 'Cancelar')!.click(); await f.whenStable();
    expect(e.querySelector('form')).toBeTruthy();
    boton(e, 'Cancelar')!.click();
    expect(await r).toBeNull();
    expect(c).toHaveBeenCalledTimes(2);
  });
  it('en modo lectura no permite editar ni guardar', async () => {
    const { f, e, srv } = await host();
    srv.ver('T', campos, { nombre: 'Ana' });
    await f.whenStable();
    expect(e.querySelector('input')!.disabled).toBe(true);
    expect(boton(e, 'Cancelar')).toBeUndefined();
    e.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); await f.whenStable();
    expect(e.querySelector('form')).toBeNull();
  });
});

describe('listas', () => {
  const crear = async (rol: string) => {
    entrar(rol);
    api.get.mockResolvedValue([{ id: 5, nombre: 'Uno' }]);
    const h = await host();
    const f = TestBed.createComponent(Crud);
    for (const [k, v] of Object.entries({ titulo: 'Cosas', ruta: '/cosas', fijos: { auditoriaId: 9 }, campos, columnas: [{ l: 'Nombre', v: (x: any) => x.nombre }] })) f.componentRef.setInput(k, v);
    await f.whenStable(); await esperar(); await f.whenStable();
    return { f, e: f.nativeElement as HTMLElement, h };
  };
  it('crea dentro de su auditoría y elimina solo al confirmar', async () => {
    const { e, h } = await crear('auditor');
    expect(api.get).toHaveBeenCalledWith('/cosas', { auditoriaId: 9 });
    boton(e, 'Agregar')!.click(); await h.f.whenStable();
    escribir(h.e, 'input', 'Dos');
    h.e.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); await esperar(); await h.f.whenStable();
    expect(api.post).toHaveBeenCalledWith('/cosas', { nombre: 'Dos', auditoriaId: 9 });
    boton(e, 'Eliminar')!.click(); await h.f.whenStable();
    expect(api.borrar).not.toHaveBeenCalled();
    h.e.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); await esperar();
    expect(api.borrar).toHaveBeenCalledWith('/cosas/5');
  });
  it('el rol de consulta no ve botones para cambiar', async () => {
    const { e } = await crear('consulta');
    expect(e.textContent).toContain('Uno');
    expect([boton(e, 'Agregar'), boton(e, 'Editar'), boton(e, 'Eliminar')]).toEqual([undefined, undefined, undefined]);
  });
});

describe('auditoría', () => {
  it('las referencias se ven en los dos sentidos, con los hallazgos que soportan', async () => {
    entrar('auditor');
    api.get.mockImplementation(async (r: string) => (r === '/papeles' ? [{ id: 1, codigo: 'PT-001', nombre: 'Uno', referencias: '', version: 1 }, { id: 2, codigo: 'PT-002', nombre: 'Dos', referencias: 'PT-001', version: 1 }] : [{ titulo: 'Pago', papeles: 'PT-001' }]));
    const f = TestBed.createComponent(Papeles);
    f.componentRef.setInput('auditoriaId', 1);
    await f.whenStable(); await esperar(); await f.whenStable();
    const [uno, dos] = [...f.nativeElement.querySelectorAll('article')].map((x) => x.textContent!.replace(/\s+/g, ' '));
    expect(uno).toContain('Viene de: PT-002');
    expect(uno).toContain('Soporta: Pago');
    expect(dos).toContain('Va a: PT-001');
  });

  it('el informe de analítica se abre y no ofrece el asistente si está apagado', async () => {
    entrar('consulta');
    const inf = { titulo: 'Informe de analítica', encabezado: [], avisos: [], secciones: [], nota: '' };
    const alerta = { regla: 'Sin supervisor registrado', gravedad: 'Media', detalle: 'd', contratos: ['C-1'], riesgo: 'Recibo sin utilidad' };
    api.get.mockImplementation(async (r: string) => (r.endsWith('/informe') ? inf : r.startsWith('/analitica') ? { contratos: [{}], alertas: [alerta], modalidades: [], total: 0 } : r === '/matriz-riesgo' ? [{ id: 4, nombre: 'M' }] : []));
    const f = TestBed.createComponent(Contratos);
    await f.whenStable(); await esperar(); await f.whenStable();
    const e: HTMLElement = f.nativeElement;
    expect(e.textContent).toContain('Recibo sin utilidad');
    HTMLElement.prototype.scrollIntoView ??= () => undefined;
    boton(e, 'Ver informe')!.click(); await esperar(); await f.whenStable();
    expect(api.get).toHaveBeenCalledWith('/analitica/4/informe');
    expect(e.querySelector('.hoja h1')!.textContent).toBe('Informe de analítica');
    expect(boton(e, 'Agregar lectura del asistente')).toBeUndefined();
  });

  it('avisa lo que le falta a un hallazgo', async () => {
    entrar('auditor');
    api.get.mockResolvedValue([{ id: 1, titulo: 'H', condicion: 'c', criterio: 'Ley 1 de 2000', causa: '', efecto: ' ', fiscal: true, cuantia: 0, estado: 'observacion' }]);
    const f = TestBed.createComponent(Hallazgos);
    f.componentRef.setInput('auditoria', { id: 2, tipo: 'AC' });
    f.componentRef.setInput('ev', { criterios: { 1: { citadas: ['Ley 1 de 2000'], sinRegistrar: ['Ley 1 de 2000'], sinNorma: false } } });
    await f.whenStable(); await esperar(); await f.whenStable();
    const t = f.nativeElement.textContent;
    for (const x of ['Falta: causa, efecto.', 'Ley 1 de 2000', 'Falta la cuantía', 'papel de trabajo que lo soporta']) expect(t).toContain(x);
  });

  it('la evaluación marca cambios sin guardar y los conserva si falla', async () => {
    entrar('auditor');
    const f = TestBed.createComponent(Evaluacion);
    const guardar = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    f.componentRef.setInput('auditoria', { id: 1, tipo: 'AC', fase: 'planeacion', datos: { ac: { materia: 'A' } } });
    f.componentRef.setInput('ev', { ac: { concepto: 'Sin reservas', material: 1, porcentaje: 1, suma: 0, cuantitativos: 0, cualitativos: 0 } });
    f.componentRef.setInput('guardar', guardar);
    await f.whenStable();
    const e: HTMLElement = f.nativeElement;
    expect(e.textContent).toContain('Provisional');
    expect(f.componentInstance.sucio()).toBe(false);
    escribir(e, 'input', 'B');
    expect(f.componentInstance.sucio()).toBe(true);
    const enviar = async () => { e.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); await esperar(); };
    await enviar();
    expect(f.componentInstance.sucio()).toBe(true);
    await enviar();
    expect(guardar).toHaveBeenLastCalledWith('ac', { materia: 'B' });
    expect(f.componentInstance.sucio()).toBe(false);
  });

  it('el archivo para Word no ejecuta lo que escriba un usuario', async () => {
    api.get.mockResolvedValue({ titulo: 'Informe final', modelo: '', encabezado: [['NIT', '<b>1</b>']], avisos: ['Falta algo'], nota: 'n', secciones: [{ titulo: '<img src=x onerror=alert(1)>', parrafos: ['a & b\nc'], tabla: { columnas: ['C'], filas: [['<script>']] } }] });
    let blob!: Blob;
    URL.createObjectURL = (b: any) => { blob = b; return 'blob:x'; };
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const f = TestBed.createComponent(Informes);
    f.componentRef.setInput('auditoriaId', 1);
    await f.whenStable();
    boton(f.nativeElement, 'Informe final')!.click(); await esperar(); await f.whenStable();
    expect(f.nativeElement.textContent).toContain('Falta algo');
    expect(f.nativeElement.querySelector('.hoja img')).toBeNull();
    boton(f.nativeElement, 'Descargar para Word')!.click();
    const html = await new Promise<string>((r) => { const l = new FileReader(); l.onload = () => r(l.result as string); l.readAsText(blob); });
    expect(html).not.toMatch(/<img|<script|<b>/);
    expect(html).toContain('a &amp; b<br>c');
  });
});
