import type { Campo, Opcion } from '../ui/campos';

const op = (...v: [string | number, string][]): Opcion[] => v.map(([valor, texto]) => ({ valor, texto }));
export const TIPOS_AUDITORIA: Record<string, string> = {
  AFGR: 'Financiera, de gestión y resultados', AD: 'Desempeño', AC: 'Cumplimiento', AEF: 'Actuación especial',
};
export const FASES: Record<string, string> = { planeacion: 'Planeación', ejecucion: 'Ejecución', informe: 'Informe', cierre: 'Cierre' };
export const ESTADOS_HALLAZGO: Record<string, string> = { observacion: 'Observación', hallazgo: 'Hallazgo en firme', desvirtuado: 'Desvirtuado' };
export const TIPOS_ORG = op(['contraloria', 'Contraloría territorial'], ['sujeto', 'Entidad vigilada (sujeto de control)'], ['control_interno', 'Oficina de control interno'], ['consultora', 'Firma o consultora'], ['independiente', 'Auditor independiente']);
export const ROLES = op(['admin', 'Administrador'], ['auditor', 'Auditor'], ['consulta', 'Solo consulta']);
const desde = (m: Record<string, string>) => Object.entries(m).map(([valor, texto]) => ({ valor, texto }));

const NOTA_RIESGO = op([1, '1. Muy bajo'], [2, '2. Bajo'], [3, '3. Medio'], [4, '4. Alto'], [5, '5. Muy alto']);
export const SUJETO: Campo[] = [
  { k: 'nombre', l: 'Nombre', t: 'texto', req: true, ancho: true },
  { k: 'nit', l: 'NIT', t: 'texto' },
  { k: 'tipo', l: 'Tipo', t: 'sel', op: ['Municipio', 'Departamento', 'ESE u hospital', 'Servicios públicos', 'Educación', 'Personería', 'Concejo o asamblea', 'Entidad descentralizada', 'Particular con recursos públicos'].map((x) => ({ valor: x, texto: x })) },
  { k: 'municipio', l: 'Municipio', t: 'texto' },
  { k: 'categoria', l: 'Categoría', t: 'sel', op: ['Especial', 'Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta'].map((x) => ({ valor: x, texto: x })) },
  { k: 'presupuesto', l: 'Presupuesto anual', t: 'dinero' },
  { k: 'ultimaAuditoria', l: 'Última vigencia auditada', t: 'num', max: 2100, ayuda: 'Año. Déjalo vacío si nunca se ha auditado.' },
  { k: '_riesgo', l: 'Riesgo fiscal', t: 'seccion', ayuda: 'Califica cada componente de 1 a 5. La app calcula el puntaje y el orden de prioridad.' },
  { k: 'recursos', l: 'Recursos', t: 'sel', op: NOTA_RIESGO, ayuda: 'Monto y complejidad de los recursos que administra.' },
  { k: 'hallazgos', l: 'Hallazgos', t: 'sel', op: NOTA_RIESGO, ayuda: 'Cantidad y gravedad de los hallazgos anteriores.' },
  { k: 'controlMicro', l: 'Control micro', t: 'sel', op: NOTA_RIESGO, ayuda: 'Resultados y antigüedad de las auditorías anteriores.' },
  { k: '_anterior', l: 'Última auditoría', t: 'seccion' },
  { k: 'ultimaFenecida', l: 'La cuenta anterior fue fenecida', t: 'bool' },
  { k: 'ultimaConFiscales', l: 'Hubo hallazgos fiscales', t: 'bool' },
  { k: 'observaciones', l: 'Observaciones', t: 'largo' },
];

