const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');

const app = express();
const db = new Database('./database.db');

function normalizeCategory(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const noAccents = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  return noAccents.charAt(0).toUpperCase() + noAccents.slice(1);
}

// middlewares
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cors());
app.use(express.static(path.join(__dirname, '../frontend')));

// tabla products
try {
  db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  category TEXT,
  expiry_date TEXT,
  quantity INTEGER,
  image_url TEXT DEFAULT '',
  created_at TEXT,
  created_by_name TEXT DEFAULT '',
  resolution_status TEXT DEFAULT 'active',
  resolved_quantity INTEGER DEFAULT 0,
  resolved_at TEXT
)
`);
} catch (err) {
  console.error('Error creando tabla products:', err.message);
}

// migracion products
try {
  const columns = db.prepare(`PRAGMA table_info(products)`).all();
  const existing = new Set(columns.map(c => c.name));
  const migrations = [
    { name: 'user_id', sql: `ALTER TABLE products ADD COLUMN user_id INTEGER DEFAULT NULL` },
    { name: 'image_url', sql: `ALTER TABLE products ADD COLUMN image_url TEXT DEFAULT ''` },
    { name: 'created_at', sql: `ALTER TABLE products ADD COLUMN created_at TEXT` },
    { name: 'created_by_name', sql: `ALTER TABLE products ADD COLUMN created_by_name TEXT DEFAULT ''` },
    { name: 'resolution_status', sql: `ALTER TABLE products ADD COLUMN resolution_status TEXT DEFAULT 'active'` },
    { name: 'resolved_quantity', sql: `ALTER TABLE products ADD COLUMN resolved_quantity INTEGER DEFAULT 0` },
    { name: 'resolved_at', sql: `ALTER TABLE products ADD COLUMN resolved_at TEXT` }
  ];

  migrations.forEach(migration => {
    if (!existing.has(migration.name)) {
      try {
        db.exec(migration.sql);
      } catch (migrateErr) {
        console.error(`Error migrando columna ${migration.name}:`, migrateErr.message);
      }
    }
  });
} catch (err) {
  console.error('Error en migraciones de products:', err.message);
}

try {
  db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
)
`);
} catch (err) {
  console.error('Error creando tabla users:', err.message);
}

// migracion users
try {
  const columns = db.prepare(`PRAGMA table_info(users)`).all();
  const existing = new Set(columns.map(c => c.name));
  const migrations = [
    { name: 'business_address', sql: `ALTER TABLE users ADD COLUMN business_address TEXT DEFAULT ''` },
    { name: 'alert_threshold', sql: `ALTER TABLE users ADD COLUMN alert_threshold INTEGER DEFAULT 3` },
    { name: 'alert_push', sql: `ALTER TABLE users ADD COLUMN alert_push INTEGER DEFAULT 0` },
    { name: 'profile_photo', sql: `ALTER TABLE users ADD COLUMN profile_photo TEXT DEFAULT ''` }
  ];

  migrations.forEach(migration => {
    if (!existing.has(migration.name)) {
      try {
        db.exec(migration.sql);
      } catch (migrateErr) {
        console.error(`Error migrando columna ${migration.name}:`, migrateErr.message);
      }
    }
  });
} catch (err) {
  console.error('Error en migraciones de users:', err.message);
}

try {
  db.exec(`
CREATE TABLE IF NOT EXISTS operators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'Operario',
  active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL
)
`);
} catch (err) {
  console.error('Error creando tabla operators:', err.message);
}

