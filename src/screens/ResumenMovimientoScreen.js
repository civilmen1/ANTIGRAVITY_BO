import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { Text, Button, Card, Divider, useTheme } from 'react-native-paper';
import QRCode from 'react-native-qrcode-svg';
import { addMovimiento } from '../database/db';
import { generateAndSharePDF } from '../utils/pdfGenerator';
import * as FileSystem from 'expo-file-system';

// Generador simple de UUID para la firma del dispositivo
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export default function ResumenMovimientoScreen({ route, navigation }) {
  const { tipo, obraOrigen, obraDestino, fecha, propietario, items } = route.params;
  const theme = useTheme();
  
  const [firma] = useState(generateUUID());
  const [guardado, setGuardado] = useState(false);
  const [loading, setLoading] = useState(false);
  const qrRef = useRef();

  const handleSaveAndPDF = async () => {
    setLoading(true);
    try {
      // 1. Guardar en Base de Datos (solo una vez)
      if (!guardado) {
        await addMovimiento(tipo, obraOrigen, obraDestino, fecha, propietario.id, firma, items);
        setGuardado(true);
      }
      
      // 2. Extraer Base64 del QR Code
      qrRef.current.toDataURL(async (dataURL) => {
        const movimientoInfo = { tipo, obraOrigen, obraDestino, fecha, propietario, items, firma };
        // 3. Generar PDF
        await generateAndSharePDF(movimientoInfo, dataURL);
        
        Alert.alert('Éxito', 'El movimiento fue registrado y el PDF generado.');
        navigation.popToTop(); // Volver al inicio
      });
      
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Hubo un problema al guardar o generar el documento.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.card}>
        <Card.Content>
          <Text style={styles.title}>Verifica los datos</Text>
          <Text style={styles.info}>Tipo: <Text style={{fontWeight: 'bold', color: theme.colors.primary}}>{tipo}</Text></Text>
          <Text style={styles.info}>Propietario: {propietario.nombre}</Text>
          <Text style={styles.info}>Origen: {obraOrigen}</Text>
          <Text style={styles.info}>Destino: {obraDestino}</Text>
          <Text style={styles.info}>Fecha: {fecha}</Text>
          
          <Divider style={styles.divider} />
          
          <Text style={styles.title}>Ítems ({items.length})</Text>
          {items.map((item, idx) => (
            <Text key={idx} style={styles.itemText}>- {item.descripcion} ({item.cantidad} {item.unidad})</Text>
          ))}
          
          <Divider style={styles.divider} />
          
          <View style={styles.qrContainer}>
            <Text style={styles.qrTitle}>Firma Digital del Dispositivo</Text>
            <QRCode
              value={`INVENTARIOS-FRABA|${firma}|${fecha}`}
              size={150}
              getRef={(c) => { qrRef.current = c; }}
            />
            <Text style={styles.firmaHash}>{firma.split('-')[0].toUpperCase()}</Text>
          </View>
        </Card.Content>
      </Card>

      <Button 
        mode="contained" 
        icon="check-circle"
        onPress={handleSaveAndPDF} 
        loading={loading}
        disabled={loading}
        style={styles.btn}
      >
        Guardar Registro y Enviar PDF
      </Button>
      
      <Button 
        mode="outlined" 
        onPress={() => navigation.goBack()}
        disabled={loading}
        style={styles.btn}
      >
        Atrás para modificar
      </Button>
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
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  info: {
    color: '#ccc',
    fontSize: 16,
    marginBottom: 5,
  },
  itemText: {
    color: '#ddd',
    fontSize: 15,
    marginBottom: 3,
  },
  divider: {
    marginVertical: 15,
    backgroundColor: '#444'
  },
  qrContainer: {
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
  },
  qrTitle: {
    color: '#333',
    fontWeight: 'bold',
    marginBottom: 15,
  },
  firmaHash: {
    color: '#666',
    marginTop: 10,
    fontSize: 12,
    fontWeight: 'bold',
  },
  btn: {
    marginBottom: 15,
    paddingVertical: 5,
  }
});