export const auditoria = (sujetos: Opcion[], nueva: boolean): Campo[] => [
  { k: 'sujetoId', l: 'Sujeto de control', t: 'sel', op: sujetos, req: true, ancho: true },
  ...(nueva ? [{ k: 'tipo', l: 'Tipo de auditoría', t: 'sel', op: desde(TIPOS_AUDITORIA), req: true, ancho: true } as Campo] : []),
  { k: 'vigencia', l: 'Vigencia', t: 'num', req: true, max: 2100, ayuda: 'Año que se audita.' },
  { k: 'codigo', l: 'Código', t: 'texto', ayuda: nueva ? 'Si lo dejas vacío, se asigna uno.' : undefined },
  { k: 'inicio', l: 'Inicio', t: 'fecha' },
  { k: 'fin', l: 'Terminación', t: 'fecha' },
  { k: 'equipo', l: 'Equipo auditor', t: 'texto', ancho: true },
  { k: 'objetivo', l: 'Objetivo', t: 'largo' },
  { k: 'alcance', l: 'Alcance', t: 'largo' },
];

const TRES = op([1, 'Adecuado'], [2, 'Parcial'], [3, 'Inadecuado']);
const conControl = (v: any) => !!v.control?.trim();
export const riesgo = (tipo: string, catalogo: { id: number; grupo: string; texto: string }[] = []): Campo[] => [
  ...(tipo === 'AFGR' ? [{ k: 'macroproceso', l: 'Macroproceso', t: 'sel', req: true, op: op(['financiero', 'Financiero'], ['presupuestal', 'Presupuestal y resultados']) } as Campo] : []),
  { k: 'proceso', l: 'Proceso', t: 'texto', req: true },
  { k: 'descripcion', l: 'Riesgo', t: 'largo', ayuda: '¿Qué podría salir mal?' },
  { k: 'recorrido', l: 'Prueba de recorrido', t: 'largo', ayuda: '¿Qué operación seguiste de principio a fin y qué viste?' },
  { k: 'probabilidad', l: 'Probabilidad', t: 'sel', req: true, op: op([1, 'Baja'], [2, 'Media'], [3, 'Alta']) },
  { k: 'impacto', l: 'Impacto', t: 'sel', req: true, op: op([1, 'Bajo'], [2, 'Medio'], [3, 'Alto']) },
  ...(catalogo.length ? [{ k: 'puntoFiscal', l: 'Riesgo fiscal asociado', t: 'sel', ancho: true, op: catalogo.map((x) => ({ valor: x.id, texto: `${x.grupo}: ${x.texto}` })), ayuda: 'Del catálogo de Función Pública. Déjalo vacío si ninguno aplica.' } as Campo] : []),
  { k: 'fraude', l: 'Es un riesgo de fraude', t: 'bool' },
  { k: '_control', l: 'Control de la entidad', t: 'seccion' },
  { k: 'control', l: 'Control', t: 'largo', ayuda: 'Si no hay control, deja este campo vacío: el diseño y la eficiencia quedan en 3.' },
  { k: 'apropiado', l: '¿Atiende el riesgo?', t: 'sel', op: TRES, si: conControl },
  { k: 'tipoControl', l: 'Tipo de control', t: 'sel', op: op([1, 'Preventivo'], [2, 'Detectivo'], [3, 'Correctivo']), si: conControl },
  { k: 'frecuencia', l: 'Frecuencia', t: 'sel', op: TRES, si: conControl },
  { k: 'segregacion', l: 'Segregación de funciones', t: 'sel', op: TRES, si: conControl },
  { k: 'documentacion', l: 'Documentación', t: 'sel', op: TRES, si: conControl },
  { k: 'clase', l: 'Clase', t: 'sel', op: op([1, 'Automático'], [2, 'Semiautomático'], [3, 'Manual']), si: conControl },
  { k: 'eficiencia', l: 'Eficiencia, después de las pruebas', t: 'sel', ancho: true, si: conControl, op: op([1, 'Funciona'], [2, 'Funciona con deficiencias'], [3, 'No funciona']), ayuda: 'Ten en cuenta si hay evidencia de su uso, si hubo hallazgos materiales y si se repite un hallazgo anterior.' },
];

export const FUENTE: Campo[] = [
  { k: 'norma', l: 'Norma', t: 'texto', req: true, ancho: true, ayuda: 'Escríbela con número y año. Ejemplo: Ley 80 de 1993' },
  { k: 'articulo', l: 'Artículo', t: 'texto', ancho: true },
  { k: 'contenido', l: 'Qué exige', t: 'largo' },
];

