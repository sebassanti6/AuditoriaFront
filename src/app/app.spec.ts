import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { hallazgo, riesgo } from './core/campos';
import { millones, pesos } from './core/formato';
import { Campos, faltante } from './ui/campos';

const leeFormulario = (e: HTMLElement) => e.textContent ?? '';

describe('formato', () => {
  it('escribe pesos colombianos', () => {
    expect(pesos(1500000)).toBe('$1.500.000');
    expect(millones(64_200_000_000)).toBe('$64.200 M');
    expect(millones(950000)).toBe('$950.000');
  });
});

describe('formularios', () => {
  it('pide los campos obligatorios visibles', () => {
    expect(faltante(hallazgo('AFGR'), {})).toBe('Falta: Título');
    expect(faltante(hallazgo('AFGR'), { titulo: '  ' })).toBe('Falta: Título');
    expect(faltante(hallazgo('AFGR'), { titulo: 'x' })).toBeNull();
    expect(faltante(riesgo('AC'), { proceso: 'x', probabilidad: 1, impacto: 1 })).toBeNull();
    expect(faltante(riesgo('AFGR'), { proceso: 'x', probabilidad: 1, impacto: 1 })).toBe('Falta: Macroproceso');
  });

  it('muestra la calificación del control solo si hay control', async () => {
    const f = TestBed.createComponent(Campos);
    f.componentRef.setInput('campos', riesgo('AFGR'));
    f.componentRef.setInput('valor', {});
    await f.whenStable();
    expect(leeFormulario(f.nativeElement)).not.toContain('Segregación de funciones');
    f.componentRef.setInput('valor', { control: 'Conciliación' });
    await f.whenStable();
    expect(leeFormulario(f.nativeElement)).toContain('Segregación de funciones');
  });

  it('conserva dos cambios hechos al mismo tiempo', async () => {
    const f = TestBed.createComponent(Campos);
    let ultimo: any;
    f.componentRef.setInput('campos', [{ k: 'a', l: 'A', t: 'texto' }, { k: 'b', l: 'B', t: 'texto' }]);
    f.componentRef.setInput('valor', {});
    f.componentInstance.cambio.subscribe((x) => (ultimo = x));
    await f.whenStable();
    f.nativeElement.querySelectorAll('input').forEach((i: HTMLInputElement) => { i.value = 'x'; i.dispatchEvent(new Event('input')); });
    expect(ultimo).toEqual({ a: 'x', b: 'x' });
  });

  it('da formato al dinero y entrega un número', async () => {
    const f = TestBed.createComponent(Campos);
    const ultimo = signal<any>(null);
    f.componentRef.setInput('campos', [{ k: 'v', l: 'Valor', t: 'dinero' }]);
    f.componentRef.setInput('valor', {});
    f.componentInstance.cambio.subscribe((x) => ultimo.set(x));
    await f.whenStable();
    const i: HTMLInputElement = f.nativeElement.querySelector('input');
    i.value = '1500000';
    i.dispatchEvent(new Event('input'));
    expect(i.value).toBe('$1.500.000');
    expect(ultimo()).toEqual({ v: 1500000 });
  });
});
