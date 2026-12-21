import React from 'react';
import { DatosNumericos, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { recubrimientos } from '../../calc/cajonEstructura';
import { TITULO_ESTRUCTURA, filasEstructura, memoriaEstructuraHtml } from '../../draw/memoriaEstructura';
import { CAMPOS, inicialEstructura, formularioEstructura, opcionesEstructura } from '../datos';
import CalculoVial from './CalculoVial';

export default function Estructura(props) {
  const { d, r, set } = useHerramienta(inicialEstructura, formularioEstructura);
  const campos = { d, set, etiquetas: CAMPOS };
  return (
    <CalculoVial {...props} accion="memoria-estructura" titulo={TITULO_ESTRUCTURA} calculo={r}
      filas={r.ok && filasEstructura(r.resultado)} memoria={memoriaEstructuraHtml}>
      <DatosNumericos {...campos} campos={['luz', 'altura', 'celdas', 'espesorLosaSuperior', 'espesorLosaInferior', 'espesorMuro', 'relleno']} />
      <Titulo>Materiales y suelo</Titulo>
      <DatosNumericos {...campos} campos={['fc', 'fy', 'gammaConcreto', 'gammaSuelo', 'phiSuelo', 'k', 'heq', 'qadm']} />
      {Object.entries(opcionesEstructura).map(([k, opciones]) => (
        <React.Fragment key={k}>
          <Titulo>{CAMPOS[k][0]}</Titulo>
          <Opciones opciones={opciones} valor={d[k]} onChange={set(k)} acento={props.acento} />
        </React.Fragment>
      ))}
      <Titulo>Recubrimientos</Titulo>
      <DatosNumericos {...campos} campos={Object.keys(recubrimientos)} />
    </CalculoVial>
  );
}
