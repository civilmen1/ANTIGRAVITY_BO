import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Texto, Titulo, Boton, Opciones, Campo } from '../../../../frava-canal/src/ui/piezas';
import { num } from '../../../../frava-canal/src/draw/numero';
import { PSI_MPA } from '../../calc/aashto93';
import { carpetaMinima, nombres } from '../../calc/mecanicista';
import { filasMecanicista, memoriaMecanicistaHtml, tablaInterfaces } from '../../draw/memoriaMecanicista';
import { inicial, calcular } from '../datos';
import { PlanoPavimento, useVia } from './Flexible';
import CalculoPavimento, { Campos, Cuadro, usePavimento } from './CalculoPavimento';

// DAP-06 pp. 48–49. Presiones tabuladas en kgf/cm².
const modelos = [
  ['MOPT Unicauca', 10.8, 32.4, 5.594], ['Asphalt Institute', 11.5, 34.5, 4.912],
  ['Shell', 10.5, 31.5, 5.887], ['Guía Francesa', 12.5, 37.5, 6.752],
];
const etiquetas = { h: ['Espesor', 'cm'], E: ['Módulo E', 'MPa'], nu: ['Poisson ν'],
  Sw: ['Desviación Sw'], C: ['Factor de mezcla C'], a: ['Radio a', 'cm'], D: ['Distancia entre centros D', 'cm'], q: ['Presión q', 'kPa'] };

export default function Mecanicista(props) {
  const { d, cambiar, calculo } = usePavimento('mecanicista');
  const via = useVia();
  const [modelo, elegir] = useState(0);
  const [aviso, avisar] = useState('');
  const [curva, guardar] = useState(null);
  const { entrada, resultado } = calculo;
  useEffect(() => {
    if (!resultado) return;
    const espera = setTimeout(() => guardar({ entrada, minima: carpetaMinima(entrada) }), 350);
    return () => clearTimeout(espera);
  }, [entrada, resultado]);
  const minima = curva?.entrada === entrada ? curva.minima : null;
  const campo = (k, grupo) => {
    const valores = grupo ? d[grupo] : d;
    const [etiqueta, unidad] = etiquetas[k];
    const valor = valores[k];
    return <Campo key={k} etiqueta={etiqueta} unidad={unidad}
      valor={typeof valor === 'number' ? num(valor, 'dato') : valor ?? ''}
      onChange={v => {
        if (grupo === 'carga') elegir(-1);
        cambiar(grupo ? { ...d, [grupo]: { ...valores, [k]: v } } : { ...d, [k]: v });
      }} />;
  };
  function copiar() {
    const origen = props.flexible ?? calcular('flexible', inicial.flexible);
    if (!origen.ok) return avisar('Corrija los datos de Pavimento flexible antes de copiar.');
    const { W18, R, So, base } = origen.entrada, { capas, materialesCapa, Mr } = origen.resultado;
    if (base.tratamiento === 'asfalto') return avisar('La base tratada con asfalto queda fuera de este método.');
    const nuevo = { ...d, W18, R, So, subrasante: { ...d.subrasante, E: Mr } };
    capas.forEach(({ D }, i) => {
      const k = nombres[i], anterior = d[k] ?? inicial.mecanicista[k];
      const psi = materialesCapa[i].psi;
      nuevo[k] = D ? { ...anterior, h: D, E: psi == null ? anterior.E : psi / PSI_MPA } : null;
    });
    nuevo.base.tratamiento = base.tratamiento ?? 'granular';
    if (nuevo.base.tratamiento !== d.base.tratamiento) nuevo.base.nu = '';
    cambiar(nuevo);
    avisar(materialesCapa[0].psi == null ? 'La carpeta solo tiene a. Se conserva su módulo E. Revíselo para el sitio.' : 'Datos copiados de Pavimento flexible.');
  }
  return <CalculoPavimento {...props} tipo="mecanicista" via={via.via}
    calculo={resultado ? { ...calculo, resultado: { ...resultado, minima } } : calculo}
    filas={filasMecanicista} memoria={memoriaMecanicistaHtml} detalle={r => <>
      <Titulo>Carpeta mínima</Titulo>
      <Texto>{!minima ? 'Calculando…' : minima.h == null ? 'Sin solución de 5 a 40 cm' : num(minima.h) + ' cm'}</Texto>
      <Titulo>Máximos por cara y punto</Titulo>
      <Cuadro filas={tablaInterfaces(r)} />
    </>}>
    <Texto>Ejemplo 1 · DAP-06 p. 46</Texto>
    <Boton texto="Usar Pavimento flexible" acento={props.acento} onPress={copiar} />
    {!!aviso && <Texto>{aviso}</Texto>}
    <Titulo>Tránsito y mezcla</Titulo>
    <Campos d={d} cambiar={cambiar} lista={['W18', 'R', 'So']} />
    {campo('Sw')}{campo('C')}
    <Titulo>Rueda doble</Titulo>
    <Opciones acento={props.acento} opciones={[...modelos.map(([nombre], i) => [i, nombre]), [-1, 'Otra carga']]}
      valor={modelo} onChange={i => {
        elegir(i);
        if (i < 0) return;
        const [, a, D, q] = modelos[i];
        cambiar({ ...d, carga: { a, D, q: q * 98.0665 } });
      }} />
    {['a', 'D', 'q'].map(k => campo(k, 'carga'))}
    {nombres.map(k => <View key={k}>
      <Titulo>{k[0].toUpperCase() + k.slice(1)}</Titulo>
      {k === 'base' && <Opciones acento={props.acento} opciones={[['granular', 'Granular'], ['cemento', 'Cemento']]}
        valor={d.base.tratamiento} onChange={tratamiento => tratamiento !== d.base.tratamiento &&
          cambiar({ ...d, base: { h: d.base.h, tratamiento, E: '', nu: '' } })} />}
      {k === 'subbase' && <Opciones acento={props.acento} opciones={[[true, 'Con subbase'], [false, 'Sin subbase']]}
        valor={!!d.subbase} onChange={v => cambiar({ ...d, subbase: v ? d.subbase ?? inicial.mecanicista.subbase : null })} />}
      {d[k] && (k === 'subrasante' ? ['E', 'nu'] : ['h', 'E', 'nu']).map(c => campo(c, k))}
    </View>)}
    <PlanoPavimento {...props} {...via} tipo="mecanicista" calculo={calculo} />
  </CalculoPavimento>;
}
