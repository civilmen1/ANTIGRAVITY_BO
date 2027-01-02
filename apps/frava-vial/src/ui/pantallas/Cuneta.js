import React from 'react';
import { DatosNumericos, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { REVESTIMIENTOS } from '../../../../frava-canal/src/calc/canal';
import { TITULO_CUNETA, filasCuneta, memoriaCunetaHtml } from '../../draw/memoriaCuneta';
import { CAMPOS, inicialCuneta, formularioCuneta, LLUVIA } from '../datos';
import CalculoVial from './CalculoVial';

const materiales = [['', 'Personalizado'], ...Object.entries(REVESTIMIENTOS).map(([id, m]) => [id, m.nombre])];

export default function Cuneta(props) {
  const { d, r, set, setD } = useHerramienta(inicialCuneta, formularioCuneta);
  const campos = { d, set, etiquetas: CAMPOS };
  const elegir = revestimiento => setD(prev => ({ ...prev, revestimiento,
    n: revestimiento ? String(REVESTIMIENTOS[revestimiento].n) : prev.n }));
  return (
    <CalculoVial {...props} accion="memoria-cuneta" titulo={TITULO_CUNETA} calculo={r} tipo="cuneta"
      filas={r.ok && filasCuneta(r.resultado)} memoria={memoriaCunetaHtml}>
      <Opciones opciones={[['directo', 'Caudal directo'], ['racional', 'Método racional']]}
        valor={d.metodo} onChange={set('metodo')} acento={props.acento} />
      <DatosNumericos {...campos} campos={d.metodo === 'directo' ? ['Q'] : Object.keys(LLUVIA)} />
      <DatosNumericos {...campos} campos={['fClima', 'z1', 'z2', 'SL', 'h']} />
      <Titulo>Revestimiento</Titulo>
      <Opciones opciones={materiales} valor={d.revestimiento} onChange={elegir} acento={props.acento} />
      <DatosNumericos {...campos} campos={['n']} />
    </CalculoVial>
  );
}
