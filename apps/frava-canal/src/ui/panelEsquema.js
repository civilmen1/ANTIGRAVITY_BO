import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, PanResponder, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { cajaSvg, encuadrar, limitar } from '../draw/encuadre';
import { ELEVACION_ISO, GIRO_Z_GRADOS } from '../draw/vista3d';
import Distribucion from './Distribucion';
import { Opciones } from './piezas';
import { useTema, crearEstilos, papelDibujo, F } from './tema';

const INICIAL = { giro: GIRO_Z_GRADOS, elevacion: ELEVACION_ISO, zoom: 1, dx: 0, dy: 0 };
const AVISO = 'Datos no válidos · esquema del último cálculo correcto';

export const svgDeMemoria = (html) => html.match(/<svg\b[\s\S]*?<\/svg>/)?.[0];

function cambiarZoom(camara, zoom, caja) {
  zoom = limitar(zoom, 1, 6);
  const margenX = caja ? caja[2] * (1 - 1 / zoom) / 2 : 0;
  const margenY = caja ? caja[3] * (1 - 1 / zoom) / 2 : 0;
  return { ...camara, zoom, dx: limitar(camara.dx, -margenX, margenX), dy: limitar(camara.dy, -margenY, margenY) };
}

function muestraToques({ nativeEvent: { touches } }) {
  const [a, b] = touches;
  if (!a) return null;
  return b ? { id: null, distancia: Math.hypot(b.pageX - a.pageX, b.pageY - a.pageY) }
    : { id: a.identifier, x: a.pageX, y: a.pageY };
}

function Control({ texto, etiqueta = texto, onPress, selected }) {
  const { s } = useTema(estilos);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta}
      accessibilityState={{ selected }} aria-pressed={selected} onPress={onPress} style={s.control}>
      <Text style={s.textoControl}>{texto}</Text>
    </Pressable>
  );
}

function Figura({ vista, alto, avisoInicial }) {
  const { s } = useTema(estilos);
  const es3d = vista.id === '3d';
  const [camara, setCamara] = useState(INICIAL);
  const [modo, setModo] = useState(null);
  const [medidas, setMedidas] = useState({ width: 0, height: 0 });
  const actual = useRef(INICIAL);
  const cuadro = useRef(null);
  const gesto = useRef(null);
  const ultimoToque = useRef(null);
  const mover = !es3d || (modo ?? (camara.zoom > 1 ? 'mover' : 'girar')) === 'mover';
  const { giro, elevacion } = camara;
  const contenido = useMemo(() => es3d ? vista.generar({ giro, elevacion }) : vista.generar(),
    [es3d, vista.generar, giro, elevacion]);
  const generado = contenido?.xml ?? contenido;
  // Algunas vistas (p. ej. el perfil pluvial) necesitan más datos que otras del mismo panel.
  const anterior = useRef(null);
  const disponible = useMemo(() => cajaSvg(generado), [generado]);
  useEffect(() => {
    if (disponible) anterior.current = { xml: generado, caja: disponible };
  }, [generado, disponible]);
  const xml = disponible ? generado : anterior.current?.xml;
  const caja = disponible ?? anterior.current?.caja;
  const escala = caja ? Math.min(medidas.width / caja[2], medidas.height / caja[3]) : 0;
  const dibujo = useMemo(() => encuadrar(xml, camara), [xml, camara]);
  const contexto = useRef(null);
  useEffect(() => {
    contexto.current = { caja, medidas, es3d, modo };
  }, [caja, medidas, es3d, modo]);

  useEffect(() => () => {
    if (cuadro.current != null) cancelAnimationFrame(cuadro.current);
  }, []);

  function actualizar(siguiente) {
    actual.current = siguiente;
    if (cuadro.current != null) return;
    cuadro.current = requestAnimationFrame(() => {
      cuadro.current = null;
      setCamara(actual.current);
    });
  }

  function reiniciar() {
    actualizar(INICIAL);
    setModo(null);
  }

  const [responder] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (evento) => {
      const toque = muestraToques(evento);
      gesto.current = { toque, inicio: toque, arrastro: toque?.distancia != null };
    },
    onPanResponderMove: (evento) => {
      const siguiente = muestraToques(evento);
      const secuencia = gesto.current;
      if (!siguiente || !secuencia) return;
      const anterior = secuencia.toque;
      secuencia.toque = siguiente;
      if (!anterior || anterior.id !== siguiente.id) {
        secuencia.arrastro = true;
        return;
      }

      const { caja, medidas, es3d, modo } = contexto.current;
      const camara = actual.current;
      if (siguiente.distancia != null) {
        secuencia.arrastro = true;
        if (anterior.distancia > 0) actualizar(cambiarZoom(camara, camara.zoom * siguiente.distancia / anterior.distancia, caja));
        return;
      }

      if (!secuencia.arrastro && !secuencia.inicio) return;
      if (!secuencia.arrastro && Math.hypot(siguiente.x - secuencia.inicio.x, siguiente.y - secuencia.inicio.y) < 3) return;
      const origen = secuencia.arrastro ? anterior : secuencia.inicio;
      secuencia.arrastro = true;
      const x = siguiente.x - origen.x;
      const y = siguiente.y - origen.y;
      if (es3d && (modo ?? (camara.zoom > 1 ? 'mover' : 'girar')) === 'girar') {
        actualizar({ ...camara, giro: (camara.giro + x * 0.5) % 360, elevacion: limitar(camara.elevacion + y * 0.3, 5, 85) });
      } else if (caja && camara.zoom > 1 && medidas.width && medidas.height) {
        const unidadesPorPx = Math.max(caja[2] / medidas.width, caja[3] / medidas.height) / camara.zoom;
        actualizar(cambiarZoom({
          ...camara, dx: camara.dx - x * unidadesPorPx, dy: camara.dy - y * unidadesPorPx,
        }, camara.zoom, caja));
      }
    },
    onPanResponderRelease: () => {
      const toque = gesto.current?.inicio;
      if (toque && !gesto.current.arrastro) {
        const ahora = Date.now();
        const anterior = ultimoToque.current;
        if (anterior && ahora - anterior.ahora < 300 && Math.hypot(toque.x - anterior.x, toque.y - anterior.y) < 30) {
          reiniciar();
          ultimoToque.current = null;
        } else {
          ultimoToque.current = { ...toque, ahora };
        }
      } else {
        ultimoToque.current = null;
      }
      gesto.current = null;
    },
    onPanResponderTerminate: () => {
      gesto.current = null;
      ultimoToque.current = null;
    },
  }));

  if (!caja) return <Text style={s.aviso}>{avisoInicial}</Text>;
  return (
    <>
      {!disponible && <Text style={s.aviso}>{AVISO}</Text>}
      <View style={[s.figura, { height: alto }]} onLayout={({ nativeEvent }) => setMedidas(nativeEvent.layout)} {...responder.panHandlers}>
        <View style={s.recorte} pointerEvents="none">
          {dibujo && escala > 0 && <SvgXml xml={dibujo} width={caja[2] * escala} height={caja[3] * escala} />}
        </View>
      </View>
      {contenido?.nota && <Text style={s.pie}>{contenido.nota}</Text>}
      {es3d && <Text style={s.pie}>Vista 3D esquemática · arrastra para girar, pellizca para zoom</Text>}
      <View style={s.controles}>
        {es3d && <Control texto={mover ? 'Mover' : 'Girar'} etiqueta="Girar/Mover" selected={mover}
          onPress={() => setModo(mover ? 'girar' : 'mover')} />}
        <Control texto="+" etiqueta="Acercar" onPress={() => actualizar(cambiarZoom(actual.current, actual.current.zoom * 1.5, caja))} />
        <Control texto="−" etiqueta="Alejar" onPress={() => actualizar(cambiarZoom(actual.current, actual.current.zoom / 1.5, caja))} />
        <Control texto="⟲" etiqueta="Restablecer vista" onPress={reiniciar} />
      </View>
    </>
  );
}

