import React from 'react';
import { Opciones, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { calcular, inicialV2 } from '../datos';
import { torsion } from '../../draw/memoriaTorsion';
import { armadoTorsion } from '../../draw/armadoTorsion';
import { PantallaVigaV2 } from './FlexionT';
import { ExportarPlano } from './Plano';

export default function Torsion(props) {
  return <PantallaVigaV2 {...props} memoria={torsion} inicio={inicialV2.torsion}
    resolver={d => calcular('torsion', d)}
    exportaciones={(d, r) => r.armado && <>
      <Texto>La planilla indica el consumo por metro de viga.</Texto>
      <ExportarPlano {...props} armado={armadoTorsion(d, r)} />
    </>}>
    {({ d, set, inputs, acento }) => <>
      <Titulo>Sección rectangular maciza</Titulo>
      {inputs('b', 'h', 'recubrimiento', 'fc', 'fy', 'fyt')}
      <Titulo>Ala para el umbral y el límite de compatibilidad</Titulo>
      <Opciones opciones={[[0, 'Sin ala'], [1, 'Un lado'], [2, 'Dos lados']]}
        valor={d.ladosAla} onChange={set('ladosAla')} acento={acento} />
      {Number(d.ladosAla) > 0 && inputs('hf')}
      <Titulo>Armado y cara en tracción</Titulo>
      <Opciones opciones={[['superior', 'Superior'], ['inferior', 'Inferior']]}
        valor={d.caraTraccion} onChange={set('caraTraccion')} acento={acento} />
      <Texto>El primer diámetro longitudinal corresponde a la cara en tracción.</Texto>
      {inputs('diametro', 'diametroTorsion', 'estribo', 'ramas')}
      <Titulo>Acciones simultáneas en la misma sección</Titulo>
      {inputs('Mu', 'Vu', 'Tu')}
      <Titulo>Origen del torque</Titulo>
      <Texto>En equilibrio, la estabilidad depende de resistir todo el torque.</Texto>
      <Texto>En compatibilidad, los elementos vecinos pueden tomar las acciones redistribuidas al fisurarse la viga.</Texto>
      <Opciones opciones={[['equilibrio', 'Equilibrio'], ['compatibilidad', 'Compatibilidad']]}
        valor={d.origen} onChange={set('origen')} acento={acento} />
    </>}
  </PantallaVigaV2>;
}