export const hallazgo = (tipo: string, papeles: Opcion[] = []): Campo[] => [
  { k: 'titulo', l: 'Título', t: 'texto', req: true, ancho: true },
  { k: 'condicion', l: 'Condición', t: 'largo', ayuda: '¿Qué encontraste? Hechos, fechas y cifras.' },
  { k: 'criterio', l: 'Criterio', t: 'largo', ayuda: '¿Qué debía cumplirse? Cita la norma con número y año.' },
  { k: 'causa', l: 'Causa', t: 'largo', ayuda: '¿Por qué pasó? No basta con decir que no se cumplió la norma.' },
  { k: 'efecto', l: 'Efecto', t: 'largo', ayuda: '¿Qué consecuencia tuvo o puede tener?' },
  ...(papeles.length ? [{ k: 'papeles', l: 'Papeles de trabajo que lo soportan', t: 'varios', op: papeles } as Campo] : []),
  { k: '_incidencia', l: 'Incidencia', t: 'seccion', ayuda: 'Todo hallazgo es administrativo. Marca las demás que apliquen.' },
  { k: 'fiscal', l: 'Fiscal', t: 'bool' },
  { k: 'disciplinario', l: 'Disciplinaria', t: 'bool' },
  { k: 'penal', l: 'Penal', t: 'bool' },
  { k: 'sancionatorio', l: 'Sancionatoria', t: 'bool' },
  { k: 'cuantia', l: 'Cuantía del daño', t: 'dinero', si: (v) => v.fiscal },
  { k: 'responsables', l: 'Presuntos responsables', t: 'texto', si: (v) => v.fiscal },
  ...(tipo === 'AFGR' || tipo === 'AC'
    ? ([
        { k: '_efecto', l: tipo === 'AFGR' ? 'Efecto en la opinión' : 'Efecto en el concepto', t: 'seccion', ayuda: 'Se compara con la materialidad.' },
        ...(tipo === 'AFGR' ? [{ k: 'afecta', l: 'Afecta', t: 'sel', op: op(['ninguno', 'Ninguno'], ['financiero', 'Estados financieros'], ['presupuestal', 'Presupuesto']) }] : []),
        { k: 'efectoTipo', l: 'Tipo', t: 'sel', op: op(['incorreccion', 'Incorrección'], ['imposibilidad', 'Imposibilidad de obtener evidencia']), si: (v: any) => tipo === 'AC' || (v.afecta && v.afecta !== 'ninguno') },
        { k: 'efectoValor', l: 'Valor', t: 'dinero', si: (v: any) => tipo === 'AC' || (v.afecta && v.afecta !== 'ninguno') },
        { k: 'cualitativo', l: 'Es material por su naturaleza, sin importar el valor', t: 'bool' },
      ] as Campo[])
    : []),
  { k: '_respuesta', l: 'Contradicción', t: 'seccion', ayuda: 'Llénalo cuando el auditado responda el informe preliminar.' },
  { k: 'respuesta', l: 'Respuesta del auditado', t: 'largo' },
  { k: 'analisis', l: 'Análisis de la respuesta', t: 'largo' },
  { k: 'estado', l: 'Estado', t: 'sel', op: desde(ESTADOS_HALLAZGO) },
];

