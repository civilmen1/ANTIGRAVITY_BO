import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { SECCIONES } from '../../calc/revestimientos';
import { NOMBRES_SECCION } from '../../draw/seccion';
import { svgResalto, memoriaResaltoHtml } from '../../draw/memoriaResalto';
import { laminaResaltoHtml, dxfResalto } from '../../draw/planos';
import { vista3dResalto } from '../../draw/vista3d';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { calcularResaltoUI, camposResalto, INICIAL_RESALTO } from '../herramientas';
import { Campo, Opciones, Titulo } from '../piezas';
import { C, F } from '../tema';

export const OPCIONES_SECCION = SECCIONES.map((tipo) => [tipo, NOMBRES_SECCION[tipo]]);
export const CAMPOS_CANAL = {
  Q: ['Caudal Q', 'm³/s'],
  b: ['Ancho de fondo b', 'm'],
  z: ['Talud z', 'H:1V'],
  D: ['Diámetro D', 'm'],
  p: ['Parámetro p', 'm'],
  y1: ['Tirante aguas arriba y₁', 'm'],
  y2: ['Tirante aguas abajo y₂', 'm'],
};

export const formato = (valor, precision = 3) => Number.isFinite(valor) ? valor.toFixed(precision) : '—';

export function useHerramienta(inicial, calcular) {
  const [d, setD] = useState(inicial);
  const r = useMemo(() => calcular(d), [calcular, d]);
  const set = (clave) => (valor) => setD((prev) => ({ ...prev, [clave]: valor }));
  return { d, r, set, setD };
}

export function DatosNumericos({ campos, etiquetas, d, set }) {
  return campos.map((clave) => {
    const [etiqueta, unidad, extras] = etiquetas[clave];
    return <Campo key={clave} etiqueta={etiqueta} unidad={unidad} valor={d[clave]} onChange={set(clave)} {...extras} />;
  });
}

export function Resultados({ valores }) {
  return (
    <View style={s.grilla}>
      {valores.map(([etiqueta, valor, unidad]) => (
        <View key={etiqueta} style={s.celda}>
          <Text style={s.etiqueta}>{etiqueta}</Text>
          <Text style={s.valor}>{valor}{unidad && valor !== '—' ? <Text style={s.unidad}> {unidad}</Text> : null}</Text>
        </View>
      ))}
    </View>
  );
}

export function Mensajes({ mensajes, error }) {
  return mensajes.map((mensaje) => (
    <Text key={mensaje} style={[s.mensaje, { color: error ? C.mal : C.aviso }]}>{mensaje}</Text>
  ));
}

export function Esquema({ acento, etiqueta, vista, setVista, xml }) {
  return (
    <>
      <Opciones acento={acento} valor={vista} onChange={setVista}
        opciones={[['seccion', etiqueta], ['3d', '3D']]} />
      {xml && (
        <View style={s.figura}>
          <SvgXml xml={xml} width="100%" height="100%" />
        </View>
      )}
      {vista === '3d' && <Text style={s.pieFigura}>Vista isométrica esquemática</Text>}
    </>
  );
}

export default function Resalto(props) {
  const { acento } = props;
  const [vista, setVista] = useState('3d');
  const { d, r, set } = useHerramienta(INICIAL_RESALTO, calcularResaltoUI);
  return (
    <>
      <Titulo n="01">Datos del resalto hidráulico</Titulo>
      <Opciones acento={acento} valor={d.seccion} onChange={set('seccion')} opciones={OPCIONES_SECCION} />
      <DatosNumericos campos={camposResalto(d).slice(0, -1)} etiquetas={CAMPOS_CANAL} d={d} set={set} />
      <Text style={s.etiqueta}>Tirante conocido</Text>
      <Opciones acento={acento} valor={d.conocido} onChange={set('conocido')}
        opciones={[['y1', 'y₁ aguas arriba'], ['y2', 'y₂ aguas abajo']]} />
      <DatosNumericos campos={[d.conocido]} etiquetas={CAMPOS_CANAL} d={d} set={set} />

      <Titulo n="02">Resultados</Titulo>
      {r.ok ? (
        <>
          <Resultados valores={[
            ['Tirante y₁', formato(r.y1), 'm'], ['Tirante y₂', formato(r.y2), 'm'],
            ['Tirante crítico yc', formato(r.yc), 'm'], ['Froude Fr₁', formato(r.Fr1)],
            ['Pérdida ΔE', formato(r.dE), 'm'], ['Eficiencia', formato(r.eficiencia * 100, 1), '%'],
            ['Longitud L', formato(r.L), 'm'], ['Tipo de resalto', r.tipo],
          ]} />
          <Mensajes mensajes={r.avisos} />
          <Esquema acento={acento} etiqueta="Perfil" vista={vista} setVista={setVista}
            xml={vista === '3d' ? vista3dResalto(r) : svgResalto(r)} />
        </>
      ) : <Mensajes mensajes={r.errores} error />}
      <BotonesMemoria {...props} accion="memoria-resalto" titulo="Memoria de resalto hidráulico"
        deshabilitado={!r.ok} generar={(meta) => memoriaResaltoHtml(r, meta)} />
      <BotonesPlano {...props} accion="resalto" titulo="Plano de resalto hidráulico"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaResaltoHtml(r, meta).html}
        generarDxf={(meta) => dxfResalto(r, meta)} nombreDxf={() => nombreDxf('resalto', 'RH-01', new Date())} />
    </>
  );
}

const s = StyleSheet.create({
  grilla: { flexDirection: 'row', flexWrap: 'wrap', padding: 4, backgroundColor: C.aguaClara, borderWidth: 2, borderColor: C.tinta },
  celda: { width: '48%', margin: '1%', padding: 10, backgroundColor: C.blanco },
  etiqueta: { fontFamily: F.textoB, fontSize: 12, color: C.gris, marginBottom: 4 },
  valor: { fontFamily: F.monoB, fontSize: 17, color: C.tinta },
  unidad: { fontFamily: F.mono, fontSize: 12, color: C.gris },
  mensaje: { fontFamily: F.textoB, fontSize: 14, marginTop: 8 },
  pieFigura: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginBottom: 12 },
  figura: { height: 200, marginVertical: 12, borderWidth: 2, borderColor: C.tinta, backgroundColor: C.blanco },
});
