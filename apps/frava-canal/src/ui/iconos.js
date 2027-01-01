import React from 'react';
import Svg, { Path } from 'react-native-svg';

export const SECCION_TRAPECIAL = 'M2 4 L7 16 H17 L22 4';

const TRAZOS = {
  canal: SECCION_TRAPECIAL,
  costos: 'M2 3 V21 H22 M6 17 V11 M11 17 V6 M16 17 V9 M21 17 V4',
  remanso: 'M2 18 L22 13 M2 11 C10 10 15 5 22 6',
  tomas: 'M2 18 H22 M3 15 H8 V11 H14 L19 18 M8 11 V6 H14 V11 M11 6 V11 M2 9 H5',
  rapidas: 'M2 6 H6 L13 17 H19 V14 H22 M2 10 H5 L12 21 H22',
  resalto: 'M2 19 H22 M2 15 H7 C11 15 10 7 15 8 H22 M13 11 Q16 10 18 11',
  transiciones: 'M2 8 H7 C12 8 15 4 22 4 M2 16 H7 C12 16 15 20 22 20 M2 12 H22',
  sifon: 'M2 6 H6 L9 15 H16 L19 6 H22 M2 10 H4 L7 19 H18 L21 10 H22',
  infiltracion: 'M2 4 L6 10 H18 L22 4 M7 13 V20 M4 17 L7 20 L10 17 M17 13 V20 M14 17 L17 20 L20 17',
  alcantarilla: 'M2 15 L7 6 H17 L22 15 M2 20 H22 M8 20 V16 A4 4 0 0 1 16 16 V20 M9 3 H15',
  tomaCanal: 'M2 3 V21 M7 3 V21 M7 9 H10 V15 H7 M10 10 H17 L22 7 M10 14 H17 L22 17 M11 8 V16',
  puenteCanal: 'M2 6 H22 M2 11 H22 M6 11 V19 M18 11 V19 M2 21 Q5 18 8 21 T14 21 T20 21',
  desarenador: 'M2 8 H5 L8 5 H19 V19 H8 L5 16 H2 M15 5 Q15 13 19 15 H22 M10 15 H11 M10 11 H11',
  caudales: 'M3 3 L9 9 V15 L5 21 M21 3 L15 9 V15 L19 21 M12 4 V7 M10 5 L12 7 L14 5',
};

export default function IconoObra({ id, color, trazos }) {
  return (
    <Svg width={48} height={48} viewBox="0 0 24 24">
      <Path d={trazos?.[id] ?? TRAZOS[id]} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
