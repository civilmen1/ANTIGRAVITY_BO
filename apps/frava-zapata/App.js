import React, { useState } from 'react';
import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import * as config from './src/ui/datosCostos';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import PanelZapata from './src/ui/PanelZapata';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Verificar from './src/ui/pantallas/Verificar';
import Dimensionar from './src/ui/pantallas/Dimensionar';
import LosaCimentacion from './src/ui/pantallas/LosaCimentacion';
import Corrida from './src/ui/pantallas/Corrida';
import Medianera from './src/ui/pantallas/Medianera';
import Combinada from './src/ui/pantallas/Combinada';
import Cabezal from './src/ui/pantallas/Cabezal';
import Pilote from './src/ui/pantallas/Pilote';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const configCostos = { ...config, memoriaCostosHtml, Panel: PanelZapata,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto,
    numFmt: [null, '0', null, '0.00', '0.00', '0'] } };
const PANTALLAS = { losaCimentacion: LosaCimentacion, costos: Costos, pilote: Pilote, verificar: Verificar, dimensionar: Dimensionar, combinada: Combinada, medianera: Medianera, corrida: Corrida, cabezal: Cabezal };

export default function App() {
  const conectarCostos = useCostos(configCostos);
  const [traspaso, setTraspaso] = useState(null);
  const conectar = (id, abrirObra) => ({
    ...conectarCostos(abrirObra),
    traspaso: id === 'cabezal' ? traspaso : null,
    usarCabezal: valores => { setTraspaso(valores); abrirObra('cabezal'); },
  });
  return <Armazon nombre="Zapata" prefijo="zapata-" version={APP_VERSION}
    descripcion="Zapatas aisladas, combinadas, medianeras, corridas, losas de cimentación y cabezales de pilotes." proyecto="Cimentaciones"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} conectar={conectar} />;
}
