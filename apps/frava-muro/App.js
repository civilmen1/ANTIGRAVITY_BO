import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import * as config from './src/ui/datosCostos';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import PanelMuro from './src/ui/PanelMuro';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import React from 'react';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Voladizo from './src/ui/pantallas/Voladizo';
import Armado from './src/ui/pantallas/Armado';
import Gravedad from './src/ui/pantallas/Gravedad';
import Gavion from './src/ui/pantallas/Gavion';
import Talud from './src/ui/pantallas/Talud';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const configCostos = { ...config, memoriaCostosHtml, Panel: PanelMuro,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto } };
const PANTALLAS = { costos: Costos, voladizo: Voladizo, armado: Armado, gravedad: Gravedad, gavion: Gavion, talud: Talud };

export default function App() {
  const conectarCostos = useCostos(configCostos);
  return <Armazon conectar={(_, abrirObra) => conectarCostos(abrirObra)} nombre="Muro" prefijo="muro-" version={APP_VERSION}
    descripcion="Muros de contención, gaviones y taludes." proyecto="Contención y taludes"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
