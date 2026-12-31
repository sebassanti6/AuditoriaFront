import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Detalle } from '../auditoria/detalle';
import { Evaluacion } from '../auditoria/evaluacion';
import { Api, Sesion } from '../core/api';
import { DialogoHost } from '../ui/dialogo';
import { Asistente } from './asistente';
import { Auditorias } from './auditorias';
import { Configuracion } from './configuracion';
import { Contratos } from './contratos';
import { Cronograma } from './cronograma';
import { Ingresar } from './ingresar';
import { Marco } from './marco';
import { Mejoramiento } from './mejoramiento';
import { Sujetos } from './sujetos';
import { Tablero } from './tablero';

let api: any;
let datos: Record<string, any>;
const pausa = () => new Promise((r) => setTimeout(r));
const texto = (e: HTMLElement) => e.textContent!.replace(/\s+/g, ' ');
const boton = (e: HTMLElement, t: string) => [...e.querySelectorAll('button')].find((b) => b.textContent!.trim() === t || b.getAttribute('aria-label')?.startsWith(t));
const entrar = (rol: string, ia = false) => TestBed.inject(Sesion).perfil.set({ usuario: { id: 1, nombre: 'Ana', correo: '', rol }, organizacion: { id: 1, nombre: 'Org', tipo: '', demo: false }, ia } as any);

async function abrir<T>(c: Type<T>, entradas: Record<string, unknown> = {}) {
  const f = TestBed.createComponent(c);
  for (const [k, v] of Object.entries(entradas)) f.componentRef.setInput(k, v);
  const listo = async () => { for (let i = 0; i < 3; i++) { await f.whenStable(); await pausa(); } };
  await listo();
  return { f, e: f.nativeElement as HTMLElement, listo };
}
const poner = (e: HTMLElement, sel: string, v: string, evento = 'input') => { const i = e.querySelector(sel) as HTMLInputElement; i.value = v; i.dispatchEvent(new Event(evento)); };
const enviar = (e: HTMLElement) => e.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
beforeEach(() => {
  sessionStorage.clear();
  datos = {};
  api = {
    get: vi.fn(async (r: string) => { if (datos[r] instanceof Error) throw datos[r]; return datos[r] ?? []; }),
    post: vi.fn().mockResolvedValue({ id: 9 }), put: vi.fn().mockResolvedValue({ id: 9 }), borrar: vi.fn().mockResolvedValue(null),
  };
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Api, useValue: api }] });
  vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe('errores de carga', () => {
  it.each<[string, Type<unknown>, string]>([['Inicio', Tablero, '/tablero'], ['Riesgo fiscal', Sujetos, '/matriz-riesgo'], ['Auditorías', Auditorias, '/auditorias'], ['Mejoramiento', Mejoramiento, '/mejoramiento'], ['Contratos', Contratos, '/matriz-riesgo'], ['Configuración', Configuracion, '/parametros']])('%s explica el error y no se queda cargando', async (_n, pagina, ruta) => {
    entrar('admin');
    datos[ruta] = new Error('No hay conexión');
    const { e } = await abrir(pagina);
    expect(e.querySelector('[role=alert]')!.textContent).toBe('No hay conexión');
    expect(texto(e)).not.toContain('Cargando');
  });
});

describe('inicio', () => {
  const base = { sujetos: 0, sinCalificar: 0, fases: [{ fase: 'planeacion', n: 2 }], fenecimiento: null, cfi: null, beneficios: { valor: 0, cualificables: 0 }, hallazgos: { total: 0, enFirme: 0, fiscal: 0, disciplinario: 0, penal: 0, cuantia: 0 }, alertas: [] };
  it('guía a una cuenta nueva', async () => {
    datos['/tablero'] = base;
    expect(texto((await abrir(Tablero)).e)).toContain('Empieza en tres pasos');
  });
  it('sin cálculos dice que no hay dato, nunca 0%', async () => {
    datos['/tablero'] = { ...base, sujetos: 1, sinCalificar: 1 };
    const t = texto((await abrir(Tablero)).e);
    expect(t).toContain('Cuentas fenecidasSin dato');
    expect(t).toContain('Falta calificar el riesgo de 1 entidad.');
  });
  it('muestra indicadores y marca lo vencido', async () => {
    datos['/tablero'] = { ...base, sujetos: 2, fenecimiento: { porcentaje: 0, evaluadas: 1 }, cfi: { puntaje: 1.6, concepto: 'Con deficiencias' }, alertas: [{ texto: 'Entrega', detalle: 'd', ruta: '/x', fecha: '2026-01-02', vencida: true }] };
    const t = texto((await abrir(Tablero)).e);
    expect(t).toContain('0%de 1 cuenta evaluada');
    expect(t).toContain('1,6');
    expect(t).toContain('Vencido');
  });
});

