import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { geom } from '../../calc/canal';
import { svgSeccion } from '../../draw/seccion';
import { calcularTransicion, TIPOS_PERDIDA } from '../../calc/transiciones';
import { memoriaTransicionHtml, COLUMNAS_SECCIONES } from '../../draw/memoriaTransicion';
import { svgPlantaTransicion, laminaTransicionHtml, dxfTransicion } from '../../draw/planos';
import { vista3dTransicion } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { useTema, crearEstilos, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, formato, Mensajes, Resultados, useHerramienta } from './Resalto';

const INICIAL = {
  Q: '5', tipo: 'expansion', bf: '3', nf: '0.015', Sf: '', bc: '5', Zc: '1.5',
  S: '0.0005', n: '0.025', yc: '', dh: '0.10', K: '', tipoPerdida: '', material: 'revestido',
};
const CAMPOS = {
  Q: CAMPOS_CANAL.Q,
  bf: ['Solera rectangular bf', 'm'],
  nf: ['Manning rectangular nf'],
  Sf: ['Pendiente rectangular Sf (opcional)', 'm/m'],
  bc: ['Solera trapezoidal bc', 'm'],
  Zc: ['Talud trapezoidal Zc', 'H:1V'],
  S: ['Pendiente trapezoidal S', 'm/m'],
  n: ['Manning trapezoidal n'],
  yc: ['Tirante trapezoidal yc (opcional)', 'm'],
  dh: ['Desnivel del fondo de f a c', 'm', { teclado: 'numbers-and-punctuation', ayuda: 'Positivo si el fondo baja del canal rectangular al trapezoidal.' }],
  K: ['Coeficiente K (opcional)'],
};
const OPCIONES_K = [
  ['', 'Valor por defecto o K ingresado'],
  ...Object.entries(TIPOS_PERDIDA).map(([id, { nombre }]) => [id, nombre]),
];

function calcularUI(d) {
  const opcionales = ['Sf', 'yc', 'K'];
  const campos = Object.keys(CAMPOS).filter((clave) =>
    !(clave === 'K' && d.tipoPerdida) && !(opcionales.includes(clave) && !d[clave].trim()));
  const entrada = Object.fromEntries(campos.map((clave) => {
    const valor = d[clave].trim();
    return [clave, valor ? Number(valor.replace(',', '.')) : NaN];
  }));
  return calcularTransicion({ ...entrada, tipo: d.tipo, tipoPerdida: d.tipoPerdida || undefined,
    canalTierra: d.material === 'tierra' });
}

function TablaSecciones({ secciones }) {
  const { s } = useTema(estilos);
  return (
    <ScrollView horizontal>
      <View>
        <View style={s.fila}>
          {COLUMNAS_SECCIONES.map(([clave, rotulo]) => <Text key={clave} style={[s.celda, s.encabezado]}>{rotulo}</Text>)}
        </View>
        {secciones.map((seccion) => (
          <View key={seccion.i} style={s.fila}>
            {COLUMNAS_SECCIONES.map(([clave]) => (
              <Text key={clave} style={s.celda}>{formato(seccion[clave], clave === 'i' ? 0 : 3)}</Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export default function Transiciones(props) {
  const { s } = useTema(estilos);
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL, calcularUI);
  const corte = () => {
    const { b, y, T, Z: z, altura } = r.corteMedio;
    return svgSeccion({
      seccion: 'trapezoidal', b, y, H: altura, T, Tcorona: geom(b, altura, z).T,
      entrada: { z, revestimiento: 'tierra' },
    });
  };
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dTransicion(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaTransicion(r) },
      { id: 'seccion', etiqueta: 'Corte', generar: corte },
    ]} datos={<>
      <Titulo n="01">Datos de la transición</Titulo>
      <Opciones acento={acento} valor={d.tipo}
        opciones={[['expansion', 'Expansión · f a c'], ['contraccion', 'Contracción · c a f']]} onChange={set('tipo')} />
      <DatosNumericos campos={['Q', 'bf', 'nf', 'Sf', 'bc', 'Zc', 'yc', ...(d.yc.trim() ? [] : ['S', 'n']), 'dh']}
        etiquetas={CAMPOS} d={d} set={set} />
      <Text style={s.etiqueta}>Material del canal trapezoidal</Text>
      <Opciones acento={acento} valor={d.material}
        opciones={[['revestido', 'Revestido'], ['tierra', 'En tierra']]} onChange={set('material')} />
      <Text style={s.etiqueta}>Coeficiente de pérdida · tabla 1.1</Text>
      <Opciones acento={acento} valor={d.tipoPerdida} opciones={OPCIONES_K} onChange={set('tipoPerdida')} />
      {!d.tipoPerdida && <DatosNumericos campos={['K']} etiquetas={CAMPOS} d={d} set={set} />}

    </>}>
      <Titulo n="02">Resultados</Titulo>
      {r.ok ? (
        <>
          <Resultados valores={[
            ['Recta · 22.5°', formato(r.recta.L), 'm'], ['Recta · 12.5°', formato(r.recta.LHinds), 'm'],
            ['Longitud alabeada', formato(r.alabeada.L), 'm'], ['Tirante rectangular yf', formato(r.yf), 'm'],
            ['Velocidad rectangular Vf', formato(r.Vf), 'm/s'], ['Altura de muro máxima', formato(r.muros[0].altura), 'm'],
          ]} />
          <Mensajes mensajes={r.avisos} />
          <Text style={s.etiqueta}>Secciones en el sentido del flujo</Text>
          <TablaSecciones secciones={r.secciones} />
        </>
      ) : <Mensajes mensajes={r.errores} error />}
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcularUI}
        resultadoActual={r} variables={VARIABLES_DISENO.transiciones(d)} etiquetas={{ ...CAMPOS, tipoPerdida: ["Tipo de transición", null, OPCIONES_K] }} />
      <BotonesMemoria {...props} accion="memoria-transicion" titulo="Memoria de transición"
        deshabilitado={!r.ok} generar={(datos) => memoriaTransicionHtml(r, datos)} />
      <BotonesPlano {...props} accion="transicion" titulo="Plano de transición"
        deshabilitado={!r.ok} generarHtml={(datos) => laminaTransicionHtml(r, datos).html}
        generarDxf={(datos) => dxfTransicion(r, datos)} nombreDxf={() => nombreDxf('transicion', 'TR-01', new Date())} />
    </PanelDiseno>
  );
}

const estilos = crearEstilos((C) => ({
  etiqueta: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginTop: 12, marginBottom: 4 },
  fila: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.linea },
  celda: { width: 68, padding: 6, textAlign: 'right', color: C.tinta, fontFamily: F.texto, fontSize: 12 },
  encabezado: { fontFamily: F.textoB },
}));
