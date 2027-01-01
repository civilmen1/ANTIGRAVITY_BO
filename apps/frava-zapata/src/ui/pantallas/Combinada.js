import PanelZapata from '../PanelZapata';
import React, { useEffect, useMemo, useState } from 'react';
import { Text } from 'react-native';
import { Texto, Boton, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { acerosZapataCsv, tieneArmado } from '../../draw/acerosZapata';
import { planoZapataHtml, planoZapataDxf } from '../../draw/planosZapata';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, F } from '../../../../frava-canal/src/ui/tema';
import { ResultadoUnion, VerificacionesZapata } from './CalculoZapata';
import { estado } from '../../draw/documentoZapata';
import { resumenCombinada, memoriaCombinadaHtml } from '../../draw/memoriaCombinada';
import { calcular, inicial, campos, completar } from '../datos';
import { OBRAS } from '../menu';

export function Cimentacion({ tipo, base = inicial[tipo], etiquetas = campos, formulario, resumen, memoria, planta, ...props }) {
  const { C } = useTema();
  const [datos, cambiar] = useState(base);
  useEffect(() => {
    if (props.traspaso) cambiar(prev => ({ ...prev, ...props.traspaso }));
  }, [props.traspaso]);
  const set = k => v => cambiar(prev => ({ ...prev, [k]: v }));
  const texto = Object.fromEntries(Object.entries(completar(datos, tipo)).map(([k, v]) => [k, String(v)]));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={etiquetas} d={texto} set={set} />;
  const losa = tipo === 'losaCimentacion';
  const [confirmados, confirmar] = useState(datos);
  useEffect(() => {
    if (!losa || confirmados === datos) return;
    const timer = setTimeout(() => confirmar(datos), 350);
    return () => clearTimeout(timer);
  }, [losa, datos, confirmados]);
  const actual = losa ? confirmados : datos;
  const calculado = useMemo(() => calcular(tipo, actual), [tipo, actual]);
  const salida = actual === datos ? calculado : { ok: false, errores: [], avisos: [], notas: [] };
  const { ok, entrada, resultado: r, errores, avisos, notas } = salida;
  const titulo = OBRAS.find(o => o.id === tipo).titulo;
  const compartirAceros = () => {
    const nombre = tipo + '-aceros.csv';
    const uri = escribirTexto(nombre, acerosZapataCsv(salida));
    return compartir(uri, { nombre, mimeType: 'text/csv', titulo: 'Planilla de aceros' });
  };
  const informe = ok && resumen(entrada, r);
  return <PanelZapata tipo={tipo} caso={salida} acento={props.acento} datos={<>
    <Texto>ACI 318-08, según el texto de NSR-10 Título C</Texto>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Sustituya los valores del ejemplo por los datos del proyecto.</Texto>
    {formulario(inputs, datos, set, cambiar)}
    {!losa && tipo !== 'corrida' && <>
      <Titulo>Materiales y armado</Titulo>
      {inputs('fc', 'fcColumna', 'fy', 'gammaHormigon', 'recubrimiento', 'diametro', 'diametroPasador')}
      {texto.recubrimientoColumna != null && inputs('recubrimientoColumna', 'estriboColumna')}
    </>}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Text style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>Veredicto global · {estado(r.cumple)}</Text>
      {planta && <>
        <Resultados valores={informe.filas.slice(0, 2)} />
        {planta(entrada, r)}
      </>}
      {informe.grupos ? informe.grupos.map(([nombre, valores]) => <React.Fragment key={nombre}>
        <Titulo>{nombre}</Titulo>
        <Resultados valores={valores} />
      </React.Fragment>) : <Resultados valores={planta ? informe.filas.slice(2) : informe.filas} />}
      <ResultadoUnion r={r} />
      <Titulo>Verificaciones</Titulo>
      {informe.criterio && <Texto>{informe.criterio}</Texto>}
      <VerificacionesZapata controles={informe.verificaciones} />
    </>}
    <Mensajes mensajes={avisos} />
    <Mensajes mensajes={notas} />
    {salida?.ok && <Boton texto="Llevar a la comparación económica" onPress={() => props.comparar(tipo, salida.entrada, r)} />}
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={titulo}
      deshabilitado={!ok} generar={meta => memoria(entrada, r, meta)} />
    {ok && (tieneArmado(r) || r.sinAcero) && <>
      <BotonesPlano {...props} accion={tipo} titulo={titulo}
        generarHtml={meta => planoZapataHtml(salida, meta)} generarDxf={meta => planoZapataDxf(salida, meta)}
        nombreDxf={() => nombreDxf('Zapata', tipo, new Date())} />
      {!r.sinAcero && <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado}
        onPress={() => props.pedirDescarga(compartirAceros, 'aceros-' + tipo)} />}
      {tipo === 'combinada' && <Texto>La planilla excluye el acero transversal fuera de las franjas.</Texto>}
    </>}
  </PanelZapata>;
}

function formularioCombinada(inputs) {
  return <>
    <Titulo>Geometría de la zapata</Titulo>
    <Texto>El largo L sigue el eje X. Ambas columnas se centran en el ancho B.</Texto>
    {inputs('L', 'B', 'h', 'a1', 's')}
    {[1, 2].map(i => <React.Fragment key={i}>
      <Titulo>Columna {i} · cargas de servicio</Titulo>
      {inputs('c' + i + 'x', 'c' + i + 'y', 'PD' + i, 'PL' + i)}
    </React.Fragment>)}
    <Titulo>Franjas transversales</Titulo>
    <Texto>Deje el ancho en blanco para usar cx + d limitado por el borde.</Texto>
    {inputs('franja1', 'franja2')}
    <Titulo>Suelo · del estudio geotécnico</Titulo>
    {inputs('qadm', 'Df', 'gammaSuelo')}
  </>;
}

export default function Combinada(props) {
  return <Cimentacion {...props} tipo="combinada" formulario={formularioCombinada}
    resumen={resumenCombinada} memoria={memoriaCombinadaHtml} />;
}