export const TIPOS_BENEFICIO: Record<string, string> = { ahorro: 'Ahorro', recuperacion: 'Recuperación', compensacion: 'Compensación o mitigación', cualificable: 'Cualificable (sin valor en pesos)' };
export const BENEFICIO: Campo[] = [
  { k: 'tipo', l: 'Tipo', t: 'sel', req: true, op: desde(TIPOS_BENEFICIO) },
  { k: 'valor', l: 'Valor', t: 'dinero', si: (v) => v.tipo !== 'cualificable' },
  { k: 'descripcion', l: 'Descripción', t: 'largo', req: true },
];
/** Marcas de uso común. La guía deja que cada equipo defina las suyas en mesa de trabajo. */
export const MARCAS: Opcion[] = ['✓ Verificado', 'Σ Sumado', '© Cotejado con el documento original', '≠ Presenta diferencias', '○ Confirmado con un tercero', '◊ Inspeccionado en el sitio', '? Pendiente de soporte'].map((x) => ({ valor: x, texto: x }));
export const papel = (otros: Opcion[]): Campo[] => [
  { k: 'nombre', l: 'Nombre', t: 'texto', req: true, ancho: true },
  { k: 'contenido', l: 'Procedimiento, resultado y conclusión', t: 'largo' },
  { k: 'marcas', l: 'Marcas de auditoría', t: 'varios', op: MARCAS, libre: 'Otras marcas del equipo, separadas por coma' },
  ...(otros.length ? [{ k: 'referencias', l: 'Referencias cruzadas', t: 'varios', op: otros, ayuda: 'Papeles relacionados con este.' } as Campo] : []),
];
export const MEMORIA: Campo[] = [
  { k: 'tema', l: 'Tema', t: 'texto', req: true, ancho: true },
  { k: 'fecha', l: 'Fecha', t: 'fecha', req: true },
  { k: 'asistentes', l: 'Asistentes', t: 'texto' },
  { k: 'desarrollo', l: 'Desarrollo', t: 'largo' },
  { k: 'compromisos', l: 'Compromisos', t: 'largo' },
];
const NIVEL = op(['total', 'Total'], ['parcial', 'Parcial'], ['no', 'No']);
export const accion = (hallazgos: Opcion[]): Campo[] => [
  { k: 'hallazgoId', l: 'Hallazgo que atiende', t: 'sel', op: hallazgos, req: true, ancho: true },
  { k: 'accion', l: 'Acción de mejora', t: 'largo', req: true, ayuda: 'Debe atacar la causa del hallazgo.' },
  { k: 'meta', l: 'Meta', t: 'texto', ayuda: 'Algo que se pueda contar.' },
  { k: 'responsable', l: 'Responsable', t: 'texto' },
  { k: 'inicio', l: 'Inicio', t: 'fecha' },
  { k: 'fin', l: 'Fecha límite', t: 'fecha', req: true },
  { k: '_seg', l: 'Seguimiento', t: 'seccion', ayuda: 'El puntaje del plan solo cuenta acciones con la fecha límite vencida.' },
  { k: 'cumplimiento', l: '¿Se cumplió la acción?', t: 'sel', op: NIVEL },
  { k: 'efectividad', l: '¿Eliminó la causa?', t: 'sel', op: NIVEL },
  { k: 'seguimiento', l: 'Evidencia y comentarios', t: 'largo' },
];
export const actividad = (auditorias: Opcion[]): Campo[] => [
  { k: 'nombre', l: 'Actividad', t: 'texto', req: true, ancho: true },
  { k: 'auditoriaId', l: 'Auditoría', t: 'sel', op: auditorias },
  { k: 'responsable', l: 'Responsable', t: 'texto' },
  { k: 'inicio', l: 'Inicio', t: 'fecha', req: true },
  { k: 'fin', l: 'Fin', t: 'fecha', req: true },
  { k: 'avance', l: 'Avance (%)', t: 'num', max: 100 },
];
export const CONTRATO: Campo[] = [
  { k: 'numero', l: 'Número', t: 'texto', req: true },
  { k: 'modalidad', l: 'Modalidad', t: 'sel', op: ['Licitación pública', 'Selección abreviada', 'Concurso de méritos', 'Mínima cuantía', 'Contratación directa', 'Régimen especial'].map((x) => ({ valor: x, texto: x })) },
  { k: 'contratista', l: 'Contratista', t: 'texto', req: true },
  { k: 'nitContratista', l: 'NIT o cédula', t: 'texto' },
  { k: 'objeto', l: 'Objeto', t: 'largo' },
  { k: 'valorInicial', l: 'Valor inicial', t: 'dinero' },
  { k: 'adiciones', l: 'Adiciones', t: 'dinero' },
  { k: 'pagado', l: 'Pagado', t: 'dinero' },
  { k: 'avance', l: 'Avance (%)', t: 'num', max: 100 },
  { k: 'fecha', l: 'Fecha de firma', t: 'fecha' },
  { k: 'supervisor', l: 'Supervisor o interventor', t: 'texto' },
];

