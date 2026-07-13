import * as SQLite from 'expo-sqlite';

let db = null;

// En Expo SDK recientes, usamos openDatabaseAsync
export const getDB = async () => {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('inventarios.db');
  return db;
};

export const initDB = async () => {
  try {
    const database = await getDB();
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS Propietarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL UNIQUE,
        telefono TEXT,
        email TEXT
      );
      
      CREATE TABLE IF NOT EXISTS Movimientos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo TEXT NOT NULL, -- 'RETIRO' o 'ENTREGA'
        obraOrigen TEXT,
        obraDestino TEXT,
        fecha TEXT,
        propietario_id INTEGER,
        firma TEXT, -- QR Code UUID o string base64
        FOREIGN KEY(propietario_id) REFERENCES Propietarios(id)
      );
      
      CREATE TABLE IF NOT EXISTS Items_Movimiento (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        movimiento_id INTEGER,
        descripcion TEXT NOT NULL,
        unidad TEXT,
        cantidad REAL,
        FOREIGN KEY(movimiento_id) REFERENCES Movimientos(id)
      );
    `);
    console.log("Base de datos inicializada correctamente");
  } catch (error) {
    console.error("Error inicializando base de datos:", error);
  }
};

// CRUD Propietarios
export const addPropietario = async (nombre, telefono = "", email = "") => {
  const database = await getDB();
  const result = await database.runAsync(
    'INSERT INTO Propietarios (nombre, telefono, email) VALUES (?, ?, ?)',
    nombre, telefono, email
  );
  return result.lastInsertRowId;
};

export const getPropietarios = async () => {
  const database = await getDB();
  const allRows = await database.getAllAsync('SELECT * FROM Propietarios ORDER BY nombre ASC');
  return allRows;
};

// CRUD Movimientos
export const addMovimiento = async (tipo, obraOrigen, obraDestino, fecha, propietario_id, firma, items) => {
  const database = await getDB();
  
  // En SQLite Expo, para transacciones se recomienda usar withTransactionAsync pero también podemos insertar secuencialmente para simplicidad.
  // Iniciar transaccion manual
  await database.runAsync('BEGIN TRANSACTION');
  try {
    const resultMov = await database.runAsync(
      'INSERT INTO Movimientos (tipo, obraOrigen, obraDestino, fecha, propietario_id, firma) VALUES (?, ?, ?, ?, ?, ?)',
      tipo, obraOrigen, obraDestino, fecha, propietario_id, firma
    );
    const movId = resultMov.lastInsertRowId;
    
    // Insertar items
    for (const item of items) {
      await database.runAsync(
        'INSERT INTO Items_Movimiento (movimiento_id, descripcion, unidad, cantidad) VALUES (?, ?, ?, ?)',
        movId, item.descripcion, item.unidad, item.cantidad
      );
    }
    await database.runAsync('COMMIT');
    return movId;
  } catch (err) {
    await database.runAsync('ROLLBACK');
    throw err;
  }
};

export const getMovimientos = async () => {
  const database = await getDB();
  return await database.getAllAsync(`
    SELECT m.*, p.nombre as propietario_nombre 
    FROM Movimientos m 
    LEFT JOIN Propietarios p ON m.propietario_id = p.id
    ORDER BY m.id DESC
  `);
};

export const getMovimientoDetalle = async (id) => {
  const database = await getDB();
  const movimiento = await database.getFirstAsync(`
    SELECT m.*, p.nombre as propietario_nombre 
    FROM Movimientos m 
    LEFT JOIN Propietarios p ON m.propietario_id = p.id
    WHERE m.id = ?
  `, id);
  
  if (movimiento) {
    const items = await database.getAllAsync('SELECT * FROM Items_Movimiento WHERE movimiento_id = ?', id);
    movimiento.items = items;
  }
  return movimiento;
};

// Inventario por Propietario (Estado de Cuenta simple)
export const getInventarioPropietario = async (propietario_id) => {
  const database = await getDB();
  // Retiros restan al inventario de la empresa origen y suman a la obraDestino?
  // Para simplificar: solo queremos saber qué se entregó y qué se retiró de un propietario
  const retiros = await database.getAllAsync(`
    SELECT i.descripcion, i.unidad, SUM(i.cantidad) as total
    FROM Items_Movimiento i
    JOIN Movimientos m ON i.movimiento_id = m.id
    WHERE m.propietario_id = ? AND m.tipo = 'RETIRO'
    GROUP BY i.descripcion, i.unidad
  `, propietario_id);
  
  const entregas = await database.getAllAsync(`
    SELECT i.descripcion, i.unidad, SUM(i.cantidad) as total
    FROM Items_Movimiento i
    JOIN Movimientos m ON i.movimiento_id = m.id
    WHERE m.propietario_id = ? AND m.tipo = 'ENTREGA'
    GROUP BY i.descripcion, i.unidad
  `, propietario_id);
  
  // Consolidar
  const inventario = {};
  retiros.forEach(r => {
    const key = r.descripcion + '|' + r.unidad;
    inventario[key] = { descripcion: r.descripcion, unidad: r.unidad, retiros: r.total, entregas: 0, saldo: -r.total };
  });
  
  entregas.forEach(e => {
    const key = e.descripcion + '|' + e.unidad;
    if (!inventario[key]) {
      inventario[key] = { descripcion: e.descripcion, unidad: e.unidad, retiros: 0, entregas: e.total, saldo: e.total };
    } else {
      inventario[key].entregas = e.total;
      inventario[key].saldo += e.total;
    }
  });
  
  return Object.values(inventario);
};
