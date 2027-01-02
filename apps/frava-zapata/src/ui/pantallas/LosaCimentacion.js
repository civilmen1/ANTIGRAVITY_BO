import React, { useState } from 'react';
import { View } from 'react-native';
import { Boton, Campo, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { letraColumna } from '../../../../frava-agua/src/calc/xlsx';
import { Cimentacion } from './Combinada';
import { baseLosa, ajustarEjes, pegarCargas } from '../datosLosa';
import { nombreColumna } from '../../calc/losaCimentacion';
import { resumenLosa, memoriaLosaHtml } from '../../draw/memoriaLosa';

function Tabla({ d, cambiar }) {
  const [texto, escribir] = useState('');
  const [mensaje, informar] = useState('');
  function pegar() {
    try {
      cambiar(pegarCargas(texto, d));
      informar('Cargas actualizadas.');
    } catch (error) {
      informar(error.message);
    }
  }
  return (
    <>
      <Campo
        etiqueta="Pegar desde Excel · Columna, PD, PL"
        valor={texto}
        teclado="default"
        multiline
        style={{ minHeight: 70 }}
        onChange={(v) => {
          escribir(v);
          informar('');
        }}
        ayuda="Separe con tabulador, punto y coma o varios espacios."
      />
      <Boton texto="Aplicar cargas" onPress={pegar} />
      {!!mensaje && <Texto>{mensaje}</Texto>}
      {d.PD.map((fila, j) =>
        fila.map((_, i) => {
          const id = nombreColumna(i, j);
          return (
            <View key={id} style={{ flexDirection: 'row', gap: 8 }}>
              {['PD', 'PL'].map((k) => (
                <View key={k} style={{ flex: 1 }}>
                  <Campo
                    etiqueta={id + ' · ' + k}
                    unidad="kN"
                    valor={String(d[k][j][i])}
                    onChange={(v) =>
                      cambiar((prev) => ({
                        ...prev,
                        [k]: prev[k].map((row, y) => (y === j ? row.map((a, x) => (x === i ? v : a)) : row)),
                      }))
                    }
                  />
                </View>
              ))}
            </View>
          );
        })
      )}
    </>
  );
}

function formulario(inputs, d, set, cambiar) {
  return (
    <>
      <Titulo>Ejes</Titulo>
      {['sx', 'sy'].map((k, t) => {
        const eje = t ? 'Y' : 'X',
          nombre = (i) => (t ? i + 1 : letraColumna(i));
        return (
          <React.Fragment key={k}>
            {d[k].map((l, i) => (
              <Campo
                key={i}
                etiqueta={'Luz ' + eje + ' · ' + nombre(i) + '–' + nombre(i + 1)}
                unidad="m"
                valor={String(l)}
                onChange={(v) => set(k)(d[k].map((a, j) => (i === j ? v : a)))}
              />
            ))}
            {d[k].length < 7 && (
              <Boton texto={'Agregar eje ' + eje} onPress={() => cambiar(ajustarEjes(d, k, [...d[k], d[k].at(-1)]))} />
            )}
            {d[k].length > 1 && (
              <Boton texto={'Quitar último eje ' + eje} onPress={() => cambiar(ajustarEjes(d, k, d[k].slice(0, -1)))} />
            )}
          </React.Fragment>
        );
      })}
      {inputs('vx', 'vy')}
      <Titulo>Cargas por columna</Titulo>
      <Tabla d={d} cambiar={cambiar} />
      <Titulo>Losa</Titulo>
      {inputs('h', 'cx', 'cy', 'malla')}
      <Titulo>Suelo</Titulo>
      {inputs('qadm')}
      <Texto>Presión del estudio geotécnico</Texto>
      {inputs('k')}
      <Texto>Balasto del estudio geotécnico</Texto>
      {inputs('Df', 'sobrecarga')}
      <Titulo>Materiales y barras</Titulo>
      {inputs(
        'fc',
        'fcColumna',
        'fy',
        'gammaHormigon',
        'recubrimiento',
        'recubrimientoSuperior',
        'diametro',
        'diametroSuperior',
        'diametroPasador',
        'largoBarra'
      )}
    </>
  );
}

export default function LosaCimentacion(props) {
  return (
    <Cimentacion
      {...props}
      tipo="losaCimentacion"
      base={baseLosa}
      formulario={formulario}
      resumen={resumenLosa}
      memoria={memoriaLosaHtml}
    />
  );
}
