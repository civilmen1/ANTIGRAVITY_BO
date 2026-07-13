import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, Card, DataTable, Menu, Button, useTheme } from 'react-native-paper';
import { getPropietarios, getInventarioPropietario } from '../database/db';

export default function InventarioScreen() {
  const theme = useTheme();
  
  const [propietarios, setPropietarios] = useState([]);
  const [propietarioSeleccionado, setPropietarioSeleccionado] = useState(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [inventario, setInventario] = useState([]);

  useEffect(() => {
    async function load() {
      const data = await getPropietarios();
      setPropietarios(data);
    }
    load();
  }, []);

  useEffect(() => {
    async function loadInv() {
      if (propietarioSeleccionado) {
        const inv = await getInventarioPropietario(propietarioSeleccionado.id);
        setInventario(inv);
      } else {
        setInventario([]);
      }
    }
    loadInv();
  }, [propietarioSeleccionado]);

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.card}>
        <Card.Title title="Estado de Cuenta" subtitle="Filtrar por propietario" titleStyle={{ color: '#fff' }} />
        <Card.Content>
          <Menu
            visible={menuVisible}
            onDismiss={() => setMenuVisible(false)}
            anchor={
              <Button mode="contained-tonal" onPress={() => setMenuVisible(true)}>
                {propietarioSeleccionado ? propietarioSeleccionado.nombre : 'Seleccionar Propietario'}
              </Button>
            }
          >
            {propietarios.map(p => (
              <Menu.Item 
                key={p.id} 
                onPress={() => { setPropietarioSeleccionado(p); setMenuVisible(false); }} 
                title={p.nombre} 
              />
            ))}
            {propietarios.length === 0 && <Menu.Item title="No hay propietarios" />}
          </Menu>
        </Card.Content>
      </Card>

      {propietarioSeleccionado && (
        <Card style={styles.card}>
          <Card.Content style={{ paddingHorizontal: 0 }}>
            {inventario.length === 0 ? (
              <Text style={styles.empty}>No hay movimientos registrados para este propietario.</Text>
            ) : (
              <DataTable>
                <DataTable.Header style={styles.header}>
                  <DataTable.Title textStyle={{ color: '#fff' }}>Material</DataTable.Title>
                  <DataTable.Title numeric textStyle={{ color: '#fff' }}>Unid.</DataTable.Title>
                  <DataTable.Title numeric textStyle={{ color: '#fff' }}>Entr.</DataTable.Title>
                  <DataTable.Title numeric textStyle={{ color: '#fff' }}>Retir.</DataTable.Title>
                  <DataTable.Title numeric textStyle={{ color: theme.colors.primary }}>Saldo</DataTable.Title>
                </DataTable.Header>

                {inventario.map((row, idx) => (
                  <DataTable.Row key={idx} style={styles.row}>
                    <DataTable.Cell textStyle={{ color: '#ddd' }}>{row.descripcion}</DataTable.Cell>
                    <DataTable.Cell numeric textStyle={{ color: '#ccc' }}>{row.unidad}</DataTable.Cell>
                    <DataTable.Cell numeric textStyle={{ color: '#51cf66' }}>{row.entregas}</DataTable.Cell>
                    <DataTable.Cell numeric textStyle={{ color: '#ff6b6b' }}>{row.retiros}</DataTable.Cell>
                    <DataTable.Cell numeric textStyle={{ color: row.saldo >= 0 ? '#51cf66' : '#ff6b6b', fontWeight: 'bold' }}>
                      {row.saldo}
                    </DataTable.Cell>
                  </DataTable.Row>
                ))}
              </DataTable>
            )}
            
            {inventario.length > 0 && (
              <Text style={styles.leyenda}>
                * <Text style={{color: '#51cf66'}}>Saldo Positivo (+)</Text>: Material que el propietario entregó a obra y no se ha devuelto.{'\n'}
                * <Text style={{color: '#ff6b6b'}}>Saldo Negativo (-)</Text>: Material que el propietario ha retirado (puede ser devolución).
              </Text>
            )}
          </Card.Content>
        </Card>
      )}
      <View style={{height: 40}}/>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 15,
  },
  card: {
    backgroundColor: '#12232E',
    marginBottom: 20,
  },
  empty: {
    color: '#aaa',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 20
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: '#444'
  },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: '#222'
  },
  leyenda: {
    color: '#aaa',
    fontSize: 12,
    marginTop: 15,
    paddingHorizontal: 15
  }
});
