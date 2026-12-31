const nPesos = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const nDecimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
export const pesos = (n: unknown) => `$${nPesos.format(Number(n) || 0)}`;
/** Cifras grandes en millones, para tarjetas y tablas. */
export const millones = (n: unknown) => {
  const v = Number(n) || 0;
  return Math.abs(v) >= 1e6 ? `$${nDecimal.format(Math.round(v / 1e4) / 100)} M` : pesos(v);
};
export const numero = (n: unknown) => nDecimal.format(Number(n) || 0);
export const fecha = (f?: string | null) =>
  f ? new Date(`${f.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ /g, '\u00a0') : '-';
export const fechaHora = (f: string) => new Date(f).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
export const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'Algo falló. Intenta de nuevo');

const TONOS: Record<string, string> = {
  Alto: 'mal', Medio: 'ojo', Bajo: 'bien', Alta: 'mal', Media: 'ojo',
  Eficiente: 'bien', 'Con deficiencias': 'ojo', Ineficiente: 'mal',
  Adecuado: 'bien', 'Parcialmente adecuado': 'ojo', Inadecuado: 'mal',
  'Sin salvedades': 'bien', 'Con salvedades': 'ojo', Negativa: 'mal', Abstención: 'mal',
  Razonable: 'bien', 'No razonable': 'mal', Favorable: 'bien', 'Con observaciones': 'ojo', Desfavorable: 'mal',
  Fenece: 'bien', 'No fenece': 'mal', Cumple: 'bien', 'No cumple': 'mal',
  Cumplida: 'bien', Vencida: 'mal', 'En curso': '', 'Sin reservas': 'bien', 'Con reservas': 'ojo',
  'Incumplimiento material con reserva': 'ojo', 'Incumplimiento material adverso': 'mal', 'Abstención de concepto': 'mal',
};
export const tono = (t?: string | null) => TONOS[t ?? ''] ?? '';
