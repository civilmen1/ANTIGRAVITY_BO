import { num as numeroVisible } from '../../../../frava-canal/src/draw/numero';
import { vistasAgua } from '../../draw/vistasAgua';
import { VACIOS, publicable } from '../ejemplos';
import { useEjemplo } from '../useEjemplo';
import React, { useEffect } from 'react';
import { Alert, Text, View } from 'react-native';
import { Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { useTema, crearEstilos, F } from '../../../../frava-canal/src/ui/tema';
import {
  CITAS, DURACION_INCENDIO, INCREMENTO_DOTACION, K1, NOMBRES_METODOS, PERIODOS_DISENO, ZONAS,
  indiceDesdeCensos,
} from '../../calc/poblacion';
import { svgCaudales, svgProyeccion } from '../../draw/graficosPoblacion';
import {
  INTERPOLACION_K2, TITULO_MEMORIA, memoriaPoblacionHtml, resultadosPoblacion,
} from '../../draw/memoriaPoblacion';
import { CAMPOS_CENSOS, calcularFormulario, dotacionInicial, valoresNumericos } from '../datosPoblacion';
import { variablesPoblacion } from '../variablesDiseno';

const INICIAL = VACIOS.poblacion;

const ETIQUETAS = {
  Po: ['Población actual Po', 'hab'],
  anioBase: ['Año base', undefined, { teclado: 'number-pad' }],
  P1: ['Censo P1', 'hab'],
  P2: ['Censo P2', 'hab'],
  t1: ['Intervalo entre censos t1', 'años'],
  i: ['Índice de crecimiento i', '%', { ayuda: CITAS.indice }],
  t: ['Período de diseño t', 'años'],
  Do: ['Dotación inicial Do', 'l/hab·d'],
  d: ['Incremento anual d', '%', { ayuda: `${INCREMENTO_DOTACION.join('–')} %. ${CITAS.dotacionFutura}` }],
  k1: ['Coeficiente k1', undefined, { ayuda: `${K1.map((n) => n.toFixed(2)).join('–')}. ${CITAS.Qmaxd}` }],
  k2: ['Coeficiente k2'],
  densidad: ['Densidad', 'hab/ha'],
  duracionIncendio: ['Duración', 'h', {
    placeholder: String(DURACION_INCENDIO[0]),
    ayuda: `${DURACION_INCENDIO.join('–')} h. ${CITAS.volumenIncendio}`,
  }],
};
const MODOS_INCENDIO = [['auto', 'Automático'], ['si', 'Sí'], ['no', 'No']];

function TablaPeriodos() {
  const { s } = useTema(estilos);
  return (
    <>
      <Text style={s.nota}>{CITAS.periodos}</Text>
      <View style={s.fila}>
        <Text style={s.componente}>Período (años)</Text>
        <Text style={s.periodo}>{'< 20 000 hab'}</Text>
        <Text style={s.periodo}>{'> 20 000 hab'}</Text>
      </View>
      {Object.entries(PERIODOS_DISENO).map(([componente, periodos]) => (
        <View key={componente} style={s.fila}>
          <Text style={s.componente}>{componente}</Text>
          {periodos.map((rango, i) => <Text key={i} style={s.periodo}>{rango.join('–')}</Text>)}
        </View>
      ))}
    </>
  );
}

export default function Poblacion(props) {
  const { s } = useTema(estilos);
  const { acento, cabecera, zonaInicial } = props;
  const { d, r, set, setD, controlEjemplo } = useEjemplo('poblacion', { ...INICIAL, zona: zonaInicial }, props.poblacion, calcularFormulario);
  const { publicarPoblacion } = props;
  useEffect(() => {
    publicarPoblacion?.(publicable(d, r));
  }, [d, r, publicarPoblacion]);
  const logistica = d.metodo === 'logistica';
  const DoInicial = dotacionInicial(d.zona, r.entrada.Po);
  const k2Ayuda = [
    r.rangoK2 && `Rango para Pf: ${r.rangoK2.map((valor) => valor.toFixed(2)).join('–')}.`,
    `Campo vacío: valor ${INTERPOLACION_K2}. ${CITAS.Qmaxh}.`,
  ].filter(Boolean).join(' ');
  const metodos = Object.entries(NOMBRES_METODOS).map(([id, nombre]) => [
    id, r.metodosPermitidos[id] === 'no' ? `${nombre} · no previsto` : nombre,
  ]);

  function estimarIndice() {
    const { P1, P2, t1 } = valoresNumericos(d, CAMPOS_CENSOS);
    const i = indiceDesdeCensos({ P1, P2, n: t1, metodo: d.metodo });
    if (!Number.isFinite(i)) return Alert.alert('Revisa los censos', 'Ingresa P1, P2 y el intervalo entre ambos con valores positivos.');
    set('i')(String(i));
  }

  return (
    <PanelDiseno avisoInicial="Completa los datos de población para ver la proyección."
      acento={acento} cabecera={cabecera} valido={r.ok} vistas={vistasAgua('poblacion', r, {}, [
      { id: 'proyeccion', etiqueta: 'Proyección', generar: () => svgProyeccion(r, acento) },
      { id: 'caudales', etiqueta: 'Caudales', generar: () => svgCaudales(r, acento) },
    ])} datos={<>
      {controlEjemplo}
      <Titulo n="01">Población actual</Titulo>
      <DatosNumericos campos={['Po', 'anioBase', ...CAMPOS_CENSOS]} etiquetas={ETIQUETAS} d={d} set={set} />
      <Text style={s.nota}>Para la curva logística, P1 y P2 son censos posteriores a Po con intervalos iguales. Para calcular i, usa P1 y P2 y los años que los separan.</Text>
      <Boton texto="Calcular i desde censos" acento={acento} onPress={estimarIndice} deshabilitado={logistica} />

      <Titulo n="02">Proyección</Titulo>
      <Text style={s.nota}>{CITAS.metodos}</Text>
      <Opciones acento={acento} valor={d.metodo} opciones={metodos} onChange={set('metodo')} />
      <DatosNumericos campos={['i', 't']} etiquetas={logistica ? {
        ...ETIQUETAS, i: ['Índice i para comparar métodos', '%', { ayuda: `Opcional para la curva logística. ${CITAS.indice}` }],
      } : ETIQUETAS} d={d} set={set} />
      <TablaPeriodos />

      <Titulo n="03">Dotación</Titulo>
      <Text style={s.nota}>Confirma la zona del proyecto. La app sugiere una zona según el departamento.</Text>
      <Opciones acento={acento} valor={d.zona} opciones={Object.entries(ZONAS)} onChange={set('zona')} />
      <Campo etiqueta={ETIQUETAS.Do[0]} unidad={ETIQUETAS.Do[1]} valor={d.Do} onChange={set('Do')}
        placeholder={DoInicial === undefined ? undefined : String(DoInicial)}
        ayuda={`${r.rangoDotacion ? `Rango para Pf: ${r.rangoDotacion.join('–')} l/hab·d. ` : ''}Campo vacío: punto medio del rango para Po. ${CITAS.dotacion}.`} />
      <DatosNumericos campos={['d']} etiquetas={ETIQUETAS} d={d} set={set} />

      <Titulo n="04">Coeficientes</Titulo>
      <DatosNumericos campos={['k1']} etiquetas={ETIQUETAS} d={d} set={set} />
      <Campo etiqueta={ETIQUETAS.k2[0]} valor={d.k2} onChange={set('k2')}
        placeholder={Number.isFinite(r.k2) ? numeroVisible(r.k2) : undefined} ayuda={k2Ayuda} />

      <Titulo n="05">Incendio</Titulo>
      <Text style={s.nota}>{CITAS.incendio}</Text>
      <Opciones acento={acento} valor={d.incendio} opciones={MODOS_INCENDIO} onChange={set('incendio')} />
      <DatosNumericos campos={['densidad', 'duracionIncendio']} etiquetas={ETIQUETAS} d={d} set={set} />

    </>}>
      <Titulo n="06">Resultados</Titulo>
      {r.ok ? <>
        <Resultados valores={resultadosPoblacion(r)} />
        <Text style={s.nota}>{[CITAS.proyeccion, CITAS.dotacionFutura, CITAS.Qmd, CITAS.Qmaxd, CITAS.Qmaxh, CITAS.volumenIncendio].join(' · ')}</Text>
        <Text style={s.encabezado}>Caudales por componente</Text>
        {r.componentes.map(({ obra, criterio, caudal, fuente }) => (
          <View key={obra} style={s.fila}>
            <View style={s.componente}>
              <Text style={s.encabezado}>{obra}</Text>
              <Text style={s.nota}>{criterio} · {fuente}</Text>
            </View>
            <Text style={s.periodo}>{numeroVisible(caudal)} l/s</Text>
          </View>
        ))}
      </> : <Mensajes mensajes={r.errores} error />}
      <Mensajes mensajes={r.avisos} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcularFormulario}
        resultadoActual={r} variables={variablesPoblacion(r)} etiquetas={ETIQUETAS} />
      <BotonesMemoria {...props} accion="memoria-poblacion" titulo={TITULO_MEMORIA}
        deshabilitado={!r.ok} generar={(meta) => memoriaPoblacionHtml(r, meta)} />
    </PanelDiseno>
  );
}

const estilos = crearEstilos((C) => ({
  nota: { color: C.gris, fontFamily: F.texto, fontSize: 12, marginVertical: 4 },
  fila: { flexDirection: 'row', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderColor: C.linea },
  componente: { flex: 1, color: C.tinta, fontFamily: F.texto },
  periodo: { minWidth: 76, textAlign: 'right', color: C.tinta, fontFamily: F.mono, fontSize: 12 },
  encabezado: { color: C.tinta, fontFamily: F.textoB, marginTop: 4 },
}));
