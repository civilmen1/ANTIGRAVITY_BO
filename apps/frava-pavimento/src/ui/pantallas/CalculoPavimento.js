import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Texto, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { useTema, E, F } from '../../../../frava-canal/src/ui/tema';
import { calcular, campos, inicial, camposLosa, fuentes, origenLosa } from '../datos';
import { OBRAS } from '../menu';

export function usePavimento(tipo, transito) {
  const [d, cambiar] = useState(inicial[tipo]);
  useEffect(() => {
    if (transito) cambiar(prev => ({ ...prev, W18: transito.W18 }));
  }, [transito]);
  const calculo = useMemo(() => calcular(tipo, d), [tipo, d]);
  return { d, cambiar, tipo, calculo };
}

// Los campos editados prevalecen sobre los nuevos resultados de Pavimento rígido.
export function useLosa(tipo, { rigido, acento }) {
  const [edicion, editar] = useState({});
  useEffect(() => {
    if (rigido?.origen) editar(({ h, k, ...resto }) => resto);
  }, [rigido]);
  const heredados = rigido ? { h: rigido.D / 100, ...(tipo === 'amarre' ? {} : { k: rigido.k }) } : {};
  const d = { ...inicial[tipo], ...heredados, ...edicion };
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
  const calculo = calcular(tipo, d);
  return { d, cambiar, tipo, acento, calculo, origenes };
}

export function Campos({ d, cambiar, lista, tipo, origenes }) {
  return lista.map(k => {
    const [etiqueta, unidad] = (fuentes[tipo] ? camposLosa : campos)[k];
    const ayuda = fuentes[tipo] && (origenes?.[k] ?? origenLosa(tipo, k, Number(d[k])));
    return <Campo key={k} ayuda={ayuda === 'Usuario' ? undefined : ayuda}
      teclado={['dTsuperior', 'dTinferior'].includes(k) ? 'default' : 'decimal-pad'}
      etiqueta={etiqueta} unidad={unidad} valor={String(d[k] ?? '')}
      onChange={v => cambiar({ ...d, [k]: v })} />;
  });
}

// El motor recibe únicamente la alternativa visible.
export function Alternativa({ d, cambiar, claves, acento }) {
  const actual = claves.find(k => k in d);
  function elegir(k) {
    if (k === actual) return;
    const nuevo = { ...d, [k]: '' };
    delete nuevo[actual];
    cambiar(nuevo);
  }
  return <>
    <Opciones opciones={claves.map(k => [k, k])} valor={actual} onChange={elegir} acento={acento} />
    <Campos d={d} cambiar={cambiar} lista={[actual]} />
  </>;
}

export function Cuadro({ filas, ancho = 140 }) {
  const { C } = useTema();
  return <ScrollView horizontal style={{ marginBottom: E.medio }}>
    <View>{filas.map((fila, i) => (
      <View key={i} style={{ flexDirection: 'row', backgroundColor: i ? C.blanco : C.tinta }}>
        {fila.map((valor, j) => <Text key={j} style={{ width: j ? ancho : 144, fontFamily: F.textoB,
          color: i ? C.tinta : C.papel, padding: E.pequeno, borderBottomWidth: 1, borderColor: C.linea }}>
          {valor}
        </Text>)}
      </View>
    ))}</View>
  </ScrollView>;
}

export function Diseno({ d, cambiar, acento }) {
  const niveles = [50, 60, 70, 75, 80, 85, 87.5, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 99.9, 99.99, 99.999];
  return <>
    <Campos d={d} cambiar={cambiar} lista={['W18']} />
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

export function Drenaje({ flexible }) {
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
      <Resultados valores={filas(resultado)} />
      {detalle?.(resultado)}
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
