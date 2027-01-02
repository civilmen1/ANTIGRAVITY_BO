import PanelColumna from '../PanelColumna';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { Mensajes } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { useTema, E, F } from '../../../../frava-canal/src/ui/tema';
import { estado } from '../../draw/documentoColumna';
import { esfuerzos, filasAxiales, controlesAxiales, memoriaAxialHtml } from '../../draw/memoriaAxial';
import { calcular, inicial } from '../datos';
import { ejemplos, formas, camposAxiales } from '../datosAxiales';
import { PlanoColumna } from './CalculoColumna';
import { MENU } from '../menu';

const apoyos = [
  [1, 'Articulada–articulada · 1,00'], [0.65, 'Empotrada–empotrada · 0,65'],
  [0.8, 'Empotrada–articulada · 0,80'], [2.1, 'Empotrada–libre · 2,10'],
  [1.2, 'Con desplazamiento · 1,20'], [2, 'Con desplazamiento · 2,00'], ['libre', 'K libre'],
];

function Axial({ tipo, ...props }) {
  const { C } = useTema();
  const madera = tipo === 'madera';
  const [d, cambiar] = useState({ Kx: 1, Ky: 1, ...(madera
    ? { provisional: false, diametro: 200, apoyox: 1, apoyoy: 1 }
    : { calidad: 'A36', perfil: 10, union: 'soldada', Kz: 1 }), ...inicial[tipo] });
  const [mostrar, mostrarResultado] = useState(false);
  const { entrada, resultado: r, ok, errores, avisos, notas } = calcular(tipo, d);
  const actualizar = cambios => {
    mostrarResultado(false);
    cambiar({ ...d, ...cambios });
  };
  const opciones = (k, lista, accion = v => actualizar({ [k]: v })) =>
    <Opciones opciones={lista} valor={d[k]} onChange={accion} acento={props.acento} />;
  const campos = (...lista) => lista.map(k => {
    const [nombre, unidad] = camposAxiales[k];
    return <Campo key={k} etiqueta={k === 'ancho' && d.forma === 'dos-canales' ? 'Distancia entre dorsos' : nombre}
      unidad={unidad} valor={String(d[k] ?? '')} onChange={v => actualizar({ [k]: v })} />;
  });
  const [editada, cambiarObra] = useState(null);
  const obra = editada ?? { altura: String((entrada.L ?? entrada.longitudFisica ?? Math.max(entrada.Lx, entrada.Ly)) / 1000) };
  const medidas = valoresNumericos(obra, ['altura']);
  const angular = d.forma === 'cuatro-angulares';
  const canales = d.forma === 'dos-canales';
  const destacado = { fontFamily: F.textoB, color: C.tinta, marginVertical: E.pequeno };
  return <PanelColumna tipo={tipo} acento={props.acento} caso={{ entrada, resultado: r, ok, ...medidas }} datos={<>
    {props.cabecera}
    <Titulo n="01">Sección</Titulo>
    <Texto>Los valores iniciales son ejemplos. Sustitúyalos por los datos del proyecto.</Texto>
    {madera ? <>
      {opciones('seccion', [['rectangular', 'Rectangular'], ['circular', 'Circular']])}
      {d.seccion === 'circular' ? campos('diametro') : campos('b', 'h')}
      <Titulo>Grupo de madera</Titulo>
      {opciones('grupo', ['A', 'B', 'C'].map(g => [g, g]))}
      <Texto>{esfuerzos(d.grupo)}</Texto>
      <Titulo>Carga y apoyos</Titulo>
      {campos('N', 'areaApoyo')}
      {opciones('provisional', [[false, 'Definitiva'], [true, 'Provisional']])}
      {['x', 'y'].map(eje => <View key={eje}>
        {campos('L' + eje)}
        <Text style={destacado}>Apoyos y K recomendado · {eje.toUpperCase()}</Text>
        {opciones('apoyo' + eje, apoyos, v => actualizar({ ['apoyo' + eje]: v, ['K' + eje]: v === 'libre' ? d['K' + eje] : v }))}
        {d['apoyo' + eje] === 'libre' && campos('K' + eje)}
      </View>)}
      <Titulo>Peso opcional</Titulo>
      <Texto>Indique la densidad para el peso por metro y la longitud física para el total.</Texto>
      {campos('densidad', 'longitudFisica')}
    </> : <>
      {opciones('forma', Object.entries(formas), forma => {
        if (forma !== d.forma) actualizar({ ...ejemplos[forma], Pu: d.Pu, L: d.L, Fy: d.Fy, perfil: 10 });
      })}
      {angular && <>
        <Text style={destacado}>L100×100 · espesor</Text>
        {opciones('perfil', [...[6, 8, 10, 12].map(t => [t, t + ' mm']), ['libre', 'Medida libre']],
          perfil => actualizar(perfil === 'libre' ? { perfil } : { perfil, ala: 100, espesor: perfil }))}
        {d.perfil === 'libre' && campos('ala', 'espesor')}
      </>}
      {canales ? <>
        {opciones('orientacion', [['alas-adentro', 'Alas adentro'], ['alas-afuera', 'Alas afuera']])}
        {campos('ancho', 'altura', 'ala', 'espesorAlma', 'espesorAla')}
        <Texto>Copie el área, las inercias y el centroide del catálogo de su proveedor.</Texto>
        {campos('area', 'inerciaMayor', 'inerciaMenor', 'centroide')}
      </> : campos('ancho', 'alto')}
      {d.forma === 'cajon' && campos('espesor')}
      {d.forma === 'i-soldada' && campos('espesorAla', 'espesorAlma', 'Kz')}
      {(angular || canales) && <>
        <Titulo>Celosía y unión</Titulo>
        {opciones('celosia', [['simple', 'Simple'], ['doble', 'Doble']])}
        {opciones('union', [['soldada', 'Soldada'], ['pernos-pretensionados', 'Pernos pretensionados'],
          ['pernos-apriete-normal', 'Pernos con apriete normal']])}
        {campos('angulo', 'anchoBarra', 'espesorBarra')}
      </>}
      <Titulo>Calidad y carga</Titulo>
      {opciones('calidad', [['A36', 'A36 · 250 MPa'], ['otra', 'Otra']],
        calidad => actualizar({ calidad, Fy: calidad === 'A36' ? 250 : d.Fy }))}
      {d.calidad === 'otra' && campos('Fy')}
      {campos('Pu', 'L', 'Kx', 'Ky')}
    </>}
    <Boton texto="Calcular" principal onPress={() => mostrarResultado(true)} />
  </>}>
    {mostrar && <Mensajes mensajes={errores} error />}
    {mostrar && ok && <>
      <Titulo n="02">Resultados</Titulo>
      <Text style={[destacado, { color: r.cumple ? C.ok : C.mal }]}>Veredicto global · {estado(r.cumple)}</Text>
      {filasAxiales(r).map(([nombre, valor, unidad]) => <Text key={nombre} style={{ marginBottom: E.pequeno }}>
        {nombre} · <Text style={destacado}>{valor} {unidad}</Text>
      </Text>)}
      <Titulo>Verificaciones</Titulo>
      {controlesAxiales(entrada, r, true).map(([nombre, valor, limite, veredicto]) => <View key={nombre}>
        <Text style={destacado}>{nombre} · {veredicto}</Text>
        <Texto>Calculado {valor} · Límite {limite}</Texto>
      </View>)}
      <Mensajes mensajes={avisos} />
      <BotonesMemoria {...props} principal={false} accion={'memoria-' + tipo} titulo={MENU.find(o => o.id === tipo).titulo}
        generar={meta => memoriaAxialHtml(entrada, r, { ...meta, medidas })} />
      <PlanoColumna {...props} obra={obra} cambiar={cambiarObra} tipo={tipo} entrada={entrada} resultado={r} ok={ok} />
    </>}
    <Mensajes mensajes={notas} />
  </PanelColumna>;
}

export const AceroArmada = props => <Axial {...props} tipo="acero-armada" />;
export const Madera = props => <Axial {...props} tipo="madera" />;
