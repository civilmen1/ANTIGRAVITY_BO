import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { svgSeccion } from '../../draw/seccion';
import { vista3dCanal } from '../../draw/vista3d';
import { calcularInfiltracion, comparar, CRITERIOS_R, METODOS_INFILTRACION } from '../../calc/infiltracion';
import {
  ENCABEZADOS_COMPARACION, filasComparacion, memoriaInfiltracionHtml, resultadosInfiltracion, resultadosRevestimiento,
} from '../../draw/memoriaInfiltracion';
import { BotonesMemoria } from '../documento';
import { Campo, Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { C, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, Mensajes, Resultados, useHerramienta } from './Resalto';

const CANAL = ['Q0', 'b', 'Z', 'n', 'S', 'L'];
const REVESTIMIENTO = ['espesor', 'kRevestimiento', 'factorUginchus'];
const OPCIONES_METODO = Object.entries(METODOS_INFILTRACION).map(([id, { nombre }]) => [id, nombre]);
const INICIAL = {
  Q0: '2', b: '1', Z: '1.5', n: '0.025', S: '0.0008', L: '9', metodo: 'ingham', criterioR: undefined,
  revestido: 'no', espesor: '0.10', kRevestimiento: '2e-6', factorUginchus: '', selecciones: {},
};
const ETIQUETAS = {
  ...CAMPOS_CANAL,
  Q0: ['Caudal inicial Q₀', 'm³/s'], Z: ['Talud Z', 'H:1V'], n: ['Manning n'],
  S: ['Pendiente S', 'm/m'], L: ['Longitud del tramo L', 'km'],
  espesor: ['Espesor e', 'm'],
  kRevestimiento: ['Permeabilidad del revestimiento K', 'cm/s', {
    teclado: 'default', ayuda: 'Rango del hormigón según Villón (p. 39) · 10⁻⁷ a 10⁻⁵ cm/s.',
  }],
  factorUginchus: ['Factor de Uginchus', undefined, { placeholder: '0.13', ayuda: '0.13 por defecto para 7.5 cm de hormigón.' }],
};

const numero = (texto) => Number(texto.replace(',', '.'));
function calcular(d) {
  const datos = Object.fromEntries(CANAL.map((campo) => [campo, d[campo].trim() ? numero(d[campo]) : NaN]));
  const coeficientesPorMetodo = Object.fromEntries(Object.entries(d.selecciones).map(([id, { clase, coeficiente }]) => [
    id, { clase, [METODOS_INFILTRACION[id].clave]: coeficiente?.trim() ? numero(coeficiente) : undefined },
  ]));
  const revestimiento = d.revestido === 'si' ? Object.fromEntries(REVESTIMIENTO.map((campo) =>
    [campo, d[campo].trim() ? numero(d[campo]) : undefined])) : {};
  if (d.revestido === 'si' && revestimiento.espesor == null) revestimiento.espesor = NaN;
  const entrada = { ...datos, ...revestimiento, criterioR: d.criterioR, metodo: d.metodo,
    ...coeficientesPorMetodo[d.metodo], coeficientesPorMetodo };
  const resultado = calcularInfiltracion(entrada);
  return { ...resultado, comparacion: comparar(entrada) };
}

function TablaComparacion({ comparacion }) {
  return (
    <ScrollView horizontal>
      <View>
        <View style={s.fila}>
          {ENCABEZADOS_COMPARACION.map((texto) => <Text key={texto} style={[s.celda, s.encabezado]}>{texto}</Text>)}
        </View>
        {filasComparacion(comparacion).map(([nombre, ...valores]) => (
          <View key={nombre} style={s.fila}>
            <Text style={s.celda}>{nombre}</Text>
            {valores.map((valor, i) => <Text key={ENCABEZADOS_COMPARACION[i + 1]} style={s.celda}>{valor}</Text>)}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export default function Infiltracion(props) {
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL, calcular);
  const metodo = METODOS_INFILTRACION[d.metodo];
  const seleccion = d.selecciones[d.metodo];
  const clase = seleccion?.clase ?? metodo.sueloInicial;
  const suelo = metodo.tabla?.find((fila) => fila.clase === clase);
  const seleccionar = (datos) => setD((prev) => ({
    ...prev, selecciones: { ...prev.selecciones, [d.metodo]: { clase, ...datos } },
  }));
  const avisosComparacion = r.comparacion.flatMap(({ nombre, errores, avisos }) => [
    ...avisos, ...errores.map((mensaje) => `${nombre}: ${mensaje}`),
  ]);

  const seccion = {
    seccion: 'trapezoidal', b: r.b, y: r.y, H: r.y, T: r.T, Tcorona: r.T,
    entrada: { z: r.Z, revestimiento: 'tierra' },
  };
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dCanal(seccion, opciones) },
      { id: 'seccion', etiqueta: 'Sección', generar: () => svgSeccion(seccion) },
    ]}>
      <Titulo n="01">Canal trapezoidal</Titulo>
      <DatosNumericos campos={CANAL} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="02">Método de infiltración</Titulo>
      <Opciones acento={acento} valor={d.metodo} opciones={OPCIONES_METODO} onChange={set('metodo')} />
      {suelo && <>
        <Text style={s.encabezado}>Clase de suelo o material</Text>
        <Opciones acento={acento} valor={clase} opciones={metodo.tabla.map(({ clase }) => [clase, clase])}
          onChange={(nuevaClase) => seleccionar({ clase: nuevaClase })} />
        <Campo etiqueta={`Coeficiente ${metodo.clave}`} unidad={metodo.clave === 'K' ? 'cm/s' : undefined}
          valor={seleccion?.coeficiente ?? String(suelo.defecto)} placeholder={String(suelo.defecto)} teclado="default"
          ayuda={`Valor de tabla seleccionado: ${suelo.defecto} · Villón, p. ${suelo.pagina}. Puedes ingresar otro valor.`}
          onChange={(coeficiente) => seleccionar({ coeficiente })} />
      </>}
      <Text style={s.encabezado}>Criterio de r · Villón, p. 38</Text>
      <Opciones acento={acento} valor={d.criterioR ?? 'promedio'} opciones={CRITERIOS_R}
        onChange={(criterio) => set('criterioR')(criterio === 'promedio' ? undefined : criterio)} />
      <Titulo n="03">Revestimiento</Titulo>
      <Opciones acento={acento} valor={d.revestido} opciones={[['no', 'Sin revestimiento'], ['si', 'Evaluar revestimiento']]}
        onChange={set('revestido')} />
      {d.revestido === 'si' && <DatosNumericos campos={REVESTIMIENTO} etiquetas={ETIQUETAS} d={d} set={set} />}
      <Titulo n="04">Resultados</Titulo>
      {r.ok ? <>
        <Resultados valores={resultadosInfiltracion(r)} />
        {r.revestimiento && <>
          <Text style={s.encabezado}>Pérdidas con revestimiento</Text>
          <Resultados valores={resultadosRevestimiento(r.revestimiento)} />
        </>}
      </> : <Mensajes mensajes={r.errores} error />}
      {r.comparacion.some(({ P }) => P != null) && <>
        <Titulo n="05">Comparación de métodos</Titulo>
        <TablaComparacion comparacion={r.comparacion} />
        <Mensajes mensajes={[...new Set([...r.avisos, ...avisosComparacion])]} />
      </>}
      <BotonesMemoria {...props} accion="memoria-infiltracion" titulo="Memoria de pérdidas por infiltración"
        deshabilitado={!r.ok} generar={(meta) => memoriaInfiltracionHtml(r, meta, r.comparacion)} />
    </PanelDiseno>
  );
}

const s = StyleSheet.create({
  fila: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.linea },
  celda: { width: 115, padding: 8, color: C.tinta, fontFamily: F.mono },
  encabezado: { color: C.tinta, fontWeight: 'bold' },
});
