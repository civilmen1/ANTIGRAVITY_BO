import React from 'react';
import { Text } from 'react-native';
import { memoriaRapidaHtml } from '../../draw/memoriaRapida';
import { laminaRapidaHtml, dxfRapida } from '../../draw/planos';
import { vista3dRapida } from '../../draw/vista3d';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import {
  calcularRapidaUI, camposRapida, CRITERIOS_BL_POZA, CRITERIOS_RESALTO, INICIAL_RAPIDA_POR_TIPO,
  TIPOS_POZA, TIPOS_RAPIDA,
} from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { C, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, formato, useHerramienta } from './Resalto';
import { ResultadosObra } from './Tomas';

const ETIQUETAS = {
  Q: CAMPOS_CANAL.Q,
  b: CAMPOS_CANAL.b,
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
    ['Altura de muro al pie', formato(r.perfil.at(-1).muro), 'm'],
    ['Altura de muro al pie con aireación', formato(r.perfil.at(-1).muroAire), 'm'],
    ...(r.deltaZ != null ? [['Profundización ΔZ', formato(r.deltaZ), 'm']] : []),
  ];
}

export default function Rapidas(props) {
  const { acento, meta } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL_RAPIDA_POR_TIPO.rapida, calcularRapidaUI);
  const generar = (datos) => memoriaRapidaHtml(r, datos);
  return (
    <>
      <Titulo n="01">Datos de la rápida</Titulo>
      <Opciones acento={acento} valor={d.tipo} opciones={TIPOS_RAPIDA}
        onChange={(tipo) => setD((prev) => tipo === prev.tipo ? prev : INICIAL_RAPIDA_POR_TIPO[tipo])} />
      {camposRapida(d).map((clave) => {
        if (clave === 'tipoPoza' || clave === 'criterioBLPoza') {
          const esTipo = clave === 'tipoPoza';
          return (
            <React.Fragment key={clave}>
              <Text style={{ fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 4 }}>
                {esTipo ? 'Tipo de poza' : 'Bordo libre de poza'}
              </Text>
              <Opciones acento={acento} valor={d[clave] ?? (esTipo ? '' : 'canal')}
                opciones={esTipo ? TIPOS_POZA : CRITERIOS_BL_POZA} onChange={set(clave)} />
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

      <Titulo n="02">Resultados</Titulo>
      <ResultadosObra acento={acento} r={r} obtenerValores={resultadosRapida}
        generarVista={vista3dRapida} generarMemoria={() => generar(meta)} />
      <BotonesMemoria {...props} accion="memoria-rapida" titulo="Memoria de rápida"
        deshabilitado={!r.ok} generar={generar} />
      <BotonesPlano {...props} accion="rapida" titulo="Plano de rápida"
        deshabilitado={!r.ok} generarHtml={(datos) => laminaRapidaHtml(r, datos).html}
        generarDxf={(datos) => dxfRapida(r, datos)} nombreDxf={() => nombreDxf('rapida', 'RA-01', new Date())} />
    </>
  );
}
