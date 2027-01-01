import { alternativaAsfalto } from './datosCostos';
import LlevarCostos from './LlevarCostos';
import React, { useState } from 'react';
import { ScrollView, View, TextInput, Pressable } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { leerBytes } from '../../../frava-agua/src/data/archivos';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { vistasMezclas } from '../draw/vistasMezclas';
import { Campo, Opciones, Boton, Titulo, Texto } from '../../../frava-canal/src/ui/piezas';
import { Mensajes } from '../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../frava-canal/src/data/almacen';
import { compartir } from '../../../frava-canal/src/data/compartir';
import { useTema, F } from '../../../frava-canal/src/ui/tema';
import { calcularAsfalto } from '../calc/asfalto';
import { categorias, criterios, magnitudes } from '../calc/asfaltoTablas';
import {
  documentoAsfalto,
  csvAsfalto,
  resultados,
  controles,
  dosis,
  rango,
  invias,
} from '../draw/documentoAsfalto';
import { ejemploAsfalto, entradaAsfalto, cambiarUnidad, leerFilas, hojaNumerica, filasNumericas } from './datosAsfalto';

function csv(nombre, contenido, titulo = 'Marshall') {
  return compartir(escribirTexto(nombre, contenido), { nombre, mimeType: 'text/csv', titulo });
}

