import React from 'react';
import { DatosNumericos, Mensajes, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { num } from '../../../../frava-canal/src/draw/numero';
import { recubrimientos } from '../../calc/cajonEstructura';
import { TITULO_ESTRUCTURA, filasEstructura, memoriaEstructuraHtml } from '../../draw/memoriaEstructura';
import { CAMPOS, inicialEstructura, formularioEstructura, opcionesEstructura } from '../datos';
import CalculoVial, { useCalculosCajon } from './CalculoVial';

export default function Estructura(props) {
  const { d, r, set, setD } = useHerramienta(inicialEstructura, formularioEstructura);
  const otro = useCalculosCajon('estructura', r);
  const { B, D, nCeldas } = otro?.entrada ?? {};
  React.useEffect(() => {
    if (otro?.ok) setD(prev => ({ ...prev, luz: String(B), altura: String(D), celdas: String(nCeldas) }));
  }, [otro?.ok, B, D, nCeldas, setD]);
  const campos = { d, set, etiquetas: CAMPOS };
  return (
    <CalculoVial {...props} accion="memoria-estructura" titulo={TITULO_ESTRUCTURA} calculo={r} otro={otro} tipo="estructura"
      filas={r.ok && filasEstructura(r.resultado)} memoria={memoriaEstructuraHtml}>
      {otro?.ok
        ? <Mensajes mensajes={[`Desde hidráulica · ${nCeldas} celda(s) de ${num(B)} × ${num(D)} m`]} />
        : <DatosNumericos {...campos} campos={['luz', 'altura', 'celdas']} />}
      <DatosNumericos {...campos} campos={['espesorLosaSuperior', 'espesorLosaInferior', 'espesorMuro', 'relleno']} />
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
