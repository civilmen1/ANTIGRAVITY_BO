import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { optimizarDiseno } from '../calc/optimizar';
import { Boton } from './piezas';
import { useTema, crearEstilos, F } from './tema';

export function BotonOptimizar({ acento, d, setD, calcular, variables, resultadoActual, etiquetas }) {
  const { s } = useTema(estilos);
  const [propuesta, setPropuesta] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState(false);
  const temporizador = useRef(null);

  useEffect(() => {
    setPropuesta(null);
    setOcupado(false);
    setFallo(false);
    return () => clearTimeout(temporizador.current);
  }, [d]);

  const actual = resultadoActual ?? calcular(d);
  if (actual.ok !== false && !actual.errores?.length && !actual.avisos?.length) {
    return <Text style={s.texto}>Diseño sin observaciones</Text>;
  }

  const resultado = propuesta?.origen === d ? propuesta.resultado : null;
  const nota = variables.find((variable) => variable.nota)?.nota;
  const optimizar = () => {
    setOcupado(true);
    setFallo(false);
    temporizador.current = setTimeout(() => {
      try {
        const resultado = optimizarDiseno({
          datos: d, calcular: (datos) => datos === d ? actual : calcular(datos), variables,
        });
        setPropuesta({ origen: d, resultado });
      } catch {
        setFallo(true);
      } finally {
        setOcupado(false);
      }
    }, 0);
  };

  return (
    <View style={s.panel}>
      {!resultado && <Boton texto="Optimizar diseño" acento={acento} onPress={optimizar} deshabilitado={ocupado} />}
      {ocupado && <ActivityIndicator color={acento} accessibilityLabel="Buscando ajustes de diseño" />}
      {fallo && <Text style={s.error}>No se pudo completar la optimización.</Text>}
      {resultado && (
        <>
          {resultado.mejoro ? (
            <View accessibilityLabel="Cambios propuestos">
              <View style={s.fila}>
                {['Campo', 'Antes', 'Después'].map((titulo) => <Text key={titulo} style={s.columna}>{titulo}</Text>)}
              </View>
              {resultado.cambios.map(({ campo, antes, despues }) => {
                const [etiqueta, , opciones] = etiquetas[campo];
                const mostrar = (valor) => opciones?.find(([id]) => id === valor)?.[1] ?? (valor || '—');
                return (
                  <View key={campo} style={s.fila}>
                    <Text style={s.columna}>{etiqueta}</Text>
                    <Text style={s.columna}>{mostrar(antes)}</Text>
                    <Text style={s.columna}>{mostrar(despues)}</Text>
                  </View>
                );
              })}
              {nota && <Text style={s.texto}>{nota}</Text>}
            </View>
          ) : <Text style={s.texto}>No se encontró un ajuste cercano que elimine las observaciones</Text>}
          <Text style={s.texto}>
            Observaciones restantes · {resultado.despues.errores.length + resultado.despues.avisos.length}
          </Text>
          {resultado.despues.errores.map((error, i) => <Text key={i} style={s.error}>{error}</Text>)}
          {resultado.despues.avisos.map((aviso, i) => (
            <Text key={i} style={s.texto}>
              {resultado.informativos.includes(aviso) ? 'Informativo · ' : ''}{aviso}
            </Text>
          ))}
          {resultado.mejoro && <Boton texto="Aplicar" acento={acento} onPress={() => {
            setD((previo) => previo === propuesta.origen ? resultado.datos : previo);
            setPropuesta(null);
          }} />}
          <Boton texto="Descartar" secundario onPress={() => setPropuesta(null)} />
        </>
      )}
    </View>
  );
}

const estilos = crearEstilos((C) => ({
  panel: { marginVertical: 12, gap: 6 },
  fila: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.linea },
  columna: { flex: 1, padding: 6, color: C.tinta, fontFamily: F.texto },
  texto: { color: C.tinta, fontFamily: F.texto },
  error: { color: C.mal, fontFamily: F.texto },
}));