describe('riesgo fiscal', () => {
  const s = { id: 1, nombre: 'Peñón', nit: '890', municipio: 'Bogotá', nivel: null, puntaje: null, presupuesto: 0, ultimaAuditoria: 0 };
  beforeEach(() => { datos['/matriz-riesgo'] = [s, { ...s, id: 2, nombre: 'Otra', municipio: '', nivel: 'Alto', puntaje: 87.5, ficto: true, ultimaAuditoria: 2020 }]; });
  it('busca sin tildes y avisa si no hay resultados', async () => {
    entrar('auditor');
    const { e, listo } = await abrir(Sujetos);
    expect(texto(e)).toContain('87,5 de 100');
    expect(texto(e)).toContain('fenecimiento presunto');
    poner(e, '#b', 'bogota'); await listo();
    expect(e.querySelectorAll('tbody tr')).toHaveLength(1);
    poner(e, '#b', 'zzz'); await listo();
    expect(texto(e)).toContain('Ninguna entidad coincide con "zzz"');
  });
  it('quien consulta puede abrir, pero no cambiar', async () => {
    entrar('consulta');
    const h = await abrir(DialogoHost);
    const { e } = await abrir(Sujetos);
    expect(boton(e, 'Agregar entidad')).toBeUndefined();
    (e.querySelector('td .enlace') as HTMLElement).click(); await h.listo();
    expect([...h.e.querySelectorAll('input')].every((i) => i.disabled)).toBe(true);
  });
});

describe('auditorías', () => {
  it('pide registrar primero una entidad', async () => {
    entrar('auditor');
    const { e } = await abrir(Auditorias);
    expect(texto(e)).toContain('Primero registra la entidad');
    expect(boton(e, 'Nueva auditoría')).toBeUndefined();
  });
  it('al crear una, la abre', async () => {
    entrar('auditor');
    datos['/sujetos'] = [{ id: 3, nombre: 'Municipio' }];
    datos['/auditorias'] = [{ id: 1, codigo: 'AC-1', sujetoId: 3, tipo: 'AC', vigencia: 2025, fase: 'informe', fin: '' }];
    const h = await abrir(DialogoHost);
    const { e } = await abrir(Auditorias);
    expect(texto(e)).toContain('Municipio');
    expect(texto(e)).toContain('Cumplimiento');
    boton(e, 'Nueva auditoría')!.click(); await h.listo();
    const [sujeto, tipo] = [...h.e.querySelectorAll('select')];
    sujeto.value = '3'; sujeto.dispatchEvent(new Event('change'));
    tipo.value = 'AD'; tipo.dispatchEvent(new Event('change')); await h.listo();
    enviar(h.e); await h.listo();
    expect(api.post).toHaveBeenCalledWith('/auditorias', { vigencia: new Date().getFullYear() - 1, sujetoId: 3, tipo: 'AD' });
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/auditorias', 9, 'resumen']);
  });
});

it('el cronograma calcula el estado de cada actividad', async () => {
  entrar('auditor');
  datos['/auditorias'] = [{ id: 7, codigo: 'AC-7' }];
  const x = (id: number, inicio: string, fin: string, avance: number) => ({ id, nombre: `A${id}`, auditoriaId: 7, inicio, fin, avance });
  datos['/actividades'] = [x(1, '2000-01-01', '2000-02-01', 100), x(2, '2000-01-01', '2000-02-01', 50), x(3, '2999-01-01', '2999-02-01', 0), x(4, '2000-01-01', '2999-02-01', 10)];
  const { e } = await abrir(Cronograma);
  expect([...e.querySelectorAll('tbody tr')].map((f) => /Terminada|Atrasada|Por iniciar|En curso/.exec(f.textContent!)?.[0])).toEqual(['Terminada', 'Atrasada', 'Por iniciar', 'En curso']);
  expect(texto(e)).toContain('AC-7');
});

describe('planes de mejoramiento', () => {
  const accion = (id: number, estado: string) => ({ id, accion: `Acción ${id}`, estado, sujeto: 'M', hallazgo: 'Desvirtuado H', hallazgoId: 5, fin: '2026-01-01', cumplimiento: '', efectividad: '' });
  beforeEach(() => {
    datos['/mejoramiento'] = { planes: [{ sujeto: 'M', total: 2, evaluadas: 0, evaluables: 1, puntaje: null, concepto: null }], acciones: [accion(1, 'Vencida'), accion(2, 'En curso')] };
    datos['/hallazgos'] = [{ id: 5, titulo: 'Desvirtuado H', estado: 'desvirtuado' }, { id: 6, titulo: 'Firme H', estado: 'hallazgo' }];
  });
  it('filtra por estado y distingue lo que falta evaluar', async () => {
    entrar('auditor');
    const { e, listo } = await abrir(Mejoramiento);
    expect(texto(e)).toContain('Falta evaluar');
    poner(e, '#f', 'Vencida', 'change'); await listo();
    expect(texto(e)).toContain('Acción 1');
    expect(texto(e)).not.toContain('Acción 2');
    poner(e, '#f', 'Cumplida', 'change'); await listo();
    expect(texto(e)).toContain('No hay acciones en ese estado');
  });
  it('una acción cuyo hallazgo se desvirtuó muestra el título, no su número', async () => {
    entrar('auditor');
    const h = await abrir(DialogoHost);
    const { e } = await abrir(Mejoramiento);
    boton(e, 'Editar')!.click(); await h.listo();
    expect(h.e.querySelector('select')!.selectedOptions[0].textContent).toBe('Desvirtuado H');
  });
});