export function Tabla({ filas, cambiar, huso, pedirDescarga, leer = leerFilas, plantilla }) {
  const { C } = useTema();
  const [error, informar] = useState(''),
    [texto, escribir] = useState(''),
    [previa, revisar] = useState(null);
  const [titulos, ...datos] = filas;
  const nombre = plantilla ?? (huso ? 'granulometria' : 'briquetas');
  const formato = sep => filas.map(f => titulos.map((_, j) => f[j] ?? '').join(sep)).join('\r\n');
  async function cargar(origen) {
    informar('');
    revisar(null);
    try {
      let tabla;
      if (origen === 'archivo') {
        const archivo = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
        if (archivo.canceled) return;
        const { file, uri, name } = archivo.assets[0],
          bytes = await leerBytes(file ?? uri);
        tabla = /\.xlsx$/i.test(name) ? hojaNumerica(bytes) : filasNumericas(new TextDecoder().decode(bytes));
      } else tabla = filasNumericas(origen === 'texto' ? texto : await Clipboard.getStringAsync());
      if (!plantilla && !huso && /^pb/i.test(tabla[0]?.[0])) {
        for (const j of [4, 5]) {
          const unidad = tabla[0][j]?.match(/kgf|lbf|kN|mm|0[.,]01 pulg/i)?.[0];
          if (unidad && !titulos[j].toLowerCase().includes(unidad.toLowerCase().replace(',', '.')))
            throw new Error('Seleccione las unidades de la plantilla antes de importar.');
        }
      }
      revisar(leer(tabla, titulos.length, huso));
    } catch (e) {
      informar(e.message || 'Pegue las celdas como texto.');
    }
  }
  const celda = {
    width: 106,
    minHeight: 46,
    padding: 8,
    fontSize: 13,
    color: C.tinta,
    borderBottomWidth: 1,
    borderColor: C.linea,
    fontFamily: F.mono,
  };
  return (
    <>
      <ScrollView horizontal style={{ marginVertical: 10 }}>
        <View>
          {filas.map((fila, i) => (
            <View key={i} style={{ flexDirection: 'row', backgroundColor: i % 2 ? C.blanco : C.papel2 }}>
              {titulos.map((t, j) =>
                cambiar && i ? (
                  <TextInput
                    key={j}
                    style={celda}
                    accessibilityLabel={t + ' · fila ' + i}
                    keyboardType="decimal-pad"
                    value={String(fila[j] ?? '')}
                    onChangeText={v =>
                      cambiar(
                        datos.map((f, k) =>
                          k === i - 1 ? titulos.map((_, l) => (j === l ? v : (f[l] ?? ''))) : f,
                        ),
                      )
                    }
                  />
                ) : (
                  <Texto key={j} style={[celda, !i && { fontFamily: F.textoB, color: C.agua }]}>
                    {fila[j]}
                  </Texto>
                ),
              )}
              {cambiar && i > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Quitar fila ' + i}
                  onPress={() => cambiar(datos.filter((_, k) => k !== i - 1))}
                >
                  <Texto style={{ padding: 10, color: C.mal }}>Quitar</Texto>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
      {cambiar && (
        <>
          <Boton texto="+ Agregar fila" onPress={() => cambiar([...datos, titulos.map(() => '')])} />
          <Boton
            texto="Copiar tabla"
            onPress={async () => {
              try {
                await Clipboard.setStringAsync(formato('\t'));
              } catch {
                informar('No se pudo copiar.');
              }
            }}
          />
          <Boton
            texto="Plantilla CSV para Excel"
            onPress={() =>
              pedirDescarga(
                () => csv('plantilla-' + nombre + '.csv', '\uFEFF' + titulos.join(';') + '\r\n', plantilla),
                'plantilla-' + nombre,
              )
            }
          />
          <Boton texto="Importar XLSX o CSV" onPress={() => cargar('archivo')} />
          <Boton texto="Pegar desde Excel" onPress={() => cargar('pegar')} />
          <Campo
            etiqueta="O pegue aquí las celdas"
            multiline
            teclado="default"
            valor={texto}
            onChange={v => {
              escribir(v);
              revisar(null);
            }}
          />
          {!!texto && <Boton texto="Leer texto" onPress={() => cargar('texto')} />}
          {!!error && <Mensajes mensajes={[error]} error />}
          {previa && (
            <>
              <Tabla filas={[titulos, ...previa]} />
              <Boton
                texto={'Reemplazar con ' + previa.length + ' filas'}
                onPress={() => {
                  cambiar(previa);
                  revisar(null);
                  escribir('');
                }}
              />
              <Boton texto="Cancelar" onPress={() => revisar(null)} />
            </>
          )}
        </>
      )}
    </>
  );
}

export default function Asfalto({ form, set, obra, cabecera, comparar, ...props }) {
  const { C } = useTema(),
    [opciones, mostrar] = useState(false);
  const f = form.asfalto ?? ejemploAsfalto,
    editar = set('asfalto');
  const cambio = k => x => editar({ ...f, [k]: x });
  const campo = (k, etiqueta, unidad) => (
    <Campo etiqueta={etiqueta} unidad={unidad} valor={f[k] ?? ''} onChange={cambio(k)} />
  );
  const inv = f.criterio === 'invias',
    d = entradaAsfalto(f),
    calculo = calcularAsfalto(d),
    r = calculo.resultado;
  const tabla = (k, titulos) => (
    <Tabla
      key={titulos.join()}
      filas={[titulos, ...f[k]]}
      cambiar={cambio(k)}
      huso={k === 'tamices'}
      pedirDescarga={props.pedirDescarga}
    />
  );
  function cantidad(n) {
    const aridos = Array.from(
      { length: n },
      (_, i) => f.aridos[i] ?? { nombre: 'Árido ' + (i + 1), proporcion: '', gsb: '' },
    );
    editar({
      ...f,
      aridos,
      tamices: f.tamices.map(fila => [
        fila[0],
        ...aridos.map((_, i) => (i < f.aridos.length ? fila[i + 1] : '')),
        ...fila.slice(f.aridos.length + 1),
      ]),
    });
  }
  return (
    <PanelDiseno acento={props.acento} valido={calculo.ok}
      vistas={vistasMezclas(obra.id, [{ entrada: d, ...calculo }])}
      datos={
        <>
          {cabecera}
          <Titulo n="01">Datos de entrada</Titulo>
          <Texto>Ejemplo UN-06 · MDC-19. Reemplace los datos por los ensayos de su laboratorio.</Texto>
          <Titulo>Criterio y tránsito</Titulo>
          <Opciones
            opciones={[
              ['ms2', 'MS-2'],
              ['invias', 'INVÍAS 2022'],
            ]}
            valor={f.criterio}
            onChange={cambio('criterio')}
          />
          {inv && <Texto>Millones de ejes</Texto>}
          <Opciones
            opciones={categorias.map((k, i) => [k, inv ? invias[i] : ['Liviano', 'Medio', 'Pesado'][i]])}
            valor={f.transito}
            onChange={cambio('transito')}
          />
          {inv && (
            <Opciones
              opciones={['rodadura', 'intermedia', 'base'].map(k => [k, k])}
              valor={f.capa}
              onChange={cambio('capa')}
            />
          )}
          {campo('gb', 'Gravedad del asfalto · Gb')}
          <Opciones
            opciones={[
              ['gse', 'Gse conocida'],
              ['rice', 'Ensayo Rice'],
            ]}
            valor={f.modo}
            onChange={cambio('modo')}
          />
          {f.modo === 'gse' ? (
            campo('gse', 'Gravedad efectiva · Gse')
          ) : (
            <>
              {campo('pbRice', 'Pb Rice', '%')}
              {campo('gmm', 'Gmm Rice')}
            </>
          )}
          <Titulo>Áridos</Titulo>
          <Opciones opciones={[1, 2, 3, 4].map(n => [n, String(n)])} valor={f.aridos.length} onChange={cantidad} />
          {f.aridos.map((a, i) => (
            <View key={i}>
              {[
                ['nombre', 'Árido ' + (i + 1)],
                ['proporcion', 'Proporción', '%'],
                ['gsb', 'Gravedad específica global · Gsb'],
              ].map(([k, t, u]) => (
                <Campo
                  key={k}
                  etiqueta={t}
                  unidad={u}
                  teclado={k === 'nombre' ? 'default' : 'decimal-pad'}
                  valor={a[k]}
                  onChange={v => cambio('aridos')(f.aridos.map((b, j) => (i === j ? { ...a, [k]: v } : b)))}
                />
              ))}
            </View>
          ))}
          <Titulo>Granulometría</Titulo>
          <Texto>
            Porcentaje que pasa por árido, en el orden anterior. El huso es opcional. Deslice la tabla para ver
            todas las columnas.
          </Texto>
          {tabla('tamices', ['Tamiz mm', ...f.aridos.map((_, i) => 'Pasa ' + (i + 1) + ' %'), 'Mín %', 'Máx %'])}
          <Titulo>Briquetas</Titulo>
          <Texto>Seleccione las unidades de la prensa antes de importar la primera hoja.</Texto>
          {['fuerza', 'recorrido'].map((k, i) => (
            <Opciones
              key={k}
              opciones={(i ? ['mm', '0.01 pulg'] : ['kN', 'kgf', 'lbf']).map(u => [u, u])}
              valor={f[k]}
              onChange={u => editar(cambiarUnidad(f, k, u))}
            />
          ))}
          {tabla('briquetas', ['Pb %', 'Aire g', 'Agua g', 'SSS g', 'Est. ' + f.fuerza, 'Flujo ' + f.recorrido])}
          <Boton
            texto={(opciones ? '− Ocultar' : '+ Ver') + ' pliego y cantidades'}
            onPress={() => mostrar(!opciones)}
          />
          {opciones && (
            <>
              {campo('gsa', 'Gravedad aparente · Gsa')}
              {campo('F', 'Factor F · por defecto 0.7', '%')}
              {campo('area', 'Área', 'm²')}
              {campo('espesor', 'Espesor', 'cm')}
              {campo('desperdicio', 'Desperdicio', '%')}
              <Titulo>Límites del pliego</Titulo>
              <Texto>En blanco se usa el criterio seleccionado. El VMA ingresado es constante.</Texto>
              {Object.keys(criterios(inv, categorias.indexOf(f.transito))).map(k => {
                const m = magnitudes[k.slice(0, -3)];
                return (
                  <Campo
                    key={k}
                    etiqueta={m ? m[0] + (k.endsWith('Min') ? ' mínimo' : ' máximo') : 'Golpes por cara'}
                    unidad={m?.[1]}
                    valor={f.limites[k] ?? ''}
                    onChange={v => cambio('limites')({ ...f.limites, [k]: v })}
                  />
                );
              })}
            </>
          )}
        </>
      }
    >
      <Titulo n="02">Resultados</Titulo>
      <Mensajes mensajes={calculo.errores} error />
      {r && (
        <>
          <View style={{ backgroundColor: C.aguaClara, padding: 16, borderRadius: 12 }}>
            <Texto>{r.cumple ? 'Contenido óptimo de asfalto' : 'Contenido de referencia'}</Texto>
            <Texto style={{ fontFamily: F.monoB, fontSize: 28, color: C.agua }}>
              {r.diseno ? r.diseno.pb.toFixed(2) + ' %' : 'Sin diseño'}
            </Texto>
            <Texto style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>
              {r.cumple ? 'Cumple' : 'No cumple'} · {r.golpes} golpes por cara
            </Texto>
            <Texto>Intervalo · {rango(r)}</Texto>
          </View>
          <Texto>
            TMN {r.tmn} mm · Pb inicial {r.inicial.pb?.toFixed(2) ?? '—'} %
          </Texto>
          {r.diseno && (
            <Texto>
              Densidad {r.diseno.densidad.toFixed(1)} kg/m³ · Vbe {r.diseno.vbe.toFixed(2)} % · Pbe{' '}
              {r.diseno.pbe.toFixed(2)} %
            </Texto>
          )}
          {controles(r, d).map(([nombre, x, limite, estado]) => (
            <View key={nombre} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.linea }}>
              <Texto style={{ fontFamily: F.textoB }}>
                {nombre} · {estado}
              </Texto>
              <Texto>
                {x} · límite {limite}
              </Texto>
            </View>
          ))}
          <Titulo>Promedios por contenido</Titulo>
          {r.diseno && <Texto>La última fila corresponde al contenido seleccionado.</Texto>}
          <Tabla filas={resultados(r)} />
          {r.diseno && (
            <>
              <Titulo>Dosificación</Titulo>
              <Tabla filas={dosis(r)} />
            </>
          )}
          <Mensajes mensajes={calculo.avisos} />
          {calculo.notas.map(n => (
            <Texto key={n}>{n}</Texto>
          ))}
        </>
      )}
      <LlevarCostos comparar={comparar} alternativa={alternativaAsfalto(d, r)} />
      <BotonesMemoria
        {...props}
        accion="memoria-asfalto"
        titulo={obra.titulo}
        deshabilitado={!r}
        generar={meta => documentoAsfalto(d, calculo, meta)}
      />
      <Boton
        texto="Descargar planilla (CSV)"
        deshabilitado={!r || props.ocupado}
        onPress={() => props.pedirDescarga(() => csv('marshall.csv', csvAsfalto(r)), 'csv-asfalto')}
      />
    </PanelDiseno>
  );
}
