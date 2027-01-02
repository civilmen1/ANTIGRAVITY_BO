import PanelPavimento from '../PanelPavimento';
import React, { useState } from 'react';
import { Texto, Boton, Campo, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { Mensajes } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { inicial, camposPasadores, camposLosa, alabeo } from '../datos';
import { laminaJuntas } from '../menu';
import { calcularJuntasPlano, planillaJuntas } from '../../draw/planillaJuntas';
import { planoJuntasHtml, planoJuntasDxf } from '../../draw/planoJuntas';

const campos = { ...camposLosa, carriles: ['Número de carriles'], anchoCarril: ['Ancho de carril', 'm'],
  L: ['Longitud de losa', 'm'], P: ['Carga de rueda', 'kN'], separacion: ['Separación de pasadores', 'cm'] };

export default function LaminaJuntas(props) {
  const [edicion, editar] = useState({});
  React.useEffect(() => {
    if (props.rigido?.origen) editar(({ h, k, ...resto }) => resto);
  }, [props.rigido]);
  const { h, k, E: modulo, P, fc, separacion, ancho } = camposPasadores(inicial.pasadores);
  const d = { carriles: 2, anchoCarril: ancho, L: alabeo.L, h: props.rigido ? props.rigido.D / 100 : h,
    k: props.rigido?.k ?? k, E: modulo, P, fc, separacion, diametro: inicial.amarre.diametro,
    fy: inicial.amarre.fy, ...edicion };
  const valores = valoresNumericos(camposPasadores(d, true), Object.keys(d));
  const errores = Object.keys(d).filter(key => valores[key] == null).map(key => 'Complete el campo ' + campos[key][0] + '.');
  const { carriles, anchoCarril, L, diametro, fy, ...pasadores } = valores;
  const calculo = errores.length ? { errores } : calcularJuntasPlano({
    via: { carriles, anchoCarril }, L, pasadores, amarre: { h: pasadores.h, W: anchoCarril, diametro, fy },
  });
  const r = calculo.resultado;
  const kCalculado = props.rigido?.k != null && !('k' in edicion);
  const csv = () => {
    const nombre = 'pavimento-juntas.csv';
    return compartir(escribirTexto(nombre, planillaJuntas(r)), { nombre, mimeType: 'text/csv', titulo: 'Acero por kilómetro' });
  };
  const campo = key => <Campo key={key} etiqueta={campos[key][0]} unidad={campos[key][1]}
    valor={String(d[key])} onChange={v => editar(prev => ({ ...prev, [key]: v }))} />;
  return <PanelPavimento tipo="lamina" caso={calculo} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo n="01">Calzada y losa</Titulo>
    {['carriles', 'anchoCarril', 'L', 'h', 'k', 'E'].map(campo)}
    <Titulo n="02">Pasadores lisos</Titulo>
    {['P', 'fc', 'separacion'].map(campo)}
    <Titulo n="03">Barras de amarre</Titulo>
    <Texto>Se toma el ancho del carril como distancia al borde libre. Con un carril se omiten los amarres.</Texto>
    {['diametro', 'fy'].map(campo)}
  </>}>
    <Mensajes mensajes={calculo.errores} error />
    {r && <>
      <Texto>Esfuerzo portante {r.rp.esfuerzo.toFixed(1)} MPa · Admisible {r.rp.admisible.toFixed(1)} MPa · {r.rp.cumple ? 'Cumple' : 'No cumple'}</Texto>
      <BotonesPlano {...props} principal accion={laminaJuntas.id} titulo={laminaJuntas.titulo}
        generarHtml={meta => planoJuntasHtml(r, { ...meta, kCalculado })} generarDxf={meta => planoJuntasDxf(r, { ...meta, kCalculado })}
        nombreDxf={() => nombreDxf('Pavimento', 'juntas', new Date())} />
      <Boton texto="Descargar planilla por km (CSV)" acento={props.acento} deshabilitado={props.ocupado}
        onPress={() => props.pedirDescarga(csv, 'planilla-juntas')} />
    </>}
  </PanelPavimento>;
}
