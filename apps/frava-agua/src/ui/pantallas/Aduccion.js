import React, { useCallback, useMemo, useState } from 'react';
import { Text } from 'react-native';
import { Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { DatosNumericos, Mensajes, Resultados, formato } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, crearEstilos, F } from '../../../../frava-canal/src/ui/tema';
import { calcularAduccion, CITAS } from '../../calc/aduccion';
import { MATERIALES, DIAMETROS_PVC, C_ANCLAJE_CONTINUO } from '../../calc/tuberias';
import { progresiva, svgPerfilAduccion, svgPresionesAduccion } from '../../draw/perfilAduccion';
import { codigoHoja, dxfAduccion, laminaAduccionHtml, particionar } from '../../draw/laminaAduccion';
import { vista3dAduccion } from '../../draw/vista3dAduccion';
import { TITULO_MEMORIA, controlesAduccion, memoriaAduccionHtml } from '../../draw/memoriaAduccion';
import { entradaMemoria } from '../../draw/documentoAgua';
import { valoresNumericos } from '../datosPoblacion';
import { OPCIONES_PRESION, variablesAduccion } from '../variablesDiseno';
import TablaPuntos from '../TablaPuntos';
import Exportaciones from '../Exportaciones';
import { leerTablaPuntos, aPerfil } from '../../calc/tablaPuntos';

const INICIAL = {
  filas: [], inicial: '', llegada: '', destino: 'tanque', residual: '', Q: '', Qmaxd: '', estiaje: '',
  material: 'pvc', metodo: 'hw', temperatura: '15', presionTrabajo: '90', recubrimiento: '0.6',
  Dmm: '', D2mm: '', L1: '', e: '', E: '', c: '', vMax: '',
};

const DIAMETROS = DIAMETROS_PVC.map(([pulgadas, mm]) => [String(mm), `${pulgadas}″`]);
const ETIQUETAS = {
  inicial: ['Nivel de agua en la captación', 'm'],
  llegada: ['Cota de llegada', 'm'],
  residual: ['Presión residual en la red', 'm.c.a.', { placeholder: '2', ayuda: CITAS.presion }],
  Q: ['Caudal Q', 'l/s', { ayuda: `Desde Población, usa Qmáx.d para tanque o Qmáx.h para red. ${CITAS.caudal}.` }],
  Qmaxd: ['Qmáx.d para verificar el estiaje', 'l/s'],
  estiaje: ['Caudal de la fuente en estiaje', 'l/s'],
  temperatura: ['Temperatura del agua', '°C', { ayuda: CITAS.dw }],
  Dmm: ['Diámetro interior del primer tramo', 'mm', { placeholder: 'Automático' }],
  D2mm: ['Diámetro interior del segundo tramo', 'mm'],
  L1: ['Longitud del primer tramo', 'm'],
  e: ['Espesor de pared para celeridad', 'mm'],
  E: ['Módulo de elasticidad del fabricante', 'kgf/m²', { ayuda: CITAS.celeridad }],
  c: ['Factor de anclaje c para celeridad', undefined, { placeholder: String(C_ANCLAJE_CONTINUO), ayuda: `Campo vacío: anclaje continuo con μ = 0,30. ${CITAS.celeridad}.` }],
  vMax: ['Velocidad admisible del fabricante', 'm/s', { ayuda: CITAS.velocidad }],
  presionTrabajo: ['Presión de trabajo', 'm.c.a.', { ayuda: 'Presión de trabajo según el fabricante.' }],
};
const NUMERICOS = [...Object.keys(ETIQUETAS), 'recubrimiento'];

function calcularFormulario(d, poblacion, perfil) {
  const { Dmm, D2mm, e, ...numeros } = valoresNumericos(d, NUMERICOS);
  return calcularAduccion({
    ...numeros, poblacion, perfil, material: d.material, metodo: d.metodo, destino: d.destino,
    D: Dmm == null ? undefined : Dmm / 1000,
    D2: D2mm == null ? undefined : D2mm / 1000,
    e: e == null ? undefined : e / 1000,
    nominal: DIAMETROS.some(([mm]) => mm === d.Dmm || mm === d.D2mm),
  });
}

