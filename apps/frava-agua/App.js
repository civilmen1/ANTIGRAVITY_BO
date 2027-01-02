import React, { useState } from 'react';
import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import { vistasCostos } from '../frava-canal/src/costos/graficasCostos';
import { PanelDiseno } from '../frava-canal/src/ui/panelEsquema';
import * as costos from './src/ui/datosCostos';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import { leerBytes } from './src/data/archivos';
import { escribirXlsx, leerXlsx } from './src/calc/xlsx';
import { filasTexto } from './src/calc/tablaPuntos';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { ZONA_POR_REGION } from './src/calc/poblacion';
import { TRAZOS_AGUA } from './src/ui/iconos';
import { OBRAS } from './src/ui/menu';
import Aduccion from './src/ui/pantallas/Aduccion';
import Bombeo from './src/ui/pantallas/Bombeo';
import Poblacion from './src/ui/pantallas/Poblacion';
import Tanque from './src/ui/pantallas/Tanque';
import RompePresion from './src/ui/pantallas/RompePresion';
import CamarasPurga from './src/ui/pantallas/CamarasPurga';
import Red from './src/ui/pantallas/Red';
import Captacion from './src/ui/pantallas/Captacion';
import Pluvial from './src/ui/pantallas/Pluvial';
import Sumidero from './src/ui/pantallas/Sumidero';
import Sanitario from './src/ui/pantallas/Sanitario';

configurarLeads({ app: APP_ID, version: APP_VERSION });

function PanelCostos({ caso, ...props }) {
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
}

const configCostos = { ...costos, Panel: PanelCostos, memoriaCostosHtml,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt: [null, '0', null, '0.00', '0.00', '0'] } };
const PANTALLAS = { costos: Costos, captacion: Captacion, poblacion: Poblacion, aduccion: Aduccion, bombeo: Bombeo, tanque: Tanque, rompePresion: RompePresion, camarasPurga: CamarasPurga, red: Red, sanitario: Sanitario, pluvial: Pluvial, sumidero: Sumidero };

export default function App() {
  const [poblacion, setPoblacion] = useState(null);
  const [aduccion, setAduccion] = useState(null);
  const conectarCostos = useCostos(configCostos);
  const conectar = (id, abrirObra, region) => ({
    ...conectarCostos(abrirObra),
    aduccion, publicarAduccion: setAduccion,
    poblacion, publicarPoblacion: setPoblacion, zonaInicial: ZONA_POR_REGION[region],
  });
  return <Armazon nombre="Agua" prefijo="" version={APP_VERSION}
    descripcion="Agua potable y alcantarillado." proyecto="Sistema de agua potable"
    obras={OBRAS} trazos={TRAZOS_AGUA} pantallas={PANTALLAS} conectar={conectar} />;
}
