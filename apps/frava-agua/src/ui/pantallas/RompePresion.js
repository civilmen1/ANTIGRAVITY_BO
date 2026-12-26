import { VACIOS } from '../ejemplos';
import { useEjemplo } from '../useEjemplo';
import React, { useCallback, useEffect } from 'react';
import { DatosNumericos, formato, Mensajes } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { conectarCamara } from '../conexionAduccion';
import { memoriaRompePresionHtml } from '../../draw/memoriaRompePresion';
import { progresiva } from '../../draw/perfilAduccion';
import { valoresNumericos } from '../datosPoblacion';
import { variablesRompePresion } from '../variablesDiseno';
import { TUBERIAS, PanelObraAgua, ResultadosObraAgua, conSugerencia } from './Tanque';

const ETIQUETAS = {
  Q: ['Caudal', 'l/s'], tiempo: ['Tiempo de retención', 'min', { ayuda: '5–10 min. Reglamento NB 689, 6.1.2.' }],
  H: ['Altura útil de agua', 'm', { ayuda: 'Criterio del proyectista.' }], B: ['Ancho', 'm'],
  desnivel: ['Desnivel piezométrico', 'm'], ...TUBERIAS,
};
const INICIAL = VACIOS.rompePresion;

export default function RompePresion(props) {
  const { aduccion, acento } = props;
  const calcular = useCallback((d) => conectarCamara({
    ...valoresNumericos(d, Object.keys(ETIQUETAS)), camara: d.camara,
  }, aduccion), [aduccion]);
  const { d, r, set, setD, controlEjemplo } = useEjemplo('rompePresion', INICIAL, props.poblacion || aduccion, calcular);
  const { camara } = r.entrada;
  useEffect(() => {
    if (d.camara !== camara) setD(prev => ({ ...prev, camara }));
  }, [d.camara, camara, setD]);
  const etiquetas = {
    ...ETIQUETAS,
    Q: conSugerencia(ETIQUETAS.Q, aduccion?.entrada.Q, aduccion && 'Campo vacío: caudal de Aducción.'),
    B: conSugerencia(ETIQUETAS.B, r.B, 'Campo vacío: el ancho será igual al largo de la segunda cámara.'),
    Dentrada: conSugerencia(ETIQUETAS.Dentrada, r.entrada.Dentrada,
      aduccion ? 'Campo vacío: diámetro de entrada de Aducción.' : 'Campo vacío: diámetro de aducción.', aduccion ? 4 : undefined),
    Dsalida: conSugerencia(ETIQUETAS.Dsalida, r.entrada.Dsalida,
      aduccion ? 'Campo vacío: diámetro de salida de Aducción.' : 'Campo vacío: diámetro de aducción.', aduccion ? 4 : undefined),
    desnivel: conSugerencia(ETIQUETAS.desnivel, aduccion ? r.entrada.desnivel : r.desnivel,
      aduccion?.camaras.length ? 'Campo vacío: desnivel piezométrico de Aducción.' : 'Usa la diferencia piezométrica del cálculo de Aducción.'),
  };
  return (
    <PanelObraAgua {...props} r={r} memoria={memoriaRompePresionHtml} datos={<>
      {controlEjemplo}
      <Titulo n="01">Retención y dimensiones</Titulo>
      {!aduccion && <Mensajes mensajes={['Ingresa manualmente los diámetros de entrada y salida y el desnivel piezométrico de la aducción.']} />}
      {aduccion?.camaras.length > 0 && <Opciones
        opciones={aduccion.camaras.map(({ x }, i) => [i, `CRP ${i + 1} · ${progresiva(x)}`])}
        valor={camara} onChange={set('camara')} acento={acento} />}
      <DatosNumericos campos={['Q', 'tiempo', 'H', 'B', 'desnivel']} etiquetas={etiquetas} d={d} set={set} />
      <Titulo n="02">Tuberías</Titulo>
      <DatosNumericos campos={Object.keys(TUBERIAS)} etiquetas={etiquetas} d={d} set={set} />
    </>}>
      <ResultadosObraAgua r={r} filas={[
        ['Volumen', formato(r.volumen, 3), 'm³'], ['Ancho', formato(r.B), 'm'], ['Longitud', formato(r.L), 'm'],
        ['Primera cámara', formato(r.L1), 'm'], ['Segunda cámara', formato(r.L2), 'm'],
        ['Carga de Francis', formato(r.cargaFrancis, 4), 'm'], ['Altura de muros', formato(r.alturaTotal), 'm'],
        ['Desnivel de aducción', formato(r.desnivel), 'm'],
      ]} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular} resultadoActual={r}
        variables={variablesRompePresion} etiquetas={etiquetas} />
    </PanelObraAgua>
  );
}
