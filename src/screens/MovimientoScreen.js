import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { TextInput, Button, Text, IconButton, Divider, Menu, useTheme } from 'react-native-paper';
import { getPropietarios } from '../database/db';

export default function MovimientoScreen({ route, navigation }) {
  const { tipo } = route.params; // 'RETIRO' o 'ENTREGA'
  const theme = useTheme();

  const [obraOrigen, setObraOrigen] = useState('');
  const [obraDestino, setObraDestino] = useState('');
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  
  const [propietarios, setPropietarios] = useState([]);
  const [propietarioSeleccionado, setPropietarioSeleccionado] = useState(null);
  const [menuVisible, setMenuVisible] = useState(false);

  const [items, setItems] = useState([]);
  
  // Temporal state for new item
  const [desc, setDesc] = useState('');
  const [unidad, setUnidad] = useState('');
  const [cant, setCant] = useState('');

  useEffect(() => {
    async function load() {
      const data = await getPropietarios();
      setPropietarios(data);
      if (data.length > 0) setPropietarioSeleccionado(data[0]);
    }
    load();
  }, []);

  const addItem = () => {
    if (!desc.trim() || !cant.trim()) {
      Alert.alert('Error', 'Descripción y Cantidad son obligatorias');
      return;
    }
    const num = parseFloat(cant);
    if (isNaN(num) || num <= 0) {
      Alert.alert('Error', 'La cantidad debe ser un número válido mayor a 0');
      return;
    }
    
    setItems([...items, { descripcion: desc, unidad: unidad || 'Pza', cantidad: num }]);
    setDesc('');
    setUnidad('');
    setCant('');
  };

  const removeItem = (index) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const handleNext = () => {
    if (!propietarioSeleccionado) {
      Alert.alert('Error', 'Seleccione un propietario');
      return;
    }
    if (!obraOrigen.trim() || !obraDestino.trim()) {
      Alert.alert('Error', 'Debe especificar origen y destino');
      return;
    }
    if (items.length === 0) {
      Alert.alert('Error', 'Debe agregar al menos un ítem al movimiento');
      return;
    }
    
    // Pasar los datos a la pantalla de resumen
    navigation.navigate('ResumenMovimiento', {
      tipo,
      obraOrigen,
      obraDestino,
      fecha,
      propietario: propietarioSeleccionado,
      items
    });
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.sectionTitle}>Datos Generales</Text>
      
      <Menu
        visible={menuVisible}
        onDismiss={() => setMenuVisible(false)}
        anchor={
          <Button mode="outlined" onPress={() => setMenuVisible(true)} style={{ marginBottom: 15 }}>
            Propietario: {propietarioSeleccionado ? propietarioSeleccionado.nombre : 'Seleccionar...'}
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
        {propietarios.length === 0 && <Menu.Item title="No hay propietarios (crea uno primero)" />}
      </Menu>

      <TextInput label="Obra Origen" value={obraOrigen} onChangeText={setObraOrigen} style={styles.input} mode="outlined" />
      <TextInput label="Obra Destino" value={obraDestino} onChangeText={setObraDestino} style={styles.input} mode="outlined" />
      <TextInput label="Fecha (YYYY-MM-DD)" value={fecha} onChangeText={setFecha} style={styles.input} mode="outlined" />

      <Divider style={{ marginVertical: 15, backgroundColor: '#555' }} />
      <Text style={styles.sectionTitle}>Añadir Ítems</Text>

      <View style={styles.itemForm}>
        <TextInput label="Descripción del material" value={desc} onChangeText={setDesc} style={[styles.input, { flex: 2, marginRight: 5 }]} mode="outlined" />
        <View style={styles.row}>
          <TextInput label="Unidad" value={unidad} onChangeText={setUnidad} placeholder="Ej: Kg, Pza" style={[styles.input, { flex: 1, marginRight: 5 }]} mode="outlined" />
          <TextInput label="Cant." value={cant} onChangeText={setCant} keyboardType="numeric" style={[styles.input, { flex: 1, marginRight: 5 }]} mode="outlined" />
          <IconButton icon="plus" mode="contained" containerColor={theme.colors.primary} iconColor="#000" size={24} onPress={addItem} style={{ marginTop: 5 }} />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Lista de Ítems ({items.length})</Text>
      {items.length === 0 ? (
        <Text style={styles.empty}>Ningún ítem agregado.</Text>
      ) : (
        items.map((it, index) => (
          <View key={index} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>{it.descripcion}</Text>
              <Text style={{ color: '#aaa' }}>{it.cantidad} {it.unidad}</Text>
            </View>
            <IconButton icon="delete" iconColor="#ff6b6b" size={20} onPress={() => removeItem(index)} />
          </View>
        ))
      )}

      <Button mode="contained" style={styles.nextButton} onPress={handleNext}>
        Continuar al Resumen
      </Button>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 15,
  },
  sectionTitle: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 10,
  },
  input: {
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemForm: {
    backgroundColor: '#12232E',
    padding: 10,
    borderRadius: 8,
    marginBottom: 15,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12232E',
    padding: 10,
    borderRadius: 5,
    marginBottom: 5,
  },
  empty: {
    color: '#aaa',
    fontStyle: 'italic',
    marginBottom: 20
  },
  nextButton: {
    marginTop: 20,
    paddingVertical: 8,
  }
});
