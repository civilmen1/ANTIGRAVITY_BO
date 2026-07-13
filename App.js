import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Provider as PaperProvider, MD3DarkTheme } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initDB } from './src/database/db';
import { Text, View, ActivityIndicator } from 'react-native';

// Pantallas
import DashboardScreen from './src/screens/DashboardScreen';
import PropietariosScreen from './src/screens/PropietariosScreen';
import CrearPropietarioScreen from './src/screens/CrearPropietarioScreen';
import MovimientoScreen from './src/screens/MovimientoScreen';
import ResumenMovimientoScreen from './src/screens/ResumenMovimientoScreen';
import InventarioScreen from './src/screens/InventarioScreen';

const Stack = createNativeStackNavigator();

// Tema corporativo oscuro para "Inventarios"
const theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#4DA8DA',
    secondary: '#12232E',
    background: '#203647',
    surface: '#007CC7',
  },
};

export default function App() {
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    async function setup() {
      await initDB();
      setDbReady(true);
    }
    setup();
  }, []);

  if (!dbReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={{ color: '#fff', marginTop: 10 }}>Iniciando base de datos...</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <NavigationContainer>
          <Stack.Navigator 
            initialRouteName="Dashboard"
            screenOptions={{
              headerStyle: { backgroundColor: theme.colors.secondary },
              headerTintColor: '#fff',
              contentStyle: { backgroundColor: theme.colors.background }
            }}
          >
            <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Inventarios Fraba' }} />
            <Stack.Screen name="Propietarios" component={PropietariosScreen} options={{ title: 'Propietarios' }} />
            <Stack.Screen name="CrearPropietario" component={CrearPropietarioScreen} options={{ title: 'Nuevo Propietario' }} />
            <Stack.Screen name="Movimiento" component={MovimientoScreen} options={({ route }) => ({ title: route.params?.tipo === 'RETIRO' ? 'Retiro de Material' : 'Entrega de Material' })} />
            <Stack.Screen name="ResumenMovimiento" component={ResumenMovimientoScreen} options={{ title: 'Resumen y Proforma' }} />
            <Stack.Screen name="Inventario" component={InventarioScreen} options={{ title: 'Estado de Cuenta' }} />
          </Stack.Navigator>
        </NavigationContainer>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
