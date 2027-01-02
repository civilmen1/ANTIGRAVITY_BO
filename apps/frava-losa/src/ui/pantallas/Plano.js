import { papelDibujo } from '../../../../frava-canal/src/ui/tema';
import PanelLosa, { BotonCostos } from '../PanelLosa';
import React, { useState } from 'react';
import { SvgXml } from 'react-native-svg';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { inicial, calcular, campos } from '../datos';
import { esquemaBordes, leyenda, resumenPanel } from '../../draw/memoriaPanel';
import { avisosCuantia } from '../../draw/cuantiasLosa';
import { estado } from '../../draw/documentoLosa';
import { errorPlano, armadoLosa, acerosLosaCsv } from '../../draw/acerosLosa';
import { planoLosaHtml, planoLosaDxf } from '../../draw/planosLosa';

const casos = Array.from({ length: 9 }, (_, i) => [i + 1, 'Caso ' + (i + 1)]);
const calcularDatos = datos => calcular('panel', datos);

export default function Plano(props) {
  const { d, set, r } = useHerramienta(inicial.panel, calcularDatos);
  const [extension, setExtension] = useState('1');
  const metros = valoresNumericos({ extension }, ['extension']).extension;
  const resumen = r.ok && resumenPanel(r.entrada, r.resultado);
  const error = errorPlano(r, metros);
  const modelo = !error && armadoLosa(r, metros);
  const texto = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)]));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const descargar = () => {
    const nombre = 'losa-aceros.csv';
    const uri = escribirTexto(nombre, acerosLosaCsv(modelo));
    return compartir(uri, { nombre, mimeType: 'text/csv', titulo: 'Planilla de aceros' });
  };
  return <PanelLosa tipo="panel" caso={r} medidas={modelo ? { extension: metros } : undefined} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo n="01">Datos del panel</Titulo>
    <Texto>Reemplace los valores de ejemplo por los datos del proyecto.</Texto>
    {inputs('la', 'lb', 'h')}
    <Titulo>Caso de bordes</Titulo>
    <Opciones opciones={casos} valor={d.caso} onChange={set('caso')} acento={props.acento} />
    <SvgXml style={papelDibujo} xml={esquemaBordes(d.caso)} width="100%" height={90} />
    <Texto>lb horizontal, la vertical. {leyenda}</Texto>
    <Titulo>Materiales y armado</Titulo>
    {inputs('fc', 'fy', 'recubrimiento', 'diametro')}
    <Titulo>Cargas y factores</Titulo>
    {inputs('pesoHormigon', 'cargaMuerta', 'cargaViva', 'factorMuerta', 'factorViva')}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={r.errores} error />
    {r.ok && <>
      <Texto>Verificación global · {estado(resumen.controles.every(f => f[2]))}</Texto>
      <Resultados valores={resumen.filas} />
      <Mensajes mensajes={avisosCuantia(resumen.controles)} />
    </>}
    <Mensajes mensajes={r.avisos} />
    <Titulo n="03">Barras superiores</Titulo>
    <Campo etiqueta="Extensión superior · dato del proyectista" unidad="m" valor={extension} onChange={setExtension}
      ayuda="Mida desde la cara del apoyo hacia el panel. La extensión no debe superar la mitad de la luz corta." />
    {r.ok && error && <Mensajes mensajes={[error]} error />}
    <BotonesPlano {...props} principal accion="losa" titulo="Armado del panel" deshabilitado={!modelo}
      generarHtml={meta => planoLosaHtml(modelo, meta)} generarDxf={meta => planoLosaDxf(modelo, meta)}
      nombreDxf={() => nombreDxf('Losa', 'LO-01', new Date())} />
    <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado || !modelo}
      onPress={() => props.pedirDescarga(descargar, 'aceros-losa')} />
    <BotonCostos tipo="panel" caso={r} extension={metros} modelo={modelo} comparar={props.comparar} />
    <Texto>La planilla excluye anclajes, empalmes y ganchos. Los agrega el calculista.</Texto>
  </PanelLosa>;
}
