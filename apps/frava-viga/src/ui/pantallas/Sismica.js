import React from 'react';
import { Opciones, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { calcular, inicialV2 } from '../datos';
import { sismica } from '../../draw/memoriaSismica';
import { armadoSismico } from '../../draw/armadoSismico';
import { PantallaVigaV2 } from './FlexionT';
import { ExportarPlano } from './Plano';

export default function Sismica(props) {
  return <PantallaVigaV2 {...props} memoria={sismica} inicio={inicialV2.sismica}
    resolver={d => calcular('sismica', d)}
    exportaciones={(d, r) => r.totalEstribos > 0 && <ExportarPlano {...props} armado={armadoSismico(d, r)} />}>
    {({ d, set, inputs, acento }) => <>
      <Titulo>Disipación de energía</Titulo>
      <Opciones opciones={[['moderada', 'Moderada · DMO'], ['especial', 'Especial · DES']]}
        valor={d.disipacion} onChange={set('disipacion')} acento={acento} />
      <Titulo>Viga y columnas</Titulo>
      {inputs('b', 'h', 'ln', 'c1', 'c2', 'excentricidad')}
      <Titulo>Materiales y estribos</Titulo>
      {inputs('fc', 'fy', 'fyt', 'recubrimiento', 'estribo', 'ramas')}
      <Titulo>Armado longitudinal</Titulo>
      <Texto>Una capa por cara. Ambos apoyos llevan el mismo armado.</Texto>
      {inputs('diametroSup', 'nSupApoyo', 'nSupCentro', 'diametroInf', 'nInfApoyo', 'nInfCentro')}
      <Titulo>Solicitaciones</Titulo>
      {inputs('wu', 'VuAnalisis')}
    </>}
  </PantallaVigaV2>;
}
