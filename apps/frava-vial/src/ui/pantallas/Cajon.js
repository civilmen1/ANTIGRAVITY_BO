import React from 'react';
import { DatosNumericos, Mensajes, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { ENTRADAS_CAJON } from '../../calc/cajonHidraulica';
import { TITULO_CAJON, filasCajon, memoriaCajonHtml } from '../../draw/memoriaCajon';
import { CAMPOS, corona, inicialCajon, formularioCajon } from '../datos';
import CalculoVial, { useCalculosCajon } from './CalculoVial';

const tipos = Object.keys(ENTRADAS_CAJON).map(id => [id, id]);

export default function Cajon(props) {
  const { d, r, set } = useHerramienta(inicialCajon, formularioCajon);
  const otro = useCalculosCajon('cajon', r);
  const campos = { d, set, etiquetas: CAMPOS };
  return (
    <CalculoVial {...props} accion="memoria-cajon" titulo={TITULO_CAJON} calculo={r} otro={otro} tipo="cajon"
      filas={r.ok && filasCajon(r.entrada, r.resultado)} memoria={memoriaCajonHtml}>
      <DatosNumericos {...campos} campos={['Q', 'fClima', 'B', 'D', 'nCeldas', 'L', 'S', 'n']} />
      <Titulo>Tipo de entrada · HDS-5</Titulo>
      <Opciones opciones={tipos} valor={d.entrada} onChange={set('entrada')} acento={props.acento} />
      <Mensajes mensajes={[ENTRADAS_CAJON[d.entrada].nombre]} />
      <DatosNumericos {...campos} campos={['TW', 'cotaEntrada', 'HWadm', 'vAdm', 'cotaCorona']} />
      {r.entrada.cotaCorona != null && <>
        <Titulo>Sobrevertido</Titulo>
        <DatosNumericos {...campos} campos={corona} />
      </>}
    </CalculoVial>
  );
}
