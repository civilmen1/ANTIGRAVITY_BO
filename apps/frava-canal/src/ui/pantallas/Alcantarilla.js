import React from 'react';
import { geom } from '../../calc/canal';
import { calcularAlcantarilla, ENTRADAS_ALCANTARILLA, TIPOS_CRUCE } from '../../calc/alcantarilla';
import { memoriaAlcantarillaHtml, resultadosAlcantarilla } from '../../draw/memoriaAlcantarilla';
import { svgPlantaAlcantarilla, laminaAlcantarillaHtml, dxfAlcantarilla } from '../../draw/planos';
import { svgSeccion } from '../../draw/seccion';
import { vista3dAlcantarilla } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { CAMPOS_CANAL, DatosNumericos, Mensajes, Resultados, useHerramienta } from './Resalto';

const CANAL = ['Q', 'b', 'zCanal', 'n', 'S', 'cotaA', 'H'];
const CAMINO = ['anchoCamino', 'zCamino', 'cobertura'];
const TUBO = ['nTubo', 'So', 'longitudTubo'];
const CAMPOS = [...CANAL, ...CAMINO, ...TUBO];
const INICIAL = {
  Q: '0.50', b: '0.80', zCanal: '1', n: '0.025', S: '0.0005', cotaA: '105.50', H: '1.00',
  anchoCamino: '6.00', zCamino: '1.5', cobertura: '', nTubo: '0.014', So: '0.005',
  longitudTubo: '1.00', transicion: 'tierra', tipoCruce: 'parcelario', Ke: '0.5',
};
const ETIQUETAS = {
  ...CAMPOS_CANAL,
  n: ['Manning del canal'], S: ['Pendiente del canal', 'm/m'],
  zCanal: ['Talud del canal', 'H:1V'], cotaA: ['Fondo del canal a la entrada · Cota A', 'm'],
  H: ['Profundidad con bordo libre (opcional)', 'm'],
  anchoCamino: ['Ancho de la corona del camino', 'm'], zCamino: ['Talud del terraplén', 'H:1V'],
  cobertura: ['Cobertura (opcional, 0.60 o 0.90 según cruce)', 'm'],
  nTubo: ['Manning del tubo'], So: ['Pendiente del tubo', 'm/m'], longitudTubo: ['Longitud comercial del tubo', 'm'],
};
const TIPOS_ENTRADA = ENTRADAS_ALCANTARILLA.map(([Ke, nombre]) => [String(Ke), `${nombre} · ${Ke}`]);

function calcular(d) {
  const datos = Object.fromEntries(CAMPOS.map((campo) => {
    const texto = d[campo].trim();
    return [campo, texto ? Number(texto.replace(',', '.')) : undefined];
  }));
  return calcularAlcantarilla({ ...datos, Ke: Number(d.Ke), tipoCruce: d.tipoCruce, transicion: d.transicion });
}

export default function Alcantarilla(props) {
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL, calcular);
  const corte = () => {
    const { b, zCanal: z } = r.entrada;
    return svgSeccion({
      ...r, b, seccion: 'trapezoidal', Tcorona: geom(b, r.H, z).T, entrada: { z, revestimiento: 'tierra' },
    });
  };
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dAlcantarilla(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaAlcantarilla(r) },
      { id: 'seccion', etiqueta: 'Sección del canal', generar: corte },
    ]} datos={<>
      <Titulo n="01">Canal trapezoidal</Titulo>
      <DatosNumericos campos={CANAL} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="02">Camino</Titulo>
      <Opciones acento={acento} valor={d.tipoCruce} opciones={TIPOS_CRUCE} onChange={set('tipoCruce')} />
      <DatosNumericos campos={CAMINO} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="03">Tubo circular</Titulo>
      <DatosNumericos campos={TUBO} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="04">Entrada al tubo · Ke</Titulo>
      <Opciones acento={acento} valor={d.Ke} opciones={TIPOS_ENTRADA} onChange={set('Ke')} />
      <Titulo n="05">Material de las transiciones</Titulo>
      <Opciones acento={acento} valor={d.transicion} onChange={set('transicion')}
        opciones={[['tierra', 'Tierra'], ['concreto', 'Concreto']]} />
    </>}>
      <Titulo n="06">Resultados</Titulo>
      {r.ok ? <>
        <Resultados valores={resultadosAlcantarilla(r)} />
      </> : <Mensajes mensajes={r.errores} error />}
      <Mensajes mensajes={r.avisos} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular}
        resultadoActual={r} variables={VARIABLES_DISENO.alcantarilla(d)} etiquetas={{ ...ETIQUETAS, Ke: ["Tipo de entrada Ke", null, TIPOS_ENTRADA],
          transicion: ["Revestimiento de transición"] }} />
      <BotonesMemoria {...props} accion="memoria-alcantarilla" titulo="Memoria de alcantarilla"
        deshabilitado={!r.ok} generar={(meta) => memoriaAlcantarillaHtml(r, meta)} />
      <BotonesPlano {...props} accion="alcantarilla" titulo="Plano de alcantarilla"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaAlcantarillaHtml(r, meta).html}
        generarDxf={(meta) => dxfAlcantarilla(r, meta)} nombreDxf={() => nombreDxf('alcantarilla', 'AL-01', new Date())} />
    </PanelDiseno>
  );
}