// ---------- Datos propios de cada tipo de auditoría ----------
const OP_ANT = (a: string, b: string, c: string) => op([1, a], [2, b], [3, c]);
export const AFGR: Campo[] = [
  { k: '_k', l: 'Conocimiento de la entidad', t: 'seccion', ayuda: 'Cómo funciona cada macroproceso: responsables, sistemas y operaciones más importantes.' },
  { k: 'conocimientoFinanciero', l: 'Macroproceso financiero', t: 'largo' },
  { k: 'conocimientoPresupuestal', l: 'Macroproceso presupuestal y de resultados', t: 'largo' },
  { k: '_a', l: 'Resultados de la auditoría anterior', t: 'seccion', ayuda: 'Junto con los riesgos y controles, definen el porcentaje sugerido de materialidad.' },
  { k: 'opinionAnterior', l: 'Opinión', t: 'sel', op: OP_ANT('Sin salvedades', 'Con salvedades', 'Negativa, abstención o sin auditoría') },
  { k: 'cfiAnterior', l: 'Control fiscal interno', t: 'sel', op: OP_ANT('Eficiente', 'Con deficiencias', 'Ineficiente o sin evaluar') },
  { k: 'fenecimientoAnterior', l: 'Cuenta', t: 'sel', op: op([1, 'Fenecida'], [3, 'No fenecida o sin pronunciamiento']) },
  { k: '_b', l: 'Materialidad', t: 'seccion', ayuda: 'Elige la base que mejor represente a la entidad, como activos o presupuesto ejecutado.' },
  { k: 'baseFinanciera', l: 'Base, estados financieros', t: 'dinero' },
  { k: 'pctFinanciero', l: 'Porcentaje propio (%)', t: 'num', max: 100, ayuda: 'Opcional. Reemplaza el sugerido.' },
  { k: 'basePresupuestal', l: 'Base, presupuesto', t: 'dinero' },
  { k: 'pctPresupuestal', l: 'Porcentaje propio (%)', t: 'num', max: 100, ayuda: 'Opcional. Reemplaza el sugerido.' },
  { k: 'justificacion', l: 'Justificación de la materialidad', t: 'largo', ayuda: 'Explica la base y el porcentaje elegidos.' },
  { k: '_c', l: 'Gestión y resultados', t: 'seccion', ayuda: 'Califica de 0 a 100 según las pruebas.' },
  { k: 'planeacion', l: 'Planeación y resultados', t: 'num', max: 100 },
  { k: 'contractual', l: 'Gestión contractual', t: 'num', max: 100 },
];
export const AC: Campo[] = [
  { k: 'materia', l: 'Asunto o materia evaluada', t: 'texto', ancho: true },
  { k: 'base', l: 'Valor de la materia', t: 'dinero', ayuda: 'Base para la materialidad.' },
  { k: 'porcentaje', l: 'Porcentaje propio (%)', t: 'num', max: 100, ayuda: 'Opcional. Si lo dejas vacío se usa el de Configuración.' },
  { k: 'limitacion', l: 'Limitaciones para obtener evidencia', t: 'sel', op: op(['ninguna', 'Ninguna'], ['material', 'Importantes, no generalizadas'], ['generalizada', 'Generalizadas']) },
  { k: 'generalizado', l: 'Los incumplimientos son generalizados', t: 'bool' },
  { k: 'cualitativa', l: 'Criterios cualitativos', t: 'largo', ayuda: 'Interés público, naturaleza del gasto, fraude u otros factores que tuviste en cuenta.' },
];
const CINCO = op([1, '1. Muy bajo'], [2, '2. Bajo'], [3, '3. Medio'], [4, '4. Alto'], [5, '5. Muy alto']);
export const AD_CRITERIOS: Campo[] = [
  { k: 'importancia', l: 'Importancia relativa', t: 'sel', op: CINCO }, { k: 'rendicion', l: 'Rendición de cuentas', t: 'sel', op: CINCO },
  { k: 'impacto', l: 'Impacto', t: 'sel', op: CINCO }, { k: 'auditabilidad', l: 'Auditabilidad', t: 'sel', op: CINCO },
  { k: 'apoyo', l: 'Apoyo de las partes interesadas', t: 'sel', op: CINCO }, { k: 'riesgos', l: 'Riesgos', t: 'sel', op: CINCO },
];
export const AD_GENERAL: Campo[] = [
  { k: 'tema', l: 'Tema o política pública', t: 'texto', ancho: true },
  { k: 'enfoque', l: 'Enfoque', t: 'sel', ancho: true, op: op(['sistema', 'Sistema: cómo funciona la gestión'], ['resultados', 'Resultados: si logró lo previsto'], ['problema', 'Problema: por qué ocurre una falla']) },
];
export const AD_PREGUNTA: Campo[] = [
  { k: 'pregunta', l: 'Pregunta de auditoría', t: 'largo', req: true },
  { k: 'criterio', l: 'Criterio o indicador', t: 'largo', ayuda: '¿Contra qué lo vas a comparar?' },
  { k: 'fuente', l: 'Fuente de información', t: 'texto' },
  { k: 'metodo', l: 'Método', t: 'texto', ayuda: 'Entrevista, análisis de datos, visita, encuesta.' },
  { k: '_crema', l: 'Filtro CREMA del indicador', t: 'seccion', ayuda: 'Marca lo que cumple. No tiene que cumplir todo.' },
  { k: 'claro', l: 'Claro', t: 'bool' }, { k: 'relevante', l: 'Relevante', t: 'bool' }, { k: 'economico', l: 'Económico', t: 'bool' },
  { k: 'medible', l: 'Medible', t: 'bool' }, { k: 'adecuado', l: 'Adecuado', t: 'bool' },
  { k: 'conclusion', l: 'Conclusión', t: 'largo' },
];
export const AEF: Campo[] = [
  { k: 'origen', l: 'Origen', t: 'sel', op: ['Denuncia ciudadana', 'Alerta de datos', 'Solicitud de corporación pública', 'Medios de comunicación', 'Decisión del contralor'].map((x) => ({ valor: x, texto: x })) },
  { k: 'radicado', l: 'Radicado', t: 'texto' },
  { k: 'fechaRadicado', l: 'Fecha del radicado', t: 'fecha' },
  { k: 'enfoque', l: 'Enfoque', t: 'sel', op: op(['Cumplimiento', 'Cumplimiento'], ['Financiero', 'Financiero']) },
  { k: 'hechos', l: 'Hechos', t: 'largo' },
];
export const PASOS_AEF: [string, string][] = [
  ['procedencia', 'Análisis de procedencia'], ['aprobacion', 'Aprobación e inclusión en el plan de vigilancia'], ['equipo', 'Asignación del equipo'],
  ['plan', 'Plan de trabajo aprobado'], ['pruebas', 'Aplicación de pruebas'], ['salvaguarda', 'Carta de salvaguarda'],
  ['observaciones', 'Comunicación de observaciones'], ['informe', 'Informe final'],
];
export const CALIDAD: { fase: string; items: [string, string][] }[] = [
  { fase: 'Planeación', items: [['independencia', 'El equipo firmó la declaración de independencia'], ['memorando', 'Hay memorando de asignación con objetivo y fechas'], ['conocimiento', 'Se documentó el conocimiento del sujeto de control'], ['materialidad', 'La materialidad está calculada y justificada'], ['plan', 'El plan de trabajo se aprobó en mesa de trabajo']] },
  { fase: 'Ejecución', items: [['evidencia', 'Cada observación tiene evidencia suficiente y pertinente'], ['elementos', 'Las observaciones tienen condición, criterio, causa y efecto'], ['supervision', 'El supervisor revisó los papeles de trabajo'], ['salvaguarda', 'Se obtuvo la carta de salvaguarda']] },
  { fase: 'Informe y cierre', items: [['mesa', 'Las observaciones se validaron en mesa de trabajo'], ['contradiccion', 'Se analizó la respuesta del auditado'], ['traslados', 'Los hallazgos se entregaron para traslado'], ['publicacion', 'El informe final se comunicó y publicó'], ['mejoramiento', 'Se solicitó el plan de mejoramiento']] },
];
