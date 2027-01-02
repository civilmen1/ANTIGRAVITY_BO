import { num as numeroVisible } from '../../draw/numero';
import { vistasCanal, vistasMapas } from '../../draw/disenoCanal';
import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { SECCIONES } from '../../calc/revestimientos';
import { NOMBRES_SECCION } from '../../draw/seccion';
import { svgResalto, memoriaResaltoHtml } from '../../draw/memoriaResalto';
import { laminaResaltoHtml, dxfResalto } from '../../draw/planos';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { calcularResaltoUI, camposResalto, INICIAL_RESALTO } from '../herramientas';
import { Campo, Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { useTema, crearEstilos, F } from '../tema';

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

export const formato = (valor, precision = 3) => Number.isFinite(valor) ? numeroVisible(valor, precision) : '—';
// Una fórmula citada y los parámetros que ingresó el proyectista se conservan íntegros.
export function coeficienteVisible(valor, entrada) {
  if (!Number.isFinite(valor) || Object.values(entrada ?? {}).includes(valor)) return valor;
  if (Number.isInteger(valor)) return valor;
  return formato(valor, Number.isInteger(valor * 10) ? 1 : 2);
}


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
  const { s } = useTema(estilos);
  return (
    <View style={s.grilla}>
      {valores.map(([etiqueta, valor, unidad]) => (
        <View key={etiqueta} style={s.celda}>
          <Text style={s.etiqueta}>{etiqueta}</Text>
          <Text style={s.valor}>{valor}</Text>
          <Text style={s.unidad}>{valor !== '—' ? unidad : ''}</Text>
        </View>
      ))}
    </View>
  );
}

export function Mensajes({ mensajes, error }) {
  const { C, s } = useTema(estilos);
  return mensajes.map((mensaje) => (
    <Text key={mensaje} style={[s.mensaje, { color: error ? C.mal : C.aviso }]}>{mensaje}</Text>
  ));
}

export default function Resalto(props) {
  const { s } = useTema(estilos);
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL_RESALTO, calcularResaltoUI);
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      ...vistasCanal('resalto', r, svgResalto),
      ...vistasMapas('resalto', r),
    ]} datos={<>
      <Titulo n="01">Datos del resalto hidráulico</Titulo>
      <Opciones acento={acento} valor={d.seccion} onChange={set('seccion')} opciones={OPCIONES_SECCION} />
      <DatosNumericos campos={camposResalto(d).slice(0, -1)} etiquetas={CAMPOS_CANAL} d={d} set={set} />
      <Text style={s.etiqueta}>Tirante conocido</Text>
      <Opciones acento={acento} valor={d.conocido} onChange={set('conocido')}
        opciones={[['y1', 'y₁ aguas arriba'], ['y2', 'y₂ aguas abajo']]} />
      <DatosNumericos campos={[d.conocido]} etiquetas={CAMPOS_CANAL} d={d} set={set} />

    </>}>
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
        </>
      ) : <Mensajes mensajes={r.errores} error />}
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcularResaltoUI}
        resultadoActual={r} variables={VARIABLES_DISENO.resalto(d)} etiquetas={CAMPOS_CANAL} />
      <BotonesMemoria {...props} accion="memoria-resalto" titulo="Memoria de resalto hidráulico"
        deshabilitado={!r.ok} generar={(meta) => memoriaResaltoHtml(r, meta)} />
      <BotonesPlano {...props} accion="resalto" titulo="Plano de resalto hidráulico"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaResaltoHtml(r, meta).html}
        generarDxf={(meta) => dxfResalto(r, meta)} nombreDxf={() => nombreDxf('resalto', 'RH-01', new Date())} />
    </PanelDiseno>
  );
}

const estilos = crearEstilos((C) => ({
  grilla: { borderWidth: 1, borderColor: C.linea, borderRadius: 12, overflow: 'hidden', marginBottom: 12 },
  celda: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8, backgroundColor: C.blanco,
    borderBottomWidth: 1, borderColor: C.linea },
  etiqueta: { flexShrink: 1, fontFamily: F.texto, fontSize: 14, lineHeight: 20, color: C.gris },
  valor: { flexShrink: 1, marginLeft: 'auto', maxWidth: '55%', textAlign: 'right', fontFamily: F.monoB, fontSize: 15, color: C.tinta },
  unidad: { minWidth: 72, fontFamily: F.texto, fontSize: 13, color: C.gris },
  mensaje: { fontFamily: F.texto, fontSize: 14, lineHeight: 20, marginVertical: 4, padding: 12,
    backgroundColor: C.papel2, borderRadius: 8 },
}));
