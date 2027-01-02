import { intervalosK } from '../../calc/ktheta';
import { Cuadro } from '../../../../frava-canal/src/costos/Cuadro';
export { Cuadro };
import { num as numeroVisible } from '../../../../frava-canal/src/draw/numero';
import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { useTema, F } from '../../../../frava-canal/src/ui/tema';
import { calcular, camposPasadores, campos, inicial, camposLosa, fuentes, origenLosa } from '../datos';
import { OBRAS } from '../menu';

export function usePavimento(tipo, transito, base = inicial[tipo], convertir) {
  const [d, cambiar] = useState(base);
  useEffect(() => {
    if (transito) cambiar(prev => tipo === 'transito' ? transito : { ...prev, ...transito });
  }, [tipo, transito]);
  const calculo = useMemo(() => calcular(tipo, convertir ? convertir(d) : d), [tipo, d, convertir]);
  return { d, cambiar, tipo, calculo };
}

// Los campos editados prevalecen sobre los nuevos resultados de Pavimento rígido.
export function useLosa(tipo, { rigido, acento }) {
  const [edicion, editar] = useState({});
  useEffect(() => {
    if (rigido?.origen) editar(({ h, k, ...resto }) => resto);
  }, [rigido]);
  const heredados = rigido ? { h: rigido.D / 100, ...(tipo === 'amarre' ? {} : { k: rigido.k }) } : {};
  const base = tipo === 'pasadores' ? camposPasadores(inicial[tipo]) : inicial[tipo];
  const d = { ...base, ...heredados, ...edicion };
  const cambiar = nuevo => {
    const cambios = {};
    for (const [k, v] of Object.entries(nuevo)) {
      if (k in edicion || v !== d[k]) cambios[k] = v;
    }
    editar(cambios);
  };
  // Los campos de texto se conservan como cadenas incluso cuando se vuelve a escribir el ejemplo.
  const origenes = {};
  for (const [k, v] of Object.entries(edicion)) {
    if (typeof v === 'string') origenes[k] = 'Usuario';
  }
  for (const k of Object.keys(heredados)) {
    if (!(k in edicion)) origenes[k] = rigido.origen ?? 'Pavimento rígido · AASHTO 93';
  }
  const calculo = calcular(tipo, tipo === 'pasadores' ? camposPasadores(d, true) : d);
  return { d, cambiar, tipo, acento, calculo, origenes };
}

export function Campos({ d, cambiar, lista, tipo, origenes }) {
  return lista.map(k => {
    const [etiqueta, unidad] = (fuentes[tipo] ? camposLosa : campos)[k];
    const ayuda = fuentes[tipo] && (origenes?.[k] ?? origenLosa(tipo, k, Number(k === 'separacion' ? camposPasadores(d, true)[k] : d[k])));
    return <Campo key={k} ayuda={ayuda === 'Usuario' ? undefined : ayuda}
      teclado={['pendiente', 'dTsuperior', 'dTinferior'].includes(k) ? 'default' : 'decimal-pad'}
      etiqueta={etiqueta} unidad={unidad} valor={String(d[k] ?? '')}
      onChange={v => cambiar({ ...d, [k]: v })} />;
  });
}

// El motor recibe únicamente la alternativa visible.
export function Alternativa({ d, cambiar, claves, acento, granular }) {
  const actual = claves.find(k => k in d);
  const rangos = granular && intervalosK(granular, d.humedad);
  function elegir(k) {
    if (k === actual) return;
    const nuevo = { ...d, [k]: '' };
    delete nuevo[actual];
    if (actual === 'k1') {
      delete nuevo.k2;
      delete nuevo.humedad;
    }
    if (k === 'k1') Object.assign(nuevo, { k2: '', humedad: '' });
    cambiar(nuevo);
  }
  return <>
    <Opciones opciones={claves.map(k => [k, k === 'k1' ? 'k-θ' : k])} valor={actual} onChange={elegir} acento={acento} />
    <Campos d={d} cambiar={cambiar} lista={actual === 'k1' ? ['k1', 'k2'] : [actual]} />
    {actual === 'k1' && <>
      <Texto>Humedad del ensayo</Texto>
      <Opciones acento={acento} valor={d.humedad} onChange={humedad => cambiar({ ...d, humedad })}
        opciones={[['seca', 'Seca'], ['humeda', 'Húmeda'], ['saturada', 'Saturada']]} />
      {rangos && <Texto>DAP-03 p. {granular === 'base' ? 63 : 65} · k1 de {rangos.k1.join(' a ')} psi · k2 de {rangos.k2.join(' a ')}</Texto>}
    </>}
  </>;
}

