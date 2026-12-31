import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Texto, Titulo, Boton } from '../../../../frava-canal/src/ui/piezas';
import { useTema, E, F, R } from '../../../../frava-canal/src/ui/tema';
import { num } from '../../../../frava-canal/src/draw/controlDocumento';
import { alternativas } from '../../draw/memoriaAlternativas';
import { compararSecciones, inicialV2, resistencias, hormigon } from '../datos';
import { alternativaFila } from '../datosCostos';
import { Apoyo, PantallaVigaV2 } from './FlexionT';

const inicio = { ...inicialV2.alternativas, hormigones: resistencias, anchos: [300, 400],
  conLosa: false, hf: 120, alaLibre: 3000 };

function Casilla({ texto, activa, cambiar }) {
  const { C } = useTema();
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: activa }} aria-checked={activa} onPress={cambiar}
    style={{ minHeight: 44, padding: E.medio, backgroundColor: activa ? C.aguaClara : C.blanco, borderRadius: R.pequeno }}>
    <Text style={{ color: activa ? C.agua : C.tinta, fontFamily: F.textoB }}>{activa ? '☑' : '☐'} {texto}</Text>
  </Pressable>;
}

function Seleccion({ opciones, valores, cambiar, etiqueta = String }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.pequeno }}>
    {opciones.map(v => <Casilla key={v} texto={etiqueta(v)} activa={valores.includes(v)}
      cambiar={() => cambiar(opciones.filter(x => x === v ? !valores.includes(x) : valores.includes(x)))} />)}
  </View>;
}

function Tarjetas({ d, r, comparar }) {
  const [elegidas, elegir] = React.useState([]);
  const { C } = useTema();
  return <>
    <Texto>{alternativas.verificaciones(d, r).map(([etiqueta, n]) => etiqueta + ' · ' + n).join('   ')}</Texto>
    {alternativas.filas(r, d).map(([hg, sec, bw, h, armado, mu, phiMn, flecha, volumen, acero, estado], i) => {
      const fila = r.filas[i];
      return <View key={hg + sec} style={{ marginTop: E.medio, padding: E.medio, gap: E.minimo,
        backgroundColor: C.blanco, borderRadius: R.medio }}>
        <Text style={{ fontFamily: F.textoB, color: C.tinta }}>{hg} · Sección {sec}</Text>
        <Text style={{ color: fila.estado === 'cumple' ? C.ok : C.mal, fontFamily: F.textoB }}>
          {fila.estado === 'no admisible' ? "No admisible como hormigón estructural (f'c < 17 MPa, C.1.1.1)" : estado}
        </Text>
        {fila.estado === 'cumple' && <>
          <Casilla texto="Elegir para comparar" activa={elegidas.includes(i)}
            cambiar={() => elegir(prev => prev.includes(i) ? prev.filter(j => j !== i) : [...prev, i])} />
          <Texto>{bw} × {h} mm · {armado}</Texto>
          <Texto>φMn {phiMn} ≥ Mu {mu} kN·m</Texto>
          <Texto>Flecha total {flecha} ≤ {num(fila.limiteTotal, 2)} mm</Texto>
          <Texto>Hormigón {volumen} m³/m · Acero {acero} kg/m</Texto>
        </>}
      </View>;
    })}
    <Boton texto="Llevar las elegidas a la comparación económica" deshabilitado={!elegidas.length}
      onPress={() => comparar(elegidas.map(i => alternativaFila(d, r.filas[i])))} />
  </>;
}

export default function Alternativas(props) {
  return <PantallaVigaV2 {...props} memoria={alternativas} inicio={inicio} resolver={compararSecciones}
    tarjetas={(d, r) => <Tarjetas key={JSON.stringify(d)} d={d} r={r} comparar={props.comparar} />}>
    {({ d, set, setD, inputs, acento }) => <>
      <Apoyo {...{ d, setD, acento }} />
      <Titulo>Luz hasta 15 m y cargas</Titulo>
      <Texto>Ingrese wD sin el peso propio de la viga. Incluya el peso de la losa.</Texto>
      {inputs('L', 'wD', 'wL', 'alturaMaxima', 'pasoAltura', 'pesoUnitario')}
      <Titulo>Hormigones · f’c en MPa</Titulo>
      <Seleccion opciones={resistencias} valores={d.hormigones} cambiar={set('hormigones')} etiqueta={fc => hormigon(fc).nombre} />
      <Titulo>Anchos rectangulares · mm</Titulo>
      <Seleccion opciones={[250, 300, 350, 400, 500]} valores={d.anchos} cambiar={set('anchos')} />
      {d.apoyo === 'simple' && <>
        <View style={{ marginVertical: E.pequeno }}>
          <Casilla texto="Con losa (T)" activa={d.conLosa} cambiar={() => set('conLosa')(!d.conLosa)} />
        </View>
        {d.conLosa && inputs('hf', 'alaLibre')}
      </>}
      <Titulo>Diámetros de barra · mm</Titulo>
      <Seleccion opciones={[16, 20, 25, 32]} valores={d.diametros} cambiar={set('diametros')} />
    </>}
  </PantallaVigaV2>;
}
