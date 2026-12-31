import React, { useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import Costos from './src/ui/pantallas/Costos';
import { vacio, llevarDiseno } from './src/ui/datosCostos';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import PanelPavimento from './src/ui/PanelPavimento';
import Piso from './src/ui/pantallas/Piso';
import Pca from './src/ui/pantallas/Pca';
import Rigido from './src/ui/pantallas/Rigido';
import Transito from './src/ui/pantallas/Transito';
import Flexible from './src/ui/pantallas/Flexible';
import Losa from './src/ui/pantallas/Losa';
import Juntas from './src/ui/pantallas/Juntas';
import Pasadores from './src/ui/pantallas/Pasadores';
import Amarre from './src/ui/pantallas/Amarre';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const PANTALLAS = { costos: Costos, piso: Piso, pca: Pca, transito: Transito, rigido: Rigido, flexible: Flexible,
  losa: Losa, juntas: Juntas, pasadores: Pasadores, amarre: Amarre };

export default function App() {
  const [costos, guardarCostos] = useState(vacio);
  const [apoyoPca, setApoyoPca] = useState(null);
  const [rigido, setRigido] = useState(null);
  const [transito, setTransito] = useState({});
  useEffect(() => { setApoyoPca(null); }, [rigido]);

  const conectar = (id, abrirObra) => ({
    PanelPavimento,
    costos, guardarCostos,
    comparar: (tipo, entrada, resultado) => {
      const nuevo = llevarDiseno(costos, tipo, entrada, resultado);
      if (nuevo) guardarCostos(nuevo);
      else {
        const mensaje = 'Ya hay seis alternativas. Quita una antes de llevar otro diseño.';
        if (Platform.OS === 'web') window.alert(mensaje);
        else Alert.alert('Comparación económica', mensaje);
      }
      abrirObra('costos');
    },
    rigido: id === 'juntas' && apoyoPca ? apoyoPca : rigido,
    seguirJuntas: (h, k) => {
      setApoyoPca({ D: h / 10, k, origen: 'Rígido PCA 1984' });
      abrirObra('juntas');
    },
    usarEstructura: datos => {
      setTransito(prev => ({ ...prev, transito: datos }));
      abrirObra('transito');
    },
    comunicarRigido: setRigido,
    transito: transito[id],
    usarW18: (tipo, W18, datos) => {
      setTransito(prev => ({ ...prev, [tipo]: { W18, transito: datos } }));
      abrirObra(tipo);
    },
  });
  return <Armazon nombre="Pavimento" prefijo="pavimento-" version={APP_VERSION}
    descripcion="Pavimentos flexibles y rígidos por AASHTO 93 y PCA 1984, y pisos industriales con macrofibra." proyecto="Pavimentos"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} conectar={conectar} />;
}
