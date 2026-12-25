import React, { useCallback } from 'react';
import { DatosNumericos, Mensajes, Resultados, formato, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { calcularTanque, ALTURA_TANQUE, maximoRegulacion } from '../../calc/tanque';
import { memoriaTanqueHtml } from '../../draw/memoriaTanque';
import { TEXTOS, laminaAguaHtml, dxfAgua, vistaOrtogonalAgua } from '../../draw/planosAgua';
import { vista3dAgua } from '../../draw/vista3dAgua';
import { valoresNumericos } from '../datosPoblacion';
import { variablesTanque } from '../variablesDiseno';

const INICIAL = {
  Qmaxd: '', alimentacion: 'gravedad', C: '25', t: '1', incendio: 'no', densidad: '', Qi: '',
  duracionIncendio: '', horasReserva: '4', forma: 'circular', H: '2.5', relacion: '1',
  revancha: '0.20', unidades: '', Dentrada: '', Dsalida: '', cargaRebose: '0.10', tiempoLimpieza: '4',
  pendienteFondo: '1', cotaFondo: '', nivelFreatico: '',
};
export const TUBERIAS = {
  Dentrada: ['Diámetro interior de entrada', 'm'],
  Dsalida: ['Diámetro interior de salida', 'm'],
  cargaRebose: ['Carga sobre el rebose', 'm'],
  tiempoLimpieza: ['Tiempo de limpieza', 'h'],
};
const ETIQUETAS = {
  Qmaxd: ['Caudal máximo diario', 'l/s'], C: ['Coeficiente de regulación C', '%'], t: ['Período de regulación', 'd'],
  horasReserva: ['Tiempo de reserva', 'h'], Qi: ['Caudal de incendio', 'l/s'],
  densidad: ['Densidad de población', 'hab/ha', { ayuda: 'Qi = 10, 16 o 32 l/s para densidades < 100, 100–300 o > 300 hab/ha.' }],
  duracionIncendio: ['Duración de incendio', 'h'], H: ['Altura útil de agua H', 'm', { ayuda: ALTURA_TANQUE }],
  relacion: ['Relación L/B'], revancha: ['Revancha', 'm'], unidades: ['Número de unidades'],
  pendienteFondo: ['Pendiente del fondo', '%'], cotaFondo: ['Cota del fondo', 'm'],
  nivelFreatico: ['Cota del nivel freático', 'm'], ...TUBERIAS,
};
export const conSugerencia = ([nombre, unidad, opciones], valor, ayuda) =>
  [nombre, unidad, { ...opciones, placeholder: valor == null ? undefined : formato(valor), ayuda: ayuda ?? opciones?.ayuda }];

export function PanelObraAgua({ r, memoria, datos, children, ...props }) {
  const { titulo, codigo } = TEXTOS[r.obra];
  return (
    <PanelDiseno avisoInicial="Completa el caudal, las dimensiones y las tuberías para ver el esquema."
      datos={datos} acento={props.acento} cabecera={props.cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dAgua(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => vistaOrtogonalAgua(r, 'planta') },
      { id: 'corte', etiqueta: 'Corte', generar: () => vistaOrtogonalAgua(r, 'corte') },
    ]}>
      {children}
      <BotonesMemoria {...props} accion={`memoria-${r.obra}`} titulo={`Memoria · ${titulo}`}
        deshabilitado={!r.ok} generar={(meta) => memoria(r, meta)} />
      <BotonesPlano {...props} accion={r.obra} titulo={titulo} deshabilitado={!r.ok}
        generarHtml={(meta) => laminaAguaHtml(r, meta)} generarDxf={(meta) => dxfAgua(r, meta)}
        nombreDxf={() => nombreDxf(r.obra, codigo, new Date())} />
    </PanelDiseno>
  );
}

export function ResultadosObraAgua({ r, filas }) {
  return <>
    <Titulo n="03">Resultados</Titulo>
    {r.tuberias && <Resultados valores={[
      ...filas,
      ...['rebose', 'limpieza'].map((clave) => [clave === 'rebose' ? 'Rebose PVC' : 'Limpieza PVC',
        formato(r.tuberias[clave].D == null ? undefined : r.tuberias[clave].D * 1000), 'mm']),
    ]} />}
    <Mensajes mensajes={r.errores} error />
    <Mensajes mensajes={[...r.avisos, ...r.notas]} />
  </>;
}