// ruta base
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// crear producto
app.post('/products', (req, res) => {
  try {
    console.log(req.body);

    const { name, category, expiry_date, quantity, user_id, image_url, created_by_name } = req.body;
    const normalizedCategory = normalizeCategory(category);
    const createdAt = new Date().toISOString();
    const actorName = String(created_by_name || '').trim() || 'Administrador';

    // validacion
    if (!name || !expiry_date || !user_id) {
      return res.status(400).send('Faltan datos obligatorios (name, expiry_date, user_id)');
    }

    const result = db.prepare(
      `INSERT INTO products (name, category, expiry_date, quantity, user_id, image_url, created_at, created_by_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(name, normalizedCategory, expiry_date, quantity, user_id, String(image_url || '').trim(), createdAt, actorName);
    
    res.send({ id: result.lastInsertRowid });
  } catch (err) {
    console.error(err);
    return res.status(500).send('Error al guardar');
  }
});

// actualizar producto
app.put('/products/:id', (req, res) => {
  try {
    const productId = parseInt(req.params.id, 10);
    const userId = parseInt(req.body.user_id, 10);
    if (!productId || Number.isNaN(productId) || !userId || Number.isNaN(userId)) {
      return res.status(400).json({ message: 'ID de producto e ID de usuario inválidos.' });
    }

    const { name, category, expiry_date, quantity, image_url, resolution_status, resolved_quantity, resolved_at } = req.body;
    const fields = [];
    const values = [];

    if (name !== undefined) {
      fields.push('name = ?');
      values.push(String(name).trim());
    }

    if (category !== undefined) {
      fields.push('category = ?');
      values.push(normalizeCategory(category));
    }

    if (expiry_date !== undefined) {
      fields.push('expiry_date = ?');
      values.push(String(expiry_date).trim());
    }

    if (quantity !== undefined) {
      const parsedQty = parseInt(quantity, 10) || 0;
      fields.push('quantity = ?');
      values.push(parsedQty);

      // si hay stock se reactiva
      if (parsedQty > 0 && resolution_status === undefined) {
        fields.push('resolution_status = ?');
        values.push('active');
        fields.push('resolved_quantity = ?');
        values.push(0);
        fields.push('resolved_at = ?');
        values.push(null);
      }
    }

    if (image_url !== undefined) {
      fields.push('image_url = ?');
      values.push(String(image_url || '').trim());
    }

    if (resolution_status !== undefined) {
      const allowed = new Set(['active', 'retired', 'sold']);
      const normalized = String(resolution_status || '').trim().toLowerCase();
      if (!allowed.has(normalized)) {
        return res.status(400).json({ message: 'Estado de resolucion invalido.' });
      }
      fields.push('resolution_status = ?');
      values.push(normalized);
    }

    if (resolved_quantity !== undefined) {
      fields.push('resolved_quantity = ?');
      values.push(Math.max(0, parseInt(resolved_quantity, 10) || 0));
    }

    if (resolved_at !== undefined) {
      fields.push('resolved_at = ?');
      values.push(resolved_at ? String(resolved_at).trim() : null);
    }

    if (!fields.length) {
      return res.status(400).json({ message: 'No hay campos para actualizar.' });
    }

    values.push(productId);
    values.push(userId);
    const result = db.prepare(`UPDATE products SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);
    if (result.changes) {
      return res.json({ message: 'Producto actualizado.' });
    }

    // si no cambia, comprobar si existe
    const row = db.prepare('SELECT id FROM products WHERE id = ? AND user_id = ?').get(productId, userId);
    if (!row) {
      return res.status(404).json({ message: 'Producto no encontrado o no tienes permiso.' });
    }
    return res.json({ message: 'Producto actualizado.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al actualizar producto.' });
  }
});

app.post('/products/:id/resolve', (req, res) => {
  try {
    const productId = parseInt(req.params.id, 10);
    const userId = parseInt(req.body.user_id, 10);
    if (!productId || Number.isNaN(productId) || !userId || Number.isNaN(userId)) {
      return res.status(400).json({ message: 'ID de producto e ID de usuario inválidos.' });
    }

    const action = String(req.body.action || '').trim().toLowerCase();
    if (action !== 'retired' && action !== 'sold') {
      return res.status(400).json({ message: 'Accion invalida. Usa retired o sold.' });
    }

    const product = db.prepare('SELECT id, quantity FROM products WHERE id = ? AND user_id = ?').get(productId, userId);
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado o no tienes permiso.' });
    }

    const qty = Math.max(0, parseInt(product.quantity, 10) || 0);
    const resolvedAt = new Date().toISOString();

    db.prepare(
      `UPDATE products
       SET quantity = 0,
           resolution_status = ?,
           resolved_quantity = ?,
           resolved_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(action, qty, resolvedAt, productId, userId);

    return res.json({
      message: action === 'retired' ? 'Producto marcado como retirado.' : 'Producto marcado como vendido.',
      resolved_quantity: qty
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al resolver producto.' });
  }
});

// eliminar producto
app.delete('/products/:id', (req, res) => {
  try {
    const productId = parseInt(req.params.id, 10);
    const userId = parseInt(req.query.user_id, 10);
    if (!productId || Number.isNaN(productId) || !userId || Number.isNaN(userId)) {
      return res.status(400).json({ message: 'ID de producto e ID de usuario inválidos.' });
    }

    const result = db.prepare('DELETE FROM products WHERE id = ? AND user_id = ?').run(productId, userId);
    if (!result.changes) {
      return res.status(404).json({ message: 'Producto no encontrado o no tienes permiso.' });
    }
    return res.json({ message: 'Producto eliminado.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al eliminar producto.' });
  }
});

// obtener productos y alertas
app.get('/products', (req, res) => {
  try {
    const userId = parseInt(req.query.user_id, 10);
    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({ message: 'user_id requerido.' });
    }

    const rows = db.prepare(`SELECT * FROM products WHERE user_id = ?`).all(userId);

    const today = new Date();

    const productsWithAlerts = rows.map(product => {
      const expiry = new Date(product.expiry_date);
      const diffDays = (expiry - today) / (1000 * 60 * 60 * 24);
      const resolution = String(product.resolution_status || 'active').toLowerCase();

      let status = 'ok';

      if (resolution !== 'active') {
        status = resolution;
      } else if (diffDays <= 1) {
        status = 'urgente';
      } else if (diffDays <= 3) {
        status = 'proximo';
      }

      return {
        ...product,
        resolution_status: resolution,
        status,
        days_remaining: Math.ceil(diffDays)
      };
    });

    res.send(productsWithAlerts);
  } catch (err) {
    console.error(err);
    return res.status(500).send('Error al obtener productos');
  }
});

app.post('/auth/register', (req, res) => {
  try {
    const { firstName, lastName, businessName, email, password } = req.body;

    if (!firstName || !lastName || !businessName || !email || !password) {
      return res.status(400).json({ message: 'Faltan datos obligatorios.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const passwordHash = crypto
      .createHash('sha256')
      .update(String(password))
      .digest('hex');

    const createdAt = new Date().toISOString();

    const result = db.prepare(
      `INSERT INTO users (first_name, last_name, business_name, email, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      String(firstName).trim(),
      String(lastName).trim(),
      String(businessName).trim(),
      normalizedEmail,
      passwordHash,
      createdAt
    );

    return res.status(201).json({
      id: result.lastInsertRowid,
      message: 'Usuario registrado correctamente.'
    });
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE constraint failed: users.email')) {
      return res.status(409).json({ message: 'Este correo ya esta registrado.' });
    }

    console.error(err);
    return res.status(500).json({ message: 'Error al registrar usuario.' });
  }
});

