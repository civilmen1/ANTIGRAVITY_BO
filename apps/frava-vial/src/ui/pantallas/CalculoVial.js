import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { mapaIsovalores } from '../../../../frava-canal/src/draw/isovalores';
import { idsMapas, mapasVial } from '../../draw/mapasVial';
import React from 'react';
import { alternativaVial } from '../datosCostos';
import { Text } from 'react-native';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Boton, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { useTema, F } from '../../../../frava-canal/src/ui/tema';
import { BotonesMemoria, BotonesPlano, compartirDxf, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { vistaVial, modeloCajon, planoVialHtml, planoVialDxf } from '../../draw/planosVial';
import { landXmlVial, dxfCivilVial } from '../../draw/civil3dVial';

// App conserva montadas las herramientas visitadas. Publicar también los
// cálculos inválidos evita exportar la última versión válida por accidente.
const calculos = { georef: { este: '0', norte: '0', azimut: '0' } };
function publicar(tipo, valor) {
  calculos[tipo] = valor;
  suscriptores.forEach(fn => fn());
}
const suscriptores = new Set();
function suscribir(fn) {
  suscriptores.add(fn);
  return () => suscriptores.delete(fn);
}

export function useCalculosCajon(tipo, calculo) {
  React.useEffect(() => {
    publicar(tipo, calculo);
    return () => publicar(tipo, undefined);
  }, [tipo, calculo]);
  return React.useSyncExternalStore(suscribir, () => calculos[tipo === 'cajon' ? 'estructura' : 'cajon']);
}

const coordenadas = { este: ['Este', 'm'], norte: ['Norte', 'm'], azimut: ['Azimut desde el norte, horario', '°'] };

function Planos({ modelo, ...props }) {
  const d = React.useSyncExternalStore(suscribir, () => calculos.georef);
  const cuneta = modelo.tipo === 'cuneta';
  const geo = valoresNumericos(d, Object.keys(coordenadas));
  const valido = Object.values(geo).every(Number.isFinite);
  const xml = meta => {
    const nombre = 'cajon-civil3d.xml';
    const uri = escribirTexto(nombre, landXmlVial(modelo, geo, meta));
    return compartir(uri, { nombre, mimeType: 'application/xml', titulo: 'LandXML (Civil 3D)' });
  };
  return <>
    {(cuneta ? ['seccion'] : ['seccion', 'perfil']).map(vista => {
      const titulo = vista === 'perfil' ? 'Perfil longitudinal' : 'Sección transversal';
      const accion = modelo.tipo + '-' + vista;
      return <React.Fragment key={vista}>
        <Titulo>{titulo}</Titulo>
        <BotonesPlano {...props} accion={accion} titulo={titulo}
          generarHtml={meta => planoVialHtml(modelo, vista, meta)}
          generarDxf={meta => planoVialDxf(modelo, vista, meta)}
          nombreDxf={() => nombreDxf('Vial', accion, new Date())} />
      </React.Fragment>;
    })}
    {!cuneta && <>
      <Titulo>Civil 3D</Titulo>
      <Mensajes mensajes={['Indica las coordenadas del centro de la boca de entrada y el azimut aguas abajo.',
        'Antes de importar, elige en Civil 3D una lista con familia rectangular en Pipe Network Import Settings → Parts List.']} />
      <DatosNumericos campos={Object.keys(coordenadas)} etiquetas={coordenadas} d={d}
        set={k => valor => publicar('georef', { ...calculos.georef, [k]: valor })} />
      {!valido && <Mensajes error mensajes={['Indica tres valores numéricos.']} />}
      <Boton texto="LandXML (Civil 3D)" acento={props.acento} deshabilitado={props.ocupado || !valido}
        onPress={() => props.pedirDescarga(xml, 'landxml-cajon')} />
      <Boton texto="DXF 3D georreferenciado" acento={props.acento} deshabilitado={props.ocupado || !valido}
        onPress={() => props.pedirDescarga(() => compartirDxf('cajon-civil3d.dxf', dxfCivilVial(modelo, geo)), 'dxf3d-cajon')} />
    </>}
  </>;
}

const etiquetas = { '3d': '3D', planta: 'Planta', perfil: 'Perfil', carga: 'Carga',
  velocidad: 'Velocidad', tirante: 'Tirante', corte: 'Cortante' };

export default function CalculoVial({ children, calculo, filas, memoria, tipo, otro, ...props }) {
  const { C } = useTema();
  const { ok, entrada, resultado, errores, avisos, notas } = calculo;
  let modelo, aviso;
  const faltaOtro = tipo !== 'cuneta' && !otro?.ok;
  if (ok && !faltaOtro) {
    try {
      modelo = tipo === 'cuneta' ? { tipo, datos: entrada, agua: resultado }
        : tipo === 'estructura' ? modeloCajon(otro, calculo) : modeloCajon(calculo, otro);
    } catch (error) {
      aviso = error.message;
    }
  }
  const vistas = React.useMemo(() => [
    ...['3d', 'planta', 'perfil'].map(id => ({
      id, etiqueta: etiquetas[id], generar: camara => vistaVial(tipo, calculo, id, camara, otro),
    })),
    ...idsMapas(tipo).map(id => {
      // Al volver a la pestaña, reutilizar la figura mientras no cambie el cálculo.
      let figura;
      return {
        id, etiqueta: etiquetas[id], mapa: true, generar: () => {
          if (!figura) {
            const [mapa] = mapasVial(tipo, calculo, id);
            figura = { xml: mapaIsovalores(mapa), nota: mapa.nota };
          }
          return figura;
        },
      };
    }),
  ], [tipo, calculo, otro]);
  return (
    <PanelDiseno acento={props.acento} valido={ok} vistas={vistas} datos={<>
      {props.cabecera}
      <Titulo n="01">Datos de entrada</Titulo>
      {children}
    </>}>
      <Titulo n="02">Resultados</Titulo>
      <Mensajes mensajes={errores} error />
      {ok && <>
        <Text style={{ fontFamily: F.textoB, color: resultado.cumple ? C.ok : C.mal }}>
          {resultado.cumple ? 'Cumple' : 'No cumple'}
        </Text>
        <Mensajes mensajes={[...avisos, ...notas]} />
        <Resultados valores={filas} />
        {!!resultado.cuantias?.length && <>
          <Titulo>Cuantías de acero</Titulo>
          <Resultados valores={resultado.cuantias.map(([nombre, valor, limite, estado]) =>
            [nombre, valor + ' · Criterio ' + limite, estado])} />
        </>}
      </>}
      <BotonesMemoria {...props} deshabilitado={!ok} generar={meta => memoria(entrada, resultado, meta, otro)} />
      {tipo === 'estructura' && faltaOtro &&
        <Mensajes mensajes={['Abre Alcantarilla cajón y completa sus datos para comparar costos.']} />}
      {tipo !== 'cajon' && <Boton texto="Llevar a la comparación económica" acento={props.acento}
        deshabilitado={!modelo} onPress={() => {
          const alternativa = alternativaVial(modelo);
          props.comparar(alternativa.origen, alternativa);
        }} />}
      {ok && faltaOtro && <>
        <Titulo n="04">Plano</Titulo>
        <Mensajes mensajes={[tipo === 'estructura' ? 'Falta cargar una hidráulica válida del cajón.'
          : 'Abre Estructura y completa sus datos para generar los planos del cajón.']} />
      </>}
      {aviso && <Mensajes mensajes={[aviso]} />}
      {modelo && <Planos {...props} modelo={modelo} />}
    </PanelDiseno>
  );
}
