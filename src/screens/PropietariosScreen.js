import React, { useState, useCallback } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { List, FAB, Text, useTheme } from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { getPropietarios } from '../database/db';

export default function PropietariosScreen({ navigation }) {
  const theme = useTheme();
  const [propietarios, setPropietarios] = useState([]);

  useFocusEffect(
    useCallback(() => {
      loadPropietarios();
    }, [])
  );

  const loadPropietarios = async () => {
    const data = await getPropietarios();
    setPropietarios(data);
  };

  return (
    <View style={styles.container}>
      {propietarios.length === 0 ? (
        <Text style={styles.emptyText}>No hay propietarios registrados.</Text>
      ) : (
        <FlatList
          data={propietarios}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <List.Item
              title={item.nombre}
              titleStyle={{ color: '#fff', fontWeight: 'bold' }}
              description={`Tel: ${item.telefono || 'N/A'} | Email: ${item.email || 'N/A'}`}
              descriptionStyle={{ color: '#ccc' }}
              left={props => <List.Icon {...props} icon="account" color={theme.colors.primary} />}
              style={styles.listItem}
            />
          )}
        />
      )}
      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => navigation.navigate('CrearPropietario')}
        color="#000"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 10,
  },
  listItem: {
    backgroundColor: '#12232E',
    marginBottom: 8,
    borderRadius: 8,
  },
  emptyText: {
    color: '#aaa',
    textAlign: 'center',
    marginTop: 50,
    fontSize: 16
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
  },
});
