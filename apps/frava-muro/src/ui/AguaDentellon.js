import React from 'react';
import { Texto, Opciones, Titulo } from '../../../frava-canal/src/ui/piezas';
import { DatosNumericos } from '../../../frava-canal/src/ui/pantallas/Resalto';
import { campos, conSismo } from './datos';

export default function AguaDentellon({ datos, set, acento }) {
  const texto = Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, String(v)]));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  return <>
    <Titulo>Agua en el relleno</Titulo>
    <Texto>Deja 0 si el relleno está drenado</Texto>
    {inputs('nivelAgua')}
    {'gammaSat' in datos && inputs('gammaSat')}
    <Titulo>Dentellón</Titulo>
    <Texto>Deja 0 si no lleva</Texto>
    {inputs('dentellonProfundidad', 'dentellonAncho')}
    {'dentellonX' in datos && <>
      {inputs('dentellonX', 'coberturaFrente', 'phiFundacion', 'gammaFundacion', 'fraccionPasivo')}
      {conSismo(datos) && inputs('fraccionPasivoSismo')}
      {'diametroDentellon' in datos && inputs('diametroDentellon')}
      <Texto>Empuje activo tras el dentellón</Texto>
      <Opciones opciones={[[true, 'Sumar'], [false, 'No sumar']]} valor={datos.activoDentellon}
        onChange={set('activoDentellon')} acento={acento} />
    </>}
  </>;
}