app.post('/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Correo y contrasena son obligatorios.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const passwordHash = crypto
      .createHash('sha256')
      .update(String(password))
      .digest('hex');

    const user = db.prepare(
      `SELECT id, first_name, last_name, business_name, business_address, email, created_at, alert_threshold, alert_push, profile_photo
       FROM users
       WHERE email = ? AND password_hash = ?`
    ).get(normalizedEmail, passwordHash);

    if (!user) {
      return res.status(401).json({ message: 'Correo electronico o contrasena incorrectos.' });
    }

    return res.status(200).json({
      message: 'Inicio de sesion correcto.',
      user
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al iniciar sesion.' });
  }
});

app.post('/auth/forgot-password', (req, res) => {
  try {
    const rawEmail = String(req.body.email || '').trim().toLowerCase();
    if (!rawEmail) {
      return res.status(400).json({ message: 'El correo electronico es obligatorio.' });
    }

    const user = db.prepare(
      'SELECT id, first_name, email FROM users WHERE email = ?'
    ).get(rawEmail);

    // respuesta neutra para no revelar correo
    const safeResponse = () => res.status(200).json({
      message: 'Si el correo existe, hemos enviado un enlace de recuperacion.'
    });

    if (!user) {
      return safeResponse();
    }

    const resetToken = crypto.randomBytes(24).toString('hex');
    const protocol = req.protocol || 'http';
    const host = req.get('host');
    const resetLink = `${protocol}://${host}/reset-password.html?token=${resetToken}`;

    console.log(`[RECUPERACION] Enlace para ${user.email}: ${resetLink}`);
    return safeResponse();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al procesar la recuperacion.' });
  }
});

// actualizar datos de usuario
app.put('/auth/user/:id', (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!userId || isNaN(userId)) {
      return res.status(400).json({ message: 'ID de usuario inválido.' });
    }

    const { first_name, last_name, business_name, business_address, alert_threshold, alert_push, profile_photo } = req.body;
    const fields = [];
    const values = [];

    if (first_name !== undefined)       { fields.push('first_name = ?');       values.push(String(first_name).trim()); }
    if (last_name !== undefined)        { fields.push('last_name = ?');        values.push(String(last_name).trim()); }
    if (business_name !== undefined)    { fields.push('business_name = ?');    values.push(String(business_name).trim()); }
    if (business_address !== undefined) { fields.push('business_address = ?'); values.push(String(business_address).trim()); }
    if (alert_threshold !== undefined)  { fields.push('alert_threshold = ?');  values.push(parseInt(alert_threshold, 10) || 3); }
    if (alert_push !== undefined)       { fields.push('alert_push = ?');       values.push(alert_push ? 1 : 0); }
    if (profile_photo !== undefined)    { fields.push('profile_photo = ?');    values.push(String(profile_photo)); }

    if (fields.length === 0) {
      return res.status(400).json({ message: 'No hay campos para actualizar.' });
    }

    values.push(userId);
    const result = db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    if (result.changes === 0) return res.status(404).json({ message: 'Usuario no encontrado.' });
    
    const user = db.prepare(
      `SELECT id, first_name, last_name, business_name, business_address, email, created_at, alert_threshold, alert_push, profile_photo FROM users WHERE id = ?`
    ).get(userId);
    
    if (!user) return res.status(500).json({ message: 'Error al obtener usuario.' });
    res.json({ message: 'Usuario actualizado.', user });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al actualizar usuario.' });
  }
});