export default function Aduccion(props) {
  const { s } = useTema(estilos);
  const { acento, cabecera, poblacion } = props;
  const [d, setD] = useState(INICIAL);
  const set = (campo) => (valor) => setD((previo) => ({ ...previo, [campo]: valor }));
  const tabla = useMemo(() => leerTablaPuntos(d.filas), [d.filas]);
  const perfil = useMemo(() => aPerfil(tabla), [tabla]);
  const calcular = useCallback((datos) => calcularFormulario(datos, poblacion, perfil), [poblacion, perfil]);
  const r = useMemo(() => calcular(d), [calcular, d]);
  const datosMemoria = () => entradaMemoria('aduccion', d.filas, d, {
    ...Object.fromEntries(Object.entries(ETIQUETAS).map(([campo, [nombre, unidad]]) =>
      [campo, [nombre, unidad, campo === 'Dmm' ? 'Automático' : r.entrada[campo], {
        inicial: CITAS.piezo, llegada: CITAS.piezo, residual: CITAS.presion,
        Q: CITAS.caudal, Qmaxd: CITAS.caudal, Dmm: CITAS.combinacion, temperatura: CITAS.dw,
        E: CITAS.celeridad, c: CITAS.celeridad, presionTrabajo: CITAS.presion,
      }[campo]]])),
    destino: ['Destino', '', r.entrada.destino, CITAS.caudal],
    material: ['Material', '', r.entrada.material, CITAS.combinacion],
    metodo: ['Método de pérdidas', '', r.entrada.metodo, CITAS[r.entrada.metodo]],
    recubrimiento: ['Recubrimiento', 'm', r.entrada.recubrimiento, CITAS.recubrimiento],
  }, INICIAL);
  const hojas = useMemo(() => particionar(r), [r]);
  const [hoja, setHoja] = useState(1);
  const hojaActiva = Math.max(1, Math.min(hoja, hojas.length));
  const qPoblacion = d.destino === 'red' ? poblacion?.Qmaxh : poblacion?.Qmaxd;
  const caudalSugerido = !d.Q.trim() && Number.isFinite(qPoblacion);
  const elegirCombinacion = () => {
    const [a, b] = r.combinacion.tramos;
    setD((previo) => ({
      ...previo, Dmm: String(a.D * 1000), D2mm: String(b.D * 1000), L1: String(a.hasta - a.desde),
    }));
  };
  return (
    <PanelDiseno avisoInicial="Añade los puntos de la aducción para ver el perfil."
      acento={acento} cabecera={cabecera} valido={r.puntos.length > 1} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dAduccion(r, opciones) },
      { id: 'perfil', etiqueta: 'Perfil', generar: () => svgPerfilAduccion(r) },
      { id: 'presiones', etiqueta: 'Presiones', generar: () => svgPresionesAduccion(r) },
    ]} datos={<>
      <Titulo n="01">Perfil y caudal</Titulo>
      <TablaPuntos {...props} tipo="aduccion" filas={d.filas} onChange={set('filas')} tabla={tabla}
        errores={perfil.errores} />
      <Campo etiqueta={ETIQUETAS.inicial[0]} unidad="m" valor={d.inicial} onChange={set('inicial')}
        placeholder={formato(perfil[0]?.[1])} />
      <Campo etiqueta={ETIQUETAS.llegada[0]} unidad="m" valor={d.llegada} onChange={set('llegada')}
        placeholder={formato(perfil.at(-1)?.[1])} />
      <Opciones opciones={[['tanque', 'A tanque'], ['red', 'A red']]} valor={d.destino} onChange={set('destino')} acento={acento} />
      <Campo etiqueta="Caudal Q" unidad="l/s" valor={d.Q} onChange={set('Q')}
        placeholder={caudalSugerido ? qPoblacion.toLocaleString('es-BO', { maximumFractionDigits: 3 }) : undefined}
        ayuda={caudalSugerido ? `${d.destino === 'red' ? 'Qmáx.h' : 'Qmáx.d'} de Población y caudales` : ETIQUETAS.Q[2].ayuda} />
      <DatosNumericos campos={d.destino === 'red' ? ['residual', 'Qmaxd', 'estiaje'] : ['estiaje']}
        etiquetas={ETIQUETAS} d={d} set={set} />

      <Titulo n="02">Tubería</Titulo>
      <Opciones opciones={Object.entries(MATERIALES).map(([id, { nombre }]) => [id, nombre])}
        valor={d.material} onChange={set('material')} acento={acento} />
      <Opciones opciones={[['hw', 'Hazen-Williams'], ['dw', 'Darcy-Weisbach']]}
        valor={d.metodo} onChange={set('metodo')} acento={acento} />
      <Text style={s.nota}>{CITAS[d.metodo]}.</Text>
      {d.metodo === 'dw' && <DatosNumericos campos={['temperatura']} etiquetas={ETIQUETAS} d={d} set={set} />}
      {MATERIALES[d.material].vMax == null && <DatosNumericos campos={['vMax']} etiquetas={ETIQUETAS} d={d} set={set} />}
      <Text style={s.nota}>Clase de presión</Text>
      <Opciones opciones={OPCIONES_PRESION}
        valor={d.presionTrabajo} onChange={set('presionTrabajo')} acento={acento} />
      <DatosNumericos campos={['presionTrabajo']} etiquetas={ETIQUETAS} d={d} set={set} />
      <Text style={s.nota}>Diámetros comerciales de PVC · equivalentes nominales</Text>
      <Opciones opciones={[['', 'Automático'], ...DIAMETROS]} valor={d.Dmm} onChange={(valor) => {
        setD((previo) => ({ ...previo, Dmm: valor, ...(valor ? {} : { D2mm: '', L1: '' }) }));
      }} acento={acento} />
      <DatosNumericos campos={d.Dmm ? ['Dmm', 'D2mm', ...(d.D2mm ? ['L1'] : [])] : ['Dmm']}
        etiquetas={ETIQUETAS} d={d} set={set} />
      <Text style={s.nota}>Recubrimiento sobre la clave · {CITAS.recubrimiento}.</Text>
      <Opciones opciones={[['0.6', '0,60 m'], ['1', '1,00 m']]} valor={d.recubrimiento}
        onChange={set('recubrimiento')} acento={acento} />
      <DatosNumericos campos={['e', ...(d.e ? ['E', 'c'] : [])]} etiquetas={ETIQUETAS} d={d} set={set} />

    </>}>
      <Titulo n="03">Resultados</Titulo>
      {r.tramos.length > 0 && <Resultados valores={[
        ...r.tramos.map(({ D, v }, i) => [`D tramo ${i + 1} · v = ${formato(v, 2)} m/s`, formato(D * 1000, 2), 'mm']),
        ['Cámaras', String(r.camaras.length)], ['Ventosas', String(r.valvulasAire.length)], ['Purgas', String(r.purgas.length)],
        ['Celeridad equivalente', formato(r.celeridad, 1), 'm/s'], ['Tiempo crítico', formato(r.tiempoCritico, 2), 's'],
      ]} />}
      {controlesAduccion(r).map(([criterio, calculado, limite, estado]) => (
        <Text key={criterio} style={s.nota}>{criterio} · Calculado {calculado} · Límite {limite} · {estado}</Text>
      ))}
      {r.combinacion && <>
        <Text style={s.nota}>Alternativa que agota la carga disponible · {r.combinacion.cita}.</Text>
        {r.combinacion.tramos.map((t) => <Text key={t.desde} style={s.nota}>
          D {formato(t.D * 1000, 2)} mm · longitud {formato(t.hasta - t.desde, 2)} m
        </Text>)}
        <Boton texto="Aplicar dos diámetros" onPress={elegirCombinacion} acento={acento} />
      </>}
      <Mensajes mensajes={r.errores} error />
      <Mensajes mensajes={r.avisos} />
      {r.notas?.map((nota) => <Text key={nota} style={s.nota}>{nota}</Text>)}
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular} resultadoActual={r}
        variables={variablesAduccion(d)} etiquetas={{ ...ETIQUETAS,
          presionTrabajo: ['Presión de trabajo', 'm.c.a.', OPCIONES_PRESION], Dmm: ['Primer diámetro', 'mm', DIAMETROS],
          D2mm: ['Segundo diámetro', 'mm', DIAMETROS],
        }} />
      <BotonesMemoria {...props} accion="memoria-aduccion" titulo={TITULO_MEMORIA}
        deshabilitado={!r.ok} generar={(meta) => memoriaAduccionHtml({
          ...r, notas: [...r.notas, ...perfil.rotulos.map(({ progresiva: distancia, texto }) =>
            `Punto ${progresiva(distancia)} · ${texto}`)],
        }, meta, datosMemoria())} />
      {hojas.length > 0 && <>
        <Text style={s.nota}>Hoja para el DXF</Text>
        <Opciones opciones={hojas.map(({ numero }) => [numero, String(numero)])}
          valor={hojaActiva} onChange={setHoja} acento={acento} />
      </>}
      <BotonesPlano {...props} accion="aduccion" titulo="Perfil longitudinal de aducción"
        deshabilitado={!r.ok || !hojas.length}
        generarHtml={(meta) => laminaAduccionHtml(r, meta).html}
        generarDxf={(meta) => dxfAduccion(r, meta, hojaActiva)}
        nombreDxf={() => nombreDxf('aduccion', codigoHoja(hojaActiva), new Date())} />
      <Exportaciones {...props} tipo="aduccion" r={r} tabla={tabla} />
    </PanelDiseno>
  );
}

const estilos = crearEstilos((C) => ({
  nota: { color: C.gris, fontFamily: F.texto, fontSize: 12, marginVertical: 4 },
}));