export function Diseno({ d, cambiar, acento }) {
  const niveles = [50, 60, 70, 75, 80, 85, 87.5, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 99.9, 99.99, 99.999];
  return <>
    <Campos d={d} cambiar={({ transito, ...manual }) => cambiar(manual)} lista={['W18']} />
    <Texto>Confiabilidad recomendada · DAP-03 p. 53</Texto>
    <Cuadro ancho={92} filas={[
      ['Vía', 'Urbana %', 'Rural %'], ['Autopista', '85–99.9', '80–99.9'],
      ['Arteria principal', '80–99', '75–95'], ['Colectora', '80–95', '75–95'], ['Local', '50–80', '50–80'],
    ]} />
    <Opciones opciones={niveles.map(n => [n, n + '%'])} valor={Number(d.R)}
      onChange={R => cambiar({ ...d, R })} acento={acento} />
    <Campos d={d} cambiar={cambiar} lista={['R', 'So', 'pi', 'pt']} />
  </>;
}

export function Estaciones({ d, cambiar, acento, flexible }) {
  const { Mr, CBR, estaciones, ...resto } = d;
  const guardar = filas => cambiar({ ...resto, estaciones: filas });
  const nueva = () => ({ meses: '', Mr: '' });
  return <>
    <Opciones opciones={[[false, 'Un valor'], [true, 'Por estaciones']]} valor={!!estaciones} acento={acento}
      onChange={v => {
        if (v !== !!estaciones) v ? guardar([nueva(), nueva()]) : cambiar({ ...resto, Mr: '' });
      }} />
    {!estaciones ? (flexible ? <Alternativa d={d} cambiar={cambiar} claves={['Mr', 'CBR']} acento={acento} />
      : <Campos d={d} cambiar={cambiar} lista={['Mr']} />) : <>
      {!flexible && d.subbase && <Texto>E opcional por estación. En blanco se usa E de la subbase.</Texto>}
      {estaciones.map((e, i) => <View key={i}>
        <Texto>Estación {i + 1}</Texto>
        <Campos d={e} lista={!flexible && d.subbase ? ['meses', 'Mr', 'E'] : ['meses', 'Mr']}
          cambiar={v => guardar(estaciones.map((f, j) => j === i ? v : f))} />
        {estaciones.length > 1 && <Boton secundario texto="Quitar estación" onPress={() => guardar(estaciones.filter((_, j) => j !== i))} />}
      </View>)}
      <Texto>Total de meses · {estaciones.reduce((s, e) => s + (Number(String(e.meses).replace(',', '.')) || 0), 0)} / 12</Texto>
      <Boton secundario texto="Agregar estación" onPress={() => guardar([...estaciones, nueva()])} />
    </>}
  </>;
}