export function PanelDiseno({ acento, vistas, valido, cabecera, datos, avisoInicial = 'Completa los datos de entrada para ver el esquema.', children }) {
  const { s } = useTema(estilos);
  const { height, width } = useWindowDimensions();
  const [teclado, setTeclado] = useState(() => Keyboard.isVisible());
  const [seleccion, setSeleccion] = useState('3d');
  const ultimasVistas = useRef([]);
  useEffect(() => {
    if (valido) ultimasVistas.current = vistas;
  }, [valido, vistas]);
  useEffect(() => {
    const mostrar = Keyboard.addListener('keyboardDidShow', () => setTeclado(true));
    const ocultar = Keyboard.addListener('keyboardDidHide', () => setTeclado(false));
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, []);

  const disponibles = valido ? vistas : ultimasVistas.current;
  const vista = disponibles.find(({ id }) => id === seleccion) ?? disponibles[0];

  const panel = (
    <View style={s.panel}>
      {!vista ? <Text style={s.aviso}>{avisoInicial}</Text> : <>
        {!valido && <Text style={s.aviso}>{AVISO}</Text>}
        {/* Opciones distribuye las pestañas en varias filas según el ancho disponible. */}
        <Opciones acento={acento} valor={vista.id} onChange={setSeleccion}
          opciones={disponibles.map(({ id, etiqueta }) => [id, etiqueta])} />
        <Figura key={vista.id} vista={vista} avisoInicial={avisoInicial}
          alto={teclado ? 120 : vista.mapa ? Math.min(360, (width - 56) * 5 / 6) : Math.max(180, Math.min(360, height * 0.28))} />
      </>}
    </View>
  );
  return <Distribucion dibujo={panel} datos={<>{cabecera}{datos}</>}>
    {children}
  </Distribucion>;
}

const estilos = crearEstilos((C) => ({
  panel: { padding: 12, marginBottom: 12, borderWidth: 1, borderRadius: 16, borderColor: C.linea, backgroundColor: C.blanco },
  figura: { ...papelDibujo, alignItems: 'center', justifyContent: 'center' },
  recorte: { overflow: 'hidden' },
  pie: { color: C.gris, fontFamily: F.texto, fontSize: 12, lineHeight: 16, marginVertical: 8 },
  aviso: { color: C.gris, fontFamily: F.texto, fontSize: 14, lineHeight: 20, padding: 4 },
  controles: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  control: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.fuerte, borderRadius: 8, paddingHorizontal: 8 },
  textoControl: { color: C.agua, fontFamily: F.textoB, fontSize: 16 },
}));
