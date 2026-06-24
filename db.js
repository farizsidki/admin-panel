const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'toko.db');

let db;

async function initializeDatabase() {
  const SQL = await initSqlJs();
  
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  
  // Buat tabel
  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL UNIQUE,
      quantity INTEGER NOT NULL DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      total_price REAL NOT NULL DEFAULT 0,
      status TEXT DEFAULT 'active' CHECK(status IN ('active','cancelled')),
      purchase_date DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // HAPUS tabel purchase_items jika ada (untuk reset)
  db.run(`DROP TABLE IF EXISTS purchase_items`);
  
  // Buat ulang tabel purchase_items
  db.run(`
    CREATE TABLE purchase_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      subtotal REAL NOT NULL,
      FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  saveDatabase();

  // Seed produk jika kosong
  const result = db.exec('SELECT COUNT(*) AS cnt FROM products');
  const count = result[0]?.values[0][0] || 0;
  
  if (count === 0) {
    const products = [
      ['Beras 5kg', 65000],
      ['Gula Pasir 1kg', 14500],
      ['Minyak Goreng 2L', 32000],
      ['Telur Ayam 1kg', 28000],
      ['Tepung Terigu 1kg', 12000],
      ['Susu UHT 1L', 18000],
      ['Kopi Bubuk 250g', 25000],
      ['Teh Celup 25pcs', 8000],
      ['Sabun Mandi Batang', 5000],
      ['Sampo 200ml', 21000]
    ];

    console.log('🔄 Melakukan seed 10 produk...');
    
    for (const [name, price] of products) {
      db.run('INSERT INTO products (name, price) VALUES (?, ?)', [name, price]);
      const lastId = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
      db.run('INSERT INTO stock (product_id, quantity) VALUES (?, ?)', [lastId, 100]);
    }
    
    saveDatabase();
    console.log('✅ 10 produk berhasil di-seed dengan stok 100.');
  }

  return db;
}

function saveDatabase() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

function queryAll(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    if (params.length > 0) {
      stmt.bind(params);
    }
    
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  } catch (err) {
    console.error('Query Error:', err);
    return [];
  }
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function execute(sql, params = []) {
  try {
    db.run(sql, params);
    saveDatabase();
    return true;
  } catch (err) {
    console.error('Execute Error:', err);
    return false;
  }
}

module.exports = {
  initializeDatabase,
  queryAll,
  queryOne,
  execute,
  getDatabase: () => db
};