export default function Tanque(props) {
  const { poblacion, aduccion, acento } = props;
  const diametroLlegada = aduccion?.tramos?.at(-1)?.D;
  const calcular = useCallback((d) => {
    const numeros = valoresNumericos(d, Object.keys(ETIQUETAS));
    return calcularTanque({ ...numeros, Dentrada: numeros.Dentrada ?? diametroLlegada, poblacion,
      alimentacion: d.alimentacion, forma: d.forma, incendio: d.incendio === 'si' });
  }, [poblacion, diametroLlegada]);
  const { d, r, set, setD } = useHerramienta(INICIAL, calcular);
  const etiquetas = {
    ...ETIQUETAS,
    Qmaxd: conSugerencia(ETIQUETAS.Qmaxd, poblacion?.Qmaxd, 'Campo vacío: Qmáx.d de Población.'),
    C: conSugerencia(ETIQUETAS.C, 25, `Rango 15–${maximoRegulacion(d.alimentacion)} %. NB 689, 8.5.1.`),
    Qi: conSugerencia(ETIQUETAS.Qi, r.entrada.Qi || undefined, 'Campo vacío: se usa la densidad ingresada o el Qi de Población.'),
    duracionIncendio: conSugerencia(ETIQUETAS.duracionIncendio, poblacion?.duracionIncendio ?? 2),
    unidades: conSugerencia(ETIQUETAS.unidades, r.entrada.unidades),
    Dentrada: conSugerencia(ETIQUETAS.Dentrada, diametroLlegada),
  };
  return (
    <PanelObraAgua {...props} r={r} memoria={memoriaTanqueHtml} datos={<>
      <Titulo n="01">Capacidad</Titulo>
      <Opciones opciones={[['gravedad', 'Gravedad'], ['bombeo', 'Bombeo']]} valor={d.alimentacion} onChange={set('alimentacion')} acento={acento} />
      <DatosNumericos campos={['Qmaxd', 'C', 't', 'horasReserva']} etiquetas={etiquetas} d={d} set={set} />
      <Opciones opciones={[['no', 'Sin incendio'], ['si', 'Con incendio']]} valor={d.incendio} onChange={set('incendio')} acento={acento} />
      {d.incendio === 'si' && <DatosNumericos campos={['densidad', 'Qi', 'duracionIncendio']} etiquetas={etiquetas} d={d} set={set} />}
      <Titulo n="02">Geometría y tuberías</Titulo>
      <Opciones opciones={[['circular', 'Circular'], ['rectangular', 'Rectangular']]} valor={d.forma} onChange={set('forma')} acento={acento} />
      <DatosNumericos campos={['H', ...(d.forma === 'rectangular' ? ['relacion'] : []), 'revancha', 'unidades',
        ...Object.keys(TUBERIAS), 'pendienteFondo', 'cotaFondo', 'nivelFreatico']} etiquetas={etiquetas} d={d} set={set} />
    </>}>
      <ResultadosObraAgua r={r} filas={[
        ['Regulación', formato(r.Vr, 3), 'm³'], ['Incendio', formato(r.Vi, 3), 'm³'],
        ['Reserva', formato(r.Vre, 3), 'm³'], ['Capacidad adoptada', formato(r.volumen, 3), 'm³'],
        ['Capacidad por unidad', formato(r.volumenUnidad, 3), 'm³'],
        ...(r.D ? [['Diámetro del tanque', formato(r.D, 3), 'm']] :
          [['Ancho', formato(r.B), 'm'], ['Largo', formato(r.L), 'm']]),
        ['Altura de muros', formato(r.alturaTotal), 'm'], ['Caudal por entrada', formato(r.tuberias?.entrada.Q), 'l/s'],
        ...(r.separacionFreatica == null ? [] : [['Fondo sobre nivel freático', formato(r.separacionFreatica), 'm']]),
      ]} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular} resultadoActual={r}
        variables={variablesTanque(d)} etiquetas={etiquetas} />
    </PanelObraAgua>
  );
}
