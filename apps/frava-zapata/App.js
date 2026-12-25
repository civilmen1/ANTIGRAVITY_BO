import React, { useState } from 'react';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Verificar from './src/ui/pantallas/Verificar';
import Dimensionar from './src/ui/pantallas/Dimensionar';
import Combinada from './src/ui/pantallas/Combinada';
import Cabezal from './src/ui/pantallas/Cabezal';
import Pilote from './src/ui/pantallas/Pilote';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const PANTALLAS = { pilote: Pilote, verificar: Verificar, dimensionar: Dimensionar, combinada: Combinada, cabezal: Cabezal };

export default function App() {
  const [traspaso, setTraspaso] = useState(null);
  const conectar = (id, abrirObra) => ({
    traspaso: id === 'cabezal' ? traspaso : null,
    usarCabezal: valores => { setTraspaso(valores); abrirObra('cabezal'); },
  });
  return <Armazon nombre="Zapata" prefijo="zapata-" version={APP_VERSION}
    descripcion="Zapatas aisladas, combinadas y cabezales de pilotes." proyecto="Cimentaciones"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} conectar={conectar} />;
}
