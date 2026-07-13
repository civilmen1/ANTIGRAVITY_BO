import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { getMovimientos } from '../database/db';

export default function DashboardScreen({ navigation }) {
  const theme = useTheme();
  const [movimientos, setMovimientos] = useState([]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    const movs = await getMovimientos();
    setMovimientos(movs.slice(0, 5)); // Mostrar solo los últimos 5
  };

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleLarge" style={{ color: theme.colors.primary }}>Nuevo Movimiento</Text>
          <Text variant="bodyMedium" style={{ color: '#fff' }}>Registrar entrada o salida de material</Text>
        </Card.Content>
        <Card.Actions>
          <Button mode="contained" onPress={() => navigation.navigate('Movimiento', { tipo: 'RETIRO' })} style={{ marginRight: 10 }}>Retiro</Button>
          <Button mode="outlined" onPress={() => navigation.navigate('Movimiento', { tipo: 'ENTREGA' })}>Entrega</Button>
        </Card.Actions>
      </Card>

      <View style={styles.grid}>
        <Button 
          mode="contained-tonal" 
          icon="account-group" 
          style={styles.gridButton} 
          onPress={() => navigation.navigate('Propietarios')}
        >
          Propietarios
        </Button>
        <Button 
          mode="contained-tonal" 
          icon="clipboard-list" 
          style={styles.gridButton} 
          onPress={() => navigation.navigate('Inventario')}
        >
          Estado de Cuenta
        </Button>
      </View>

      <Text variant="titleLarge" style={styles.sectionTitle}>Últimos Movimientos</Text>
      {movimientos.length === 0 ? (
        <Text style={styles.emptyText}>No hay movimientos registrados.</Text>
      ) : (
        movimientos.map(mov => (
          <Card key={mov.id} style={styles.movCard}>
            <Card.Title 
              title={`${mov.tipo} - ${mov.fecha}`} 
              subtitle={`Propietario: ${mov.propietario_nombre || 'N/A'}`} 
              titleStyle={{ color: mov.tipo === 'RETIRO' ? '#ff6b6b' : '#51cf66' }}
              subtitleStyle={{ color: '#ccc' }}
            />
            <Card.Content>
              <Text variant="bodyMedium" style={{ color: '#eee' }}>Origen: {mov.obraOrigen}</Text>
              <Text variant="bodyMedium" style={{ color: '#eee' }}>Destino: {mov.obraDestino}</Text>
            </Card.Content>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 15,
  },
  card: {
    marginBottom: 20,
    backgroundColor: '#007CC7'
  },
  grid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  gridButton: {
    flex: 1,
    marginHorizontal: 5,
  },
  sectionTitle: {
    color: '#fff',
    marginBottom: 10,
    fontWeight: 'bold',
  },
  movCard: {
    marginBottom: 10,
    backgroundColor: '#12232E'
  },
  emptyText: {
    color: '#aaa',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 20
  }
});
