import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { memoriaTomaHtml } from '../../draw/memoriaToma';
import { laminaTomaHtml, dxfToma } from '../../draw/planos';
import { vista3dToma } from '../../draw/vista3d';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { calcularTomaUI, camposToma, INICIAL_TOMA_POR_TIPO, TIPOS_TOMA } from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { C, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, Esquema, formato, Mensajes, Resultados, useHerramienta } from './Resalto';

const ETIQUETAS = {
  lateral: {
    Q: CAMPOS_CANAL.Q,
    H: ['Carga H', 'm'],
    Z: ['Desnivel Z', 'm'],
    M: ['Coeficiente M'],
    K: ['Contracción K (opcional)'],
    Vr: ['Velocidad del río Vr (opcional)', 'm/s'],
    Vc: ['Velocidad de entrada Vc (opcional)', 'm/s'],
    anchoCanal: ['Ancho del canal (opcional)', 'm'],
    L: ['Longitud del azud L (opcional)', 'm'],
    P: ['Altura del azud P', 'm'],
    Qcrecida: ['Caudal de crecida del azud', 'm³/s'],
    dn: ['Tirante aguas abajo dn (opcional)', 'm'],
  },
  tirolesa: {
    a: ['Luz entre barrotes a', 'm'],
    t: ['Ancho de barrote t', 'm'],
    alfa: ['Inclinación α (opcional)', '°'],
    mu: ['Coeficiente μ (opcional)'],
    b: ['Ancho de rejilla b', 'm'],
    L: ['Longitud adoptada L', 'm'],
    Qmax: ['Caudal de crecida Qmax', 'm³/s'],
    Brio: ['Ancho del río', 'm'],
    Qdis: ['Caudal de diseño Qdis', 'm³/s'],
  },
  galeria: {
    K: ['Conductividad hidráulica K', 'm/s'],
    H: ['Espesor saturado H', 'm'],
    h: ['Tirante en la galería h', 'm'],
    R: ['Radio de influencia R', 'm'],
    Lgaleria: ['Longitud de la galería', 'm'],
  },
};

function resultadosToma(r) {
  if (r.tipo === 'tirolesa') return [
    ['Coeficiente c', formato(r.c, 5)], ['Coeficiente k', formato(r.k, 5)],
    ['Tirante sobre rejilla h', formato(r.h), 'm'],
    ['Longitud necesaria Lnec', formato(r.Lnec), 'm'],
    ['Longitud de diseño', formato(r.Ldiseno), 'm'],
    ['Captación en crecida Qcap', formato(r.Qcap, 5), 'm³/s'],
    ['Longitud de contraste (French)', formato(r.L_FC), 'm'],
  ];
  if (r.tipo === 'galeria') return [
    ['Caudal unitario q', formato(r.q, 6), 'm³/s/m'], ['Caudal Q', formato(r.Q, 6), 'm³/s'],
  ];
  const colchon = r.azud?.colchon?.segunda;
  return [
    ['Ancho libre b', formato(r.b), 'm'], ['Ancho total B', formato(r.B), 'm'],
    ['Número de barrotes', r.barrotes], ['Sumergencia s', formato(r.s)],
    ['Ángulo de entrada α', formato(r.alfa), '°'],
    ['Longitud de transición L', formato(r.transicion?.L), 'm'],
    ...(r.azud ? [['Carga del azud H₀', formato(r.azud.H0), 'm']] : []),
    ...(colchon ? [
      ['Tirante contraído d₁', formato(colchon.d1), 'm'],
      ['Tirante conjugado d₂', formato(colchon.d2), 'm'],
      ['Profundidad del colchón Y', formato(colchon.Y), 'm'],
      ['Longitud del colchón', formato(colchon.longitud), 'm'],
    ] : []),
  ];
}

export function ResultadosObra({ acento, r, obtenerValores, generarVista, generarMemoria }) {
  const [vista, setVista] = useState('3d');
  if (!r.ok) return <Mensajes mensajes={r.errores} error />;

  // Los generadores de esquema son privados en los módulos de memoria.
  const xml = vista === '3d' ? generarVista(r) : generarMemoria().match(/<svg\b[\s\S]*?<\/svg>/)?.[0];
  return (
    <>
      <Resultados valores={obtenerValores(r)} />
      {r.coeficientes.map(({ nombre, valor, estado }) => (
        <Text key={nombre} style={s.coeficiente}>{nombre} = {valor} · {estado}</Text>
      ))}
      <Mensajes mensajes={r.avisos} />
      <Esquema acento={acento} etiqueta="Sección" vista={vista} setVista={setVista} xml={xml} />
    </>
  );
}

export default function Tomas(props) {
  const { acento, meta } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL_TOMA_POR_TIPO.lateral, calcularTomaUI);
  const generar = (datos) => memoriaTomaHtml(r, datos);
  return (
    <>
      <Titulo n="01">Datos de la toma</Titulo>
      <Opciones acento={acento} valor={d.tipo} opciones={TIPOS_TOMA}
        onChange={(tipo) => setD((prev) => tipo === prev.tipo ? prev : INICIAL_TOMA_POR_TIPO[tipo])} />
      <DatosNumericos campos={camposToma(d)} etiquetas={ETIQUETAS[d.tipo]} d={d} set={set} />

      <Titulo n="02">Resultados</Titulo>
      <ResultadosObra acento={acento} r={r} obtenerValores={resultadosToma}
        generarVista={vista3dToma} generarMemoria={() => generar(meta)} />
      <BotonesMemoria {...props} accion="memoria-toma" titulo="Memoria de obra de toma"
        deshabilitado={!r.ok} generar={generar} />
      <BotonesPlano {...props} accion="toma" titulo="Plano de obra de toma"
        deshabilitado={!r.ok} generarHtml={(datos) => laminaTomaHtml(r, datos).html}
        generarDxf={(datos) => dxfToma(r, datos)} nombreDxf={() => nombreDxf('toma', 'TO-01', new Date())} />
    </>
  );
}

const s = StyleSheet.create({
  coeficiente: { fontFamily: F.texto, color: C.tinta, marginTop: 8 },
});