describe('contratos', () => {
  const importar = async (bytes: number[]) => {
    entrar('auditor');
    datos['/matriz-riesgo'] = [{ id: 4, nombre: 'M' }];
    datos['/analitica/4'] = { contratos: [], alertas: [], modalidades: [], total: 0 };
    api.post.mockResolvedValue({ nuevos: 1, actualizados: 0, errores: ['Fila 3: falta el contratista'], totalErrores: 60 });
    const { e, listo } = await abrir(Contratos);
    const archivo = e.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(archivo, 'files', { value: [{ arrayBuffer: async () => new Uint8Array(bytes).buffer }] });
    archivo.dispatchEvent(new Event('change')); await listo(); await listo();
    return e;
  };
  it('lee archivos de Excel en Windows-1252 y en UTF-8', async () => {
    await importar([0x4e, 0xfa, 0x6d]);
    expect(api.post).toHaveBeenCalledWith('/analitica/4/importar', 'Núm', { 'Content-Type': 'text/csv' });
  });
  it('lee UTF-8 y cuenta los errores que no caben', async () => {
    const e = await importar([0x4e, 0xc3, 0xba, 0x6d]);
    expect(api.post).toHaveBeenCalledWith('/analitica/4/importar', 'Núm', { 'Content-Type': 'text/csv' });
    expect(texto(e)).toContain('Fila 3: falta el contratista');
    expect(texto(e)).toContain('Y 59 más');
  });
});

describe('configuración', () => {
  beforeEach(() => {
    datos['/parametros'] = [{ clave: 'a', grupo: 'G', etiqueta: 'Regla', valor: 40, inicial: 50, fuente: 'Por confirmar', max: 100 }];
    datos['/usuarios'] = [{ id: 1, nombre: 'Ana', correo: 'a', rol: 'admin', activo: true }, { id: 2, nombre: 'Eva', correo: 'e', rol: 'consulta', activo: true }];
  });
  it('guarda reglas y muestra el valor inicial', async () => {
    entrar('admin');
    const { e, listo } = await abrir(Configuracion);
    expect(texto(e)).toContain('Valor inicial: 50');
    poner(e, '#a', '45'); await listo();
    enviar(e); await listo();
    expect(api.put).toHaveBeenCalledWith('/parametros', { a: 45 });
  });
  it('no ofrece quitarse el acceso a uno mismo y confirma antes de quitarlo a otro', async () => {
    entrar('admin');
    const h = await abrir(DialogoHost);
    const { e, listo } = await abrir(Configuracion);
    [...e.querySelectorAll('nav a')].find((a) => a.textContent === 'Usuarios')!.dispatchEvent(new Event('click', { cancelable: true })); await listo();
    expect([...e.querySelectorAll('button')].filter((b) => b.textContent === 'Quitar acceso')).toHaveLength(1);
    boton(e, 'Quitar acceso')!.click(); await h.listo();
    expect(api.put).not.toHaveBeenCalled();
    enviar(h.e); await h.listo();
    expect(api.put).toHaveBeenCalledWith('/usuarios/2', { activo: false });
  });
});

describe('ingreso y menú', () => {
  it('crea la cuenta con los datos del formulario y conserva el error', async () => {
    datos['/auth/opciones'] = { demo: true };
    api.post.mockRejectedValueOnce(new Error('Ya existe una cuenta')).mockResolvedValueOnce({ token: 't', usuario: { rol: 'admin' }, organizacion: {}, ia: false });
    const { e, listo } = await abrir(Ingresar);
    expect(boton(e, 'Probar la demostración')).toBeTruthy();
    boton(e, 'Crear cuenta')!.click(); await listo();
    const valores = { organizacion: 'O', nombre: 'Ana', correo: 'ana@prueba.test', clave: 'solo-para-pruebas-1' };
    for (const [k, v] of Object.entries(valores)) poner(e, `[name=${k}]`, v);
    enviar(e); await listo();
    expect(e.querySelector('[role=alert]')!.textContent).toBe('Ya existe una cuenta');
    expect((e.querySelector('[name=correo]') as HTMLInputElement).value).toBe(valores.correo);
    enviar(e); await listo();
    expect(api.post).toHaveBeenLastCalledWith('/auth/registro', { ...valores, tipo: 'contraloria' });
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith('/tablero');
  });
  it('Configuración solo aparece para administradores', async () => {
    entrar('auditor');
    const { e, listo } = await abrir(Marco);
    expect(texto(e)).not.toContain('Configuración');
    entrar('admin'); await listo();
    expect(texto(e)).toContain('Configuración');
    boton(e, 'Cerrar sesión')!.click(); await listo();
    expect(api.post).toHaveBeenCalledWith('/auth/salir');
    expect(TestBed.inject(Sesion).perfil()).toBeNull();
  });
});