// obtener operarios
app.get('/operators', (req, res) => {
  try {
    const userId = parseInt(req.query.userId, 10);
    if (!userId || isNaN(userId)) {
      return res.status(400).json({ message: 'userId requerido.' });
    }
    const rows = db.prepare(
      `SELECT id, name, role, active FROM operators WHERE user_id = ? ORDER BY created_at ASC`
    ).all(userId);
    res.json(rows);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al obtener operarios.' });
  }
});

// anadir operario
app.post('/operators', (req, res) => {
  try {
    const { user_id, name, role, active } = req.body;
    if (!user_id || !name) {
      return res.status(400).json({ message: 'user_id y name son obligatorios.' });
    }
    const result = db.prepare(
      `INSERT INTO operators (user_id, name, role, active, created_at) VALUES (?, ?, ?, ?, ?)`
    ).run(
      parseInt(user_id, 10),
      String(name).trim(),
      String(role || 'Operario').trim(),
      active === undefined ? 1 : (active ? 1 : 0),
      new Date().toISOString()
    );
    res.status(201).json({ id: result.lastInsertRowid, message: 'Operario añadido.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al crear operario.' });
  }
});

// editar operario
app.put('/operators/:id', (req, res) => {
  try {
    const opId = parseInt(req.params.id, 10);
    if (!opId || isNaN(opId)) {
      return res.status(400).json({ message: 'ID inválido.' });
    }

    const { user_id, name, role, active } = req.body;
    const fields = [];
    const values = [];

    if (name !== undefined)   { fields.push('name = ?');   values.push(String(name).trim()); }
    if (role !== undefined)   { fields.push('role = ?');   values.push(String(role).trim() || 'Operario'); }
    if (active !== undefined) { fields.push('active = ?'); values.push(active ? 1 : 0); }

    if (fields.length === 0) {
      return res.status(400).json({ message: 'No hay campos para actualizar.' });
    }

    let whereClause = 'id = ?';
    if (user_id !== undefined) {
      whereClause += ' AND user_id = ?';
    }

    values.push(opId);
    if (user_id !== undefined) {
      values.push(parseInt(user_id, 10));
    }

    const result = db.prepare(`UPDATE operators SET ${fields.join(', ')} WHERE ${whereClause}`).run(...values);
    if (result.changes === 0) {
      return res.status(404).json({ message: 'Operario no encontrado.' });
    }
    return res.json({ message: 'Operario actualizado.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al actualizar operario.' });
  }
});

// eliminar operario
app.delete('/operators/:id', (req, res) => {
  try {
    const opId = parseInt(req.params.id, 10);
    if (!opId || isNaN(opId)) return res.status(400).json({ message: 'ID inválido.' });
    const result = db.prepare(`DELETE FROM operators WHERE id = ?`).run(opId);
    if (result.changes === 0) return res.status(404).json({ message: 'Operario no encontrado.' });
    res.json({ message: 'Operario eliminado.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al eliminar operario.' });
  }
});

// cambiar contrasena
app.put('/auth/user/:id/password', (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!userId || isNaN(userId)) {
      return res.status(400).json({ message: 'ID de usuario inválido.' });
    }

    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Contraseña actual y nueva son obligatorias.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }

    const currentHash = crypto.createHash('sha256').update(String(currentPassword)).digest('hex');

    const row = db.prepare(`SELECT id FROM users WHERE id = ? AND password_hash = ?`).get(userId, currentHash);
    if (!row) return res.status(401).json({ message: 'La contraseña actual no es correcta.' });

    const newHash = crypto.createHash('sha256').update(String(newPassword)).digest('hex');
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(newHash, userId);
    res.json({ message: 'Contraseña actualizada correctamente.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error al actualizar contraseña.' });
  }
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'La imagen es demasiado grande. Usa una imagen mas pequena.' });
  }

  if (err) {
    console.error(err);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  }

  return next();
});

// iniciar servidor
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor funcionando en puerto ${PORT}`);
});