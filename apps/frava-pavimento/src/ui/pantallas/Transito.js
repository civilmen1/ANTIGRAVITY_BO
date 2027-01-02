import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTema, E, F } from '../../../../frava-canal/src/ui/tema';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { filasTransito, memoriaTransitoHtml } from '../../draw/memoriaTransito';
import CalculoPavimento, { Campos, usePavimento } from './CalculoPavimento';

const tipos = [['sencillo', 'Sencillo'], ['tandem', 'Tándem'], ['tridem', 'Trídem']];
const nuevoEje = () => ({ tipo: 'sencillo', cargaT: '' });

function Vehiculo({ v, cambiar, quitar, acento, indice }) {
  const { C } = useTema();
  const [abierto, mostrar] = useState(false);
  const editar = (j, eje) => cambiar({ ...v, ejes: v.ejes.map((e, i) => i === j ? eje : e) });
  return <View style={{ paddingVertical: E.medio, borderBottomWidth: 1, borderColor: C.linea }}>
    <View style={{ flexDirection: 'row', gap: E.pequeno }}>
      <View style={{ flex: 2 }}>
        <Campo etiqueta={'Nombre · ' + (indice + 1)} teclado="default" valor={v.nombre}
          onChange={nombre => cambiar({ ...v, nombre })} />
      </View>
      <View style={{ flex: 1 }}>
        <Campo etiqueta="TMDA" unidad="veh/d" valor={String(v.tmda)} onChange={tmda => cambiar({ ...v, tmda })} />
      </View>
    </View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: abierto }} aria-expanded={abierto}
      style={{ minHeight: 44, padding: E.medio, backgroundColor: C.papel2 }} onPress={() => mostrar(!abierto)}>
      <Text style={{ fontFamily: F.textoB, color: C.tinta }}>
        {abierto ? 'Ocultar ejes −' : 'Editar ejes +'} · {v.ejes.map(e => e.tipo + ' ' + (e.cargaT || '…') + ' t').join(' · ')}
      </Text>
    </Pressable>
    {abierto && <>
    {v.ejes.map((e, j) => <View key={j}>
      <Texto>Grupo de ejes {j + 1}</Texto>
      <Opciones opciones={tipos} acento={acento} valor={e.tipo} onChange={tipo => editar(j, { ...e, tipo })} />
      <Campos d={e} cambiar={eje => editar(j, eje)} lista={['cargaT']} />
      {v.ejes.length > 1 && <Boton texto="Quitar grupo" secundario
        onPress={() => cambiar({ ...v, ejes: v.ejes.filter((_, i) => i !== j) })} />}
    </View>)}
    <Boton texto="Agregar grupo de ejes" secundario onPress={() => cambiar({ ...v, ejes: [...v.ejes, nuevoEje()] })} />
    <Boton texto="Quitar vehículo" secundario onPress={quitar} />
    </>}
  </View>;
}

export default function Transito(props) {
  const { d, cambiar, calculo } = usePavimento('transito', props.transito);
  const { SN, D, vehiculos, ...resto } = d;
  const flota = lista => cambiar({ ...d, vehiculos: lista });
  return <CalculoPavimento {...props} tipo="transito" calculo={calculo} filas={filasTransito} memoria={memoriaTransitoHtml}
    detalle={r => <Boton texto="Usar W18 en el diseño" acento={props.acento} deshabilitado={r.W18 <= 0}
      onPress={() => props.usarW18(d.pavimento, r.W18, calculo.entrada)} />}>
    <Texto>Elija la estructura supuesta para los factores de equivalencia de carga (LEF).</Texto>
    <Opciones opciones={[['flexible', 'Flexible'], ['rigido', 'Rígido']]} acento={props.acento}
      valor={d.pavimento} onChange={pavimento => cambiar({ ...resto, pavimento, vehiculos,
        ...(pavimento === 'flexible' ? { SN: SN ?? 3 } : { D: D ?? 25 }) })} />
    <Campos d={d} cambiar={cambiar} lista={[d.pavimento === 'flexible' ? 'SN' : 'D', 'pt', 'anios', 'crecimiento', 'DS', 'DL']} />
    <Titulo>Flota cargada · TESA-9, Cuadro 9.2</Titulo>
    <Texto>Cargas por eje · supuestos del proyecto, verifique los límites legales.</Texto>
    <Texto>El TMDA se expresa en vehículos por día. Los TMDA y el crecimiento son ejemplos. Sustitúyalos por sus aforos y proyección (0.03 equivale a 3 %).</Texto>
    {vehiculos.map((v, i) => <Vehiculo key={i} indice={i} v={v} acento={props.acento}
      cambiar={valor => flota(vehiculos.map((otro, j) => i === j ? valor : otro))}
      quitar={() => flota(vehiculos.filter((_, j) => i !== j))} />)}
    <Boton texto="Agregar vehículo" secundario onPress={() => flota([...vehiculos,
      { nombre: 'Vehículo ' + (vehiculos.length + 1), tmda: '', ejes: [nuevoEje()] }])} />
  </CalculoPavimento>;
}
