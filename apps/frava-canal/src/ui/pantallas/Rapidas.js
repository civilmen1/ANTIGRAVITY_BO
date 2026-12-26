import React from 'react';
import { Text } from 'react-native';
import { memoriaRapidaHtml } from '../../draw/memoriaRapida';
import { svgPlantaRapida, laminaRapidaHtml, dxfRapida } from '../../draw/planos';
import { vista3dRapida } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import {
  calcularRapidaUI, camposRapida, CRITERIOS_BL_POZA, CRITERIOS_COLCHON, CRITERIOS_RESALTO, INICIAL_RAPIDA_POR_TIPO,
  TIPOS_POZA, TIPOS_RAPIDA,
} from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno, svgDeMemoria } from '../panelEsquema';
import { useTema, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, formato, useHerramienta } from './Resalto';
import { ResultadosObra } from './Tomas';

const ETIQUETAS = {
  Q: CAMPOS_CANAL.Q,
  b: CAMPOS_CANAL.b,
  bCanal: ['Ancho de solera del canal (opcional)', 'm'],
  zCanal: ['Talud del canal (opcional)'],
  nCanal: ['Rugosidad n del canal (opcional)'],
  SCanal: ['Pendiente del canal (opcional)', 'm/m'],
  cotaInicio: ['Cota de inicio (opcional)', 'm'],
  cotaFinRapida: ['Cota al final de la rápida (opcional)', 'm'],
  cotaCanalAbajo: ['Cota del canal aguas abajo (opcional)', 'm'],
  n: ['Rugosidad de Manning n'],
  S0: ['Pendiente S₀', 'm/m'],
  y0: ['Tirante inicial y₀ (opcional)', 'm'],
  dx: ['Paso de cálculo dx (opcional)', 'm'],
  longitud: ['Longitud horizontal', 'm'],
  dn: ['Tirante aguas abajo dn (opcional)', 'm'],
  h: ['Altura de escalón h', 'm'],
  l: ['Huella de escalón l', 'm'],
  alturaTotal: ['Altura total (opcional)', 'm'],
  dz: ['Desnivel dz', 'm'],
};

const SELECTORES = {
  tipoPoza: ['Tipo de poza', TIPOS_POZA],
  criterioBLPoza: ['Bordo libre de poza', CRITERIOS_BL_POZA],
  criterioColchon: ['Criterio de longitud del colchón', CRITERIOS_COLCHON],
};

function resultadosRapida(r) {
  if (r.tipo === 'escalonada') return [
    ['Tirante crítico yc', formato(r.yc), 'm'], ['Régimen', r.regimen],
    ['Longitud de inicio de aireación LI', formato(r.LI), 'm'],
    ['Tirante de agua clara do', formato(r.do), 'm'],
    ['Tirante aireado y₉₀', formato(r.y90), 'm'], ['Altura de muro', formato(r.muro), 'm'],
  ];
  const tirantes = [
    ['Tirante y₁', formato(r.y1), 'm'], ['Tirante y₂', formato(r.y2), 'm'],
  ];
  if (r.tipo === 'caida') return [
    ...tirantes,
    ['Longitud de caída Ld', formato(r.Ld), 'm'], ['Longitud de resalto Lj', formato(r.Lj), 'm'],
    ['Altura del escalón final', formato(r.escalonFinal), 'm'],
  ];
  return [
    ['Tirante crítico yc', formato(r.yc), 'm'], ...tirantes,
    ['Velocidad V₁', formato(r.V1), 'm/s'], ['Froude F₁', formato(r.F1)],
    ['Poza recomendada', r.pozaRecomendada ?? '—'],
    ...(r.poza ? [
      [`Longitud de poza (${r.poza.tipo})`, formato(r.poza.LB), 'm'],
      ['Tirante requerido', formato(r.poza.tiranteRequerido), 'm'],
    ] : []),
    ...(r.colchon ? [
      ['Elevación del colchón', formato(r.colchon.elevColchon), 'm'],
      ['Profundidad del colchón h', formato(r.colchon.h), 'm'],
      ['Longitud del colchón', formato(r.colchon.longitud), 'm'],
      ['Longitud horizontal de la trayectoria', formato(r.colchon.longitudTrayectoria), 'm'],
    ] : []),
    ['Altura de muro al pie', formato(r.perfil.at(-1).muro), 'm'],
    ['Altura de muro al pie con aireación', formato(r.perfil.at(-1).muroAire), 'm'],
    ...(r.deltaZ != null ? [[r.colchon ? 'ΔZ por criterio de tirantes' : 'Profundización ΔZ', formato(r.deltaZ), 'm']] : []),
  ];
}

