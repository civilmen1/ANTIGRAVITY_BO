// Esqueleto de FRAVA Agua. La tarea 070 lo reemplaza por el menú de obras.
import React from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { C, E } from '../frava-canal/src/ui/tema';
import { Titulo } from '../frava-canal/src/ui/piezas';

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fondo || '#F4F1E8' }}>
        <StatusBar style="dark" />
        <View style={{ padding: E.grande }}>
          <Titulo n="9">FRAVA Agua</Titulo>
          <Text>Agua potable por gravedad y alcantarillado sanitario y pluvial.</Text>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
