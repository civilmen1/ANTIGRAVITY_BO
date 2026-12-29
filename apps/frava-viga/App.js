import React from 'react';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Flexion from './src/ui/pantallas/Flexion';
import Cortante from './src/ui/pantallas/Cortante';
import Flecha from './src/ui/pantallas/Flecha';
import FlexionT from './src/ui/pantallas/FlexionT';
import FlechaT from './src/ui/pantallas/FlechaT';
import Alternativas from './src/ui/pantallas/Alternativas';
import Sismica from './src/ui/pantallas/Sismica';
import Plano from './src/ui/pantallas/Plano';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const PANTALLAS = { flexion: Flexion, cortante: Cortante, flecha: Flecha,
  flexionT: FlexionT, flechaT: FlechaT, alternativas: Alternativas, plano: Plano, sismica: Sismica };

export default function App() {
  return <Armazon nombre="Viga" prefijo="viga-" version={APP_VERSION}
    descripcion="Vigas de hormigón armado · flexión, cortante y flecha." proyecto="Vigas"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