export default function Rapidas(props) {
  const { C } = useTema();
  const { acento, cabecera, meta } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL_RAPIDA_POR_TIPO.rapida, calcularRapidaUI);
  const generar = (datos) => memoriaRapidaHtml(r, datos);
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dRapida(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaRapida(r) },
      { id: 'seccion', etiqueta: 'Sección', generar: () => svgDeMemoria(generar(meta)) },
    ]} datos={<>
      <Titulo n="01">Datos de la rápida</Titulo>
      <Opciones acento={acento} valor={d.tipo} opciones={TIPOS_RAPIDA}
        onChange={(tipo) => setD((prev) => tipo === prev.tipo ? prev : INICIAL_RAPIDA_POR_TIPO[tipo])} />
      {camposRapida(d).map((clave) => {
        if (SELECTORES[clave]) {
          const [etiqueta, opciones] = SELECTORES[clave];
          return (
            <React.Fragment key={clave}>
              <Text style={{ fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 4 }}>
                {etiqueta}
              </Text>
              <Opciones acento={acento} valor={d[clave] ?? INICIAL_RAPIDA_POR_TIPO.rapida[clave]}
                opciones={opciones} onChange={set(clave)} />
            </React.Fragment>
          );
        }
        return <DatosNumericos key={clave} campos={[clave]} etiquetas={ETIQUETAS} d={d} set={set} />;
      })}
      {d.tipo === 'caida' && (
        <>
          <Text style={{ fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 4 }}>
            Longitud del resalto
          </Text>
          <Opciones acento={acento}
            valor={d.criterioResalto ?? INICIAL_RAPIDA_POR_TIPO.caida.criterioResalto}
            opciones={CRITERIOS_RESALTO} onChange={set('criterioResalto')} />
        </>
      )}

      {d.tipo === 'rapida' && r.anchos && (
        <Text style={{ fontFamily: F.texto, fontSize: 12, color: C.tinta, marginVertical: 8 }}>
          Sugerir b
          {'\nEnergía mínima √(27Q²/(8En³g)): '}
          {r.anchos.bEmin == null ? 'requiere datos del canal' : formato(r.anchos.bEmin, 4) + ' m'}
          {'\nDadenkov 0.765·Q^0.4: '}{formato(r.anchos.bDadenkov, 4)} m
          {'\nEmpírica 18.78·√Q/(10.11 + Q): '}{formato(r.anchos.bEmpirica, 4)} m
        </Text>
      )}

    </>}>
      <Titulo n="02">Resultados</Titulo>
      <ResultadosObra r={r} obtenerValores={resultadosRapida} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcularRapidaUI}
        resultadoActual={r} variables={VARIABLES_DISENO.rapidas(d)} etiquetas={{ ...ETIQUETAS, tipoPoza: ["Tipo de poza", null, TIPOS_POZA] }} />
      <BotonesMemoria {...props} accion="memoria-rapida" titulo="Memoria de rápida"
        deshabilitado={!r.ok} generar={generar} />
      <BotonesPlano {...props} accion="rapida" titulo="Plano de rápida"
        deshabilitado={!r.ok} generarHtml={(datos) => laminaRapidaHtml(r, datos).html}
        generarDxf={(datos) => dxfRapida(r, datos)} nombreDxf={() => nombreDxf('rapida', 'RA-01', new Date())} />
    </PanelDiseno>
  );
}
