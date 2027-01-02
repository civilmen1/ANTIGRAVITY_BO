import React from 'react';
import { Texto, Titulo, Opciones } from '../../../../frava-canal/src/ui/piezas';
import { PSI_MPA } from '../../calc/aashto93';
import { filasRigido, memoriaRigidoHtml } from '../../draw/memoriaRigido';
import { PlanoPavimento, useVia } from './Flexible';
import CalculoPavimento, { Alternativa, Campos, Cuadro, Diseno, Drenaje, Estaciones, usePavimento } from './CalculoPavimento';

// DAP-04 p. 29 expresa E en ksi. Mostrar los intervalos en MPa como el formulario.
const guiaLS = [['Material', 'E ≈ MPa', 'LS'], ...[
  ['Base con cemento', 1000, 2000, '0–1'], ['Grava cemento', 500, 1000, '0–1'],
  ['Base con asfalto', 350, 1000, '0–1'], ['Mezcla estabilizada con asfalto', 40, 300, '0–1'],
  ['Cal', 20, 70, '1–3'], ['Granular sin tratar', 15, 45, '1–3'], ['Suelo fino o natural', 3, 40, '2–3'],
].map(([material, min, max, ls]) => [material, [min, max].map(x => Math.round(x * 1000 / PSI_MPA)).join('–'), ls])];

export default function Rigido(props) {
  const { d, cambiar, calculo } = usePavimento('rigido', props.transito);
  const datos = { d, cambiar, acento: props.acento };
  const { Mr, estaciones, LS, roca, subbase, k, ...comunes } = d;
  const carretera = useVia();
  return <CalculoPavimento {...props} via={carretera.via} tipo="rigido" calculo={calculo} filas={filasRigido} memoria={memoriaRigidoHtml}>
    <Texto>Ejemplo inicial · DAP-04 p. 42–43</Texto>
    <Texto>Si solo dispone de W18 flexible, divídalo entre 0.67 para el rígido (DAP-04 p. 40).</Texto>
    <Diseno {...datos} />
    <Titulo>Concreto</Titulo>
    <Opciones acento={props.acento} opciones={[[false, 'S’c promedio'], [true, 'MR especificado']]}
      valor={'MR' in d} onChange={usar => {
        if (usar === ('MR' in d)) return;
        const { Sc, MR, CV, IQI, ...otros } = d;
        cambiar(usar ? { ...otros, MR: '', CV: '', IQI: 1.10 } : { ...otros, Sc: '' });
      }} />
    <Campos {...datos} lista={'MR' in d ? ['MR', 'CV', 'IQI'] : ['Sc']} />
    <Alternativa {...datos} claves={['Ec', 'fc']} />
    <Titulo>Transferencia J · DAP-04 p. 37</Titulo>
    <Texto>Berma asfáltica sin anclar o de concreto anclada. Sí y no indican si hay dispositivos de transferencia.</Texto>
    <Cuadro filas={[
      ['Pavimento', 'Asfalto sí', 'Asfalto no', 'Anclada sí', 'Anclada no'],
      ['Con juntas', '3.2', '3.8–4.4', '2.5–3.1', '3.6–4.2'],
      ['Refuerzo continuo', '2.9–3.2', 'N/A', '2.3–2.9', 'N/A'],
    ]} />
    <Campos {...datos} lista={['J']} />
    <Drenaje />
    <Campos {...datos} lista={['Cd']} />
    <Titulo>Apoyo de la losa</Titulo>
    <Opciones opciones={[[false, 'Calcular k'], [true, 'Ingresar k']]} valor={k != null}
      acento={props.acento} onChange={directo => {
        if (directo !== (k != null)) cambiar(directo ? { ...comunes, k: '' } : { ...comunes, Mr: '', LS: 0 });
      }} />
    {k != null ? <Campos {...datos} lista={['k']} /> : <>
      <Estaciones {...datos} />
      <Texto>Deje la profundidad vacía si no hay roca conocida.</Texto>
      <Campos {...datos} lista={['roca']} />
      <Opciones opciones={[[true, 'Con subbase'], [false, 'Sin subbase']]} valor={!!subbase}
        acento={props.acento} onChange={con => cambiar(con ? { ...d, subbase: subbase || { espesor: '', E: '' } }
          : { ...comunes, LS, roca, ...(estaciones ? { estaciones: estaciones.map(({ meses, Mr }) => ({ meses, Mr })) } : { Mr }) })} />
      {subbase && <Opciones acento={props.acento} opciones={[[ 'granular', 'Granular'], ['tratada', 'Tratada']]}
        valor={subbase.tipo ?? 'granular'} onChange={tipo => cambiar({ ...d, subbase: { ...subbase, tipo } })} />}
      {subbase && <Campos d={subbase} cambiar={v => cambiar({ ...d, subbase: v })} lista={['espesor', 'E']} />}
      <Titulo>Pérdida de soporte · DAP-04 p. 29</Titulo>
      <Cuadro filas={guiaLS} />
      <Opciones opciones={[0, 1, 2, 3].map(n => [n, 'LS ' + n])} valor={LS}
        onChange={v => cambiar({ ...d, LS: v })} acento={props.acento} />
    </>}
    <PlanoPavimento {...props} {...carretera} tipo="rigido" calculo={calculo} />
  </CalculoPavimento>;
}
