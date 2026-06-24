const express = require('express');
const path = require('path');
const { initializeDatabase, queryAll, queryOne, execute, getDatabase } = require('./db');

const app = express();
const PORT = 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let dbReady = false;

// Debug middleware
app.use((req, res, next) => {
  console.log(`📝 ${req.method} ${req.url}`);
  next();
});

// Halaman utama
app.get('/', async (req, res) => {
  if (!dbReady) {
    return res.status(500).send('Database belum siap');
  }

  try {
    // Ambil semua pembelian
    const purchases = queryAll(`
      SELECT 
        p.id,
        p.total_price,
        p.status,
        p.purchase_date,
        COUNT(pi.id) as item_count
      FROM purchases p
      LEFT JOIN purchase_items pi ON p.id = pi.purchase_id
      GROUP BY p.id
      ORDER BY p.purchase_date DESC
    `);

    // Ambil produk dengan stok
    const products = queryAll(`
      SELECT 
        pr.id, 
        pr.name, 
        pr.price, 
        COALESCE(s.quantity, 0) as quantity
      FROM products pr
      LEFT JOIN stock s ON pr.id = s.product_id
      ORDER BY pr.name
    `);

    console.log(`✅ Products loaded: ${products.length}, Purchases: ${purchases.length}`);
    
    res.render('index', { purchases, products });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).send('Error loading data');
  }
});

// Tambah pembelian (multiple produk)
app.post('/purchase', (req, res) => {
  console.log('📦 Menerima pembelian:', req.body);
  
  const { cart } = req.body;

  if (!cart || !Array.isArray(cart) || cart.length === 0) {
    return res.status(400).send('Keranjang kosong');
  }

  // Validasi semua item
  let totalPrice = 0;
  const purchaseItems = [];

  for (const item of cart) {
    const productId = parseInt(item.product_id);
    const qty = parseInt(item.quantity);

    console.log(`🔍 Validasi: product_id=${productId}, qty=${qty}`);

    if (!productId || !qty || qty < 1) {
      return res.status(400).send('Data keranjang tidak valid');
    }

    const product = queryOne('SELECT * FROM products WHERE id = ?', [productId]);
    if (!product) {
      return res.status(400).send(`Produk ID ${productId} tidak ditemukan`);
    }

    const stock = queryOne('SELECT quantity FROM stock WHERE product_id = ?', [productId]);
    console.log(`📊 Stok ${product.name}: ${stock ? stock.quantity : 0}`);
    
    if (!stock || stock.quantity < qty) {
      return res.status(400).send(`Stok ${product.name} tidak mencukupi (tersedia: ${stock ? stock.quantity : 0})`);
    }

    const subtotal = product.price * qty;
    totalPrice += subtotal;

    purchaseItems.push({
      product_id: productId,
      quantity: qty,
      price: product.price,
      subtotal: subtotal,
      name: product.name
    });
  }

  // Proses transaksi
  try {
    console.log('💾 Mulai transaksi...');
    const db = getDatabase();
    
    // Gunakan transaction SQLite
    db.run('BEGIN TRANSACTION');
    
    // 1. Insert ke purchases
    db.run('INSERT INTO purchases (total_price, status) VALUES (?, ?)', [totalPrice, 'active']);
    
    // 2. Ambil ID terakhir menggunakan SQLite function
    const lastIdResult = db.exec('SELECT last_insert_rowid()');
    const lastId = lastIdResult[0].values[0][0];
    console.log(`🆔 Purchase ID: ${lastId}`);

    // 3. Insert purchase items & update stok
    for (const item of purchaseItems) {
      console.log(`📝 Insert item: ${item.name} x${item.quantity}`);
      
      db.run(
        'INSERT INTO purchase_items (purchase_id, product_id, quantity, price, subtotal) VALUES (?, ?, ?, ?, ?)',
        [lastId, item.product_id, item.quantity, item.price, item.subtotal]
      );
      
      db.run(
        'UPDATE stock SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ?',
        [item.quantity, item.product_id]
      );
    }
    
    // Commit transaksi
    db.run('COMMIT');
    
    // Simpan database ke file
    const data = db.export();
    const buffer = Buffer.from(data);
    require('fs').writeFileSync(require('path').join(__dirname, 'toko.db'), buffer);
    
    console.log('✅ Pembelian berhasil!');
    res.redirect('/');
  } catch (err) {
    // Rollback jika error
    try {
      const db = getDatabase();
      db.run('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback error:', rollbackErr);
    }
    
    console.error('❌ Error:', err);
    res.status(500).send('Gagal menyimpan pembelian: ' + err.message);
  }
});