describe('asistente', () => {
  it('apagado, lo explica', async () => {
    entrar('auditor');
    expect(texto((await abrir(Asistente)).e)).toContain('no está activado');
  });
  it('responde, y si falla no pierde la pregunta', async () => {
    entrar('auditor', true);
    api.post.mockResolvedValueOnce({ texto: 'Respuesta' }).mockRejectedValueOnce(new Error('Ocupado'));
    const { e, listo } = await abrir(Asistente);
    poner(e, 'textarea', 'Hola'); enviar(e); await listo();
    expect([...e.querySelectorAll('.msj')].map((m) => m.textContent)).toEqual(['Hola', 'Respuesta']);
    poner(e, 'textarea', 'Otra'); enviar(e); await listo();
    expect(e.querySelectorAll('.msj')).toHaveLength(2);
    expect(e.querySelector('[role=alert]')!.textContent).toContain('Tu pregunta fue: "Otra"');
  });
});

describe('detalle de la auditoría', () => {
  const abrirDetalle = (tipo: string, seccion: string, d: any = null) => {
    datos['/auditorias/1'] = { id: 1, sujetoId: 2, codigo: `${tipo}-1`, tipo, vigencia: 2025, fase: 'planeacion', objetivo: '', alcance: '', datos: d };
    datos['/sujetos/2'] = { id: 2, nombre: 'Municipio' };
    datos['/auditorias/1/evaluacion'] ??= { riesgos: {}, cfi: { concepto: null, total: 0 }, criterios: {}, plazos: [], afgr: null, ac: null, ad: tipo === 'AD' ? { prioridad: null, calificados: 0, preguntas: [] } : null };
    return abrir(Detalle, { id: '1', seccion });
  };
  it('marca los pasos listos según lo registrado', async () => {
    entrar('auditor');
    datos['/papeles'] = [{ id: 1 }];
    datos['/hallazgos'] = [{ id: 1, estado: 'observacion' }];
    const { e } = await abrirDetalle('AEF', 'resumen', { aef: { hechos: 'Denuncia' } });
    expect(texto(e)).toContain('2 de 7 listos');
  });
  it('quien consulta no puede cambiar la fase ni la calidad', async () => {
    entrar('consulta');
    const { e } = await abrirDetalle('AC', 'calidad');
    expect([...e.querySelectorAll('select')].every((s) => s.disabled)).toBe(true);
  });
  it('responder la lista de calidad conserva los demás datos', async () => {
    entrar('auditor');
    const { e, listo } = await abrirDetalle('AC', 'calidad', { ac: { base: 5 }, calidad: { plan: 'si' } });
    poner(e, '#qmesa', 'no', 'change'); await listo();
    expect(api.put).toHaveBeenCalledWith('/auditorias/1', { datos: { ac: { base: 5 }, calidad: { plan: 'si', mesa: 'no' } } });
  });
  it('agrega una pregunta de desempeño con su filtro CREMA', async () => {
    entrar('auditor');
    const h = await abrir(DialogoHost);
    const guardar = vi.fn().mockResolvedValue(true);
    const { e } = await abrir(Evaluacion, { auditoria: { id: 1, tipo: 'AD', datos: { ad: { tema: 'T', preguntas: [{ pregunta: 'Vieja' }] } } }, ev: { ad: { prioridad: null, calificados: 0, preguntas: [] } }, guardar });
    boton(e, 'Agregar pregunta')!.click(); await h.listo();
    poner(h.e, 'textarea', '¿Se logró?');
    document.body.append(h.e); // Una casilla fuera de la página no avisa sus cambios.
    (h.e.querySelector('input[type=checkbox]') as HTMLElement).click(); await h.listo();
    enviar(h.e); await h.listo();
    const [clave, v] = guardar.mock.calls[0];
    expect(clave).toBe('ad');
    expect(v.tema).toBe('T');
    expect(v.preguntas.map((p: any) => p.pregunta)).toEqual(['Vieja', '¿Se logró?']);
    expect(v.preguntas[1].crema).toEqual({ claro: true, relevante: false, economico: false, medible: false, adecuado: false });
    h.e.remove();
  });
});