export function Drenaje({ flexible }) {
  const [abierto, mostrar] = useState(false);
  const [d, cambiar] = useState({ porosidad: 0.15, permeabilidad: 20, bombeo: 2, pendiente: 4, ancho: 4 });
  const { resultado: r, errores, avisos } = calcular('drenaje', d);
  const valores = flexible ? [
    ['1.40–1.35', '1.35–1.30', '1.30–1.20', '1.20'],
    ['1.35–1.25', '1.25–1.15', '1.15–1.00', '1.00'],
    ['1.25–1.15', '1.15–1.05', '1.00–0.80', '0.80'],
    ['1.15–1.05', '1.05–0.80', '0.80–0.60', '0.60'],
    ['1.05–0.95', '0.95–0.75', '0.75–0.40', '0.40'],
  ] : [
    ['1.25–1.20', '1.20–1.15', '1.15–1.10', '1.10'],
    ['1.20–1.15', '1.15–1.10', '1.10–1.00', '1.00'],
    ['1.15–1.10', '1.10–1.00', '1.00–0.90', '0.90'],
    ['1.10–1.00', '1.00–0.90', '0.90–0.80', '0.80'],
    ['1.00–0.90', '0.90–0.80', '0.80–0.70', '0.70'],
  ];
  const calidad = ['Excelente · 2 h', 'Buena · 1 día', 'Aceptable · 1 semana', 'Mala · 1 mes', 'Muy mala · no drena'];
  return <>
    <Titulo>{flexible ? 'Drenaje m · DAP-03 p. 70' : 'Drenaje Cd · DAP-04 p. 34'}</Titulo>
    <Boton secundario texto={abierto ? 'Ocultar calculadora' : 'Calcular tiempo de drenaje'} onPress={() => mostrar(!abierto)} />
    {abierto && <>
      <Texto>Ejemplo · DAP-03 pp. 70–71 y 75</Texto>
      <Campos d={d} cambiar={cambiar} lista={Object.keys(d)} />
      <Mensajes mensajes={errores} error /><Mensajes mensajes={avisos} />
      {r && <Texto>iR {r.iR.toFixed(2)} % · LR {r.LR.toFixed(2)} m · T50 {numeroVisible(r.T50)} días · {r.calidad}. Elige el coeficiente en la tabla.</Texto>}
    </>}
    <Texto>Tiempo para eliminar el 50 % del agua libre y porcentaje del tiempo cerca de la saturación.</Texto>
    <Cuadro filas={[['Calidad', '<1%', '1–5%', '5–25%', '>25%'], ...valores.map((v, i) => [calidad[i], ...v])]} />
  </>;
}

export default function CalculoPavimento({ PanelPavimento, children, tipo, calculo, filas, memoria, detalle, ...props }) {
  const { C } = useTema();
  const { entrada, resultado, ok, errores, avisos, notas } = calculo;
  const { comunicarRigido } = props;
  useEffect(() => {
    if (tipo === 'rigido') comunicarRigido?.(ok ? resultado : null);
  }, [tipo, ok, resultado, comunicarRigido]);
  return <PanelPavimento tipo={tipo} caso={{ ...calculo, via: props.via }} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    {children}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={[...new Set(errores)]} error />
    <Mensajes mensajes={[...avisos, ...notas]} />
    {ok && <>
      {resultado.cumple != null && <Text style={{ fontFamily: F.textoB, color: resultado.cumple ? C.ok : C.mal }}>
        {resultado.cumple ? 'Cumple' : 'No cumple'}
      </Text>}
      <Resultados valores={filas(resultado, entrada)} />
      {detalle?.(resultado)}
      {(['flexible', 'rigido'].includes(tipo) || (tipo === 'pca' && resultado.h != null)) &&
        <Boton texto="Llevar a la comparación económica" onPress={() => props.comparar(tipo, entrada, resultado)} />}
      {resultado.contraste && <>
        <Titulo>Contraste del tránsito</Titulo>
        <Texto>W18 supuesto {resultado.contraste.W18supuesto.toFixed(0)} · adoptado {resultado.contraste.W18adoptado.toFixed(0)}
          {' · '}{resultado.contraste.diferencia.toFixed(2)} % · {resultado.contraste.cumple ? 'Alcanza' : 'No alcanza'}</Texto>
        <Boton texto={tipo === 'flexible' ? 'Usar SN adoptado en Tránsito' : 'Usar losa adoptada en Tránsito'}
          acento={props.acento} onPress={() => props.usarEstructura({ ...entrada.transito,
            [tipo === 'flexible' ? 'SN' : 'D']: resultado.contraste.adoptado })} />
      </>}
    </>}
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!ok} generar={meta => memoria(entrada, resultado, { ...meta, via: props.via, origenes: props.origenes })} />
  </PanelPavimento>;
}

export function SelectorEditable({ datos, campo, titulo, opciones }) {
  const { d, cambiar, acento } = datos;
  const [manual, elegirManual] = useState(false);
  return <>
    <Titulo>{titulo}</Titulo>
    <Opciones acento={acento} valor={manual ? 'otro' : d[campo]}
      opciones={[...opciones, ['otro', 'Escribir valor']]} onChange={v => {
        elegirManual(v === 'otro');
        if (v !== 'otro') cambiar({ ...d, [campo]: v });
      }} />
    {manual && <Campos {...datos} lista={[campo]} />}
  </>;
}