// API: Detail pembelian
app.get('/purchase-detail/:id', (req, res) => {
  const purchaseId = parseInt(req.params.id);
  console.log(`🔍 Mencari detail pembelian #${purchaseId}`);

  try {
    const purchase = queryOne(`
      SELECT id, total_price, status, purchase_date 
      FROM purchases 
      WHERE id = ?
    `, [purchaseId]);

    if (!purchase) {
      console.log('❌ Pembelian tidak ditemukan');
      return res.status(404).json({ error: 'Pembelian tidak ditemukan' });
    }

    console.log('✅ Purchase found:', purchase);

    const items = queryAll(`
      SELECT 
        pi.id,
        pi.quantity,
        pi.price,
        pi.subtotal,
        pr.name
      FROM purchase_items pi
      JOIN products pr ON pi.product_id = pr.id
      WHERE pi.purchase_id = ?
    `, [purchaseId]);

    console.log(`✅ Items found: ${items.length}`);

    const result = {
      id: purchase.id,
      total_price: purchase.total_price,
      status: purchase.status,
      purchase_date: purchase.purchase_date,
      items: items
    };

    console.log('📤 Sending response');
    res.json(result);
  } catch (err) {
    console.error('❌ Error detail:', err);
    res.status(500).json({ error: 'Gagal mengambil detail: ' + err.message });
  }
});

// Batalkan pembelian
app.post('/cancel/:id', (req, res) => {
  const purchaseId = parseInt(req.params.id);
  console.log(`❌ Membatalkan pembelian #${purchaseId}`);

  try {
    const db = getDatabase();
    
    const purchase = queryOne('SELECT * FROM purchases WHERE id = ?', [purchaseId]);
    
    if (!purchase) {
      console.log('❌ Pembelian tidak ditemukan');
      return res.status(404).send('Pembelian tidak ditemukan');
    }
    
    if (purchase.status === 'cancelled') {
      console.log('⚠️ Pembelian sudah dibatalkan');
      return res.status(400).send('Pembelian sudah dibatalkan');
    }

    // Ambil items untuk restore stok
    const items = queryAll('SELECT * FROM purchase_items WHERE purchase_id = ?', [purchaseId]);
    console.log(`📦 Items to restore: ${items.length}`);

    db.run('BEGIN TRANSACTION');
    
    // Update status pembelian
    db.run('UPDATE purchases SET status = ? WHERE id = ?', ['cancelled', purchaseId]);
    console.log('✅ Status updated to cancelled');
    
    // Kembalikan stok untuk setiap item
    for (const item of items) {
      console.log(`🔄 Restore stok: product_id=${item.product_id}, qty=${item.quantity}`);
      
      db.run(
        'UPDATE stock SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ?',
        [item.quantity, item.product_id]
      );
      
      // Verifikasi stok setelah update
      const stockResult = db.exec(`SELECT quantity FROM stock WHERE product_id = ${item.product_id}`);
      console.log(`✅ Stok produk ${item.product_id} sekarang: ${stockResult[0]?.values[0][0] || 'ERROR'}`);
    }

    db.run('COMMIT');
    
    // Simpan database ke file
    const data = db.export();
    const buffer = Buffer.from(data);
    require('fs').writeFileSync(require('path').join(__dirname, 'toko.db'), buffer);

    console.log('✅ Pembelian berhasil dibatalkan, stok dikembalikan');
    res.redirect('/');
  } catch (err) {
    // Rollback
    try {
      const db = getDatabase();
      db.run('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback error:', rollbackErr);
    }
    
    console.error('❌ Error cancel:', err);
    res.status(500).send('Gagal membatalkan pembelian: ' + err.message);
  }
});

// Debug endpoint untuk cek stok
app.get('/debug/stock', (req, res) => {
  const stocks = queryAll(`
    SELECT pr.id, pr.name, s.quantity 
    FROM stock s 
    JOIN products pr ON s.product_id = pr.id 
    ORDER BY pr.name
  `);
  res.json(stocks);
});

// Debug endpoint untuk cek pembelian
app.get('/debug/purchases', (req, res) => {
  const purchases = queryAll('SELECT * FROM purchases ORDER BY id DESC');
  const items = queryAll('SELECT * FROM purchase_items ORDER BY id DESC');
  res.json({ purchases, items });
});

// Start server
initializeDatabase().then(() => {
  dbReady = true;
  app.listen(PORT, () => {
    console.log(`✅ Admin panel berjalan di http://localhost:${PORT}`);
    console.log(`🔍 Debug stock: http://localhost:${PORT}/debug/stock`);
    console.log(`🔍 Debug purchases: http://localhost:${PORT}/debug/purchases`);
  });
}).catch(err => {
  console.error('❌ Gagal inisialisasi database:', err);
  process.exit(1);
});