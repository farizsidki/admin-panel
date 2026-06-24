# Admin Panel Pembelian Toko

Sistem admin panel untuk input data pembelian dan pembatalan pembelian oleh admin toko. Mendukung pembelian **multi produk sekaligus** (sistem keranjang) dengan tampilan stok real-time.

Dibangun menggunakan **Node.js**, **Express.js**, **EJS**, dan **SQLite** (via `sql.js` - tanpa kompilasi native).

---

## Fitur Utama

### Pembelian
- ✅ **Multi Produk** - Bisa membeli banyak produk sekaligus dalam satu transaksi
- ✅ **Keranjang Interaktif** - Tambah, ubah jumlah, hapus item sebelum checkout
- ✅ **Stok Real-time** - Stok terlihat langsung dengan indikator warna:
  - 🟢 **Hijau** - Stok > 10
  - 🟡 **Kuning** - Stok 1-10
  - 🔴 **Merah** - Stok habis
- ✅ **Validasi Stok** - Tidak bisa membeli melebihi stok tersedia
- ✅ **Hitung Otomatis** - Total harga dihitung otomatis

### Pembatalan
- ✅ **Cancel Pembelian** - Admin dapat membatalkan pembelian
- ✅ **Stok Kembali** - Stok otomatis bertambah saat pembelian dibatalkan
- ✅ **Status Jelas** - Indikator Aktif / Dibatalkan

### Monitoring
- ✅ **Riwayat Pembelian** - Tabel lengkap dengan semua transaksi
- ✅ **Detail Pembelian** - Modal popup menampilkan rincian per produk
- ✅ **Debug Endpoint** - Cek stok dan pembelian via API

---

## Cara Menjalankan

### 1. Clone Repository
git clone https://github.com/usernameanda/admin-pembelian-toko.git
cd admin-pembelian-toko

### 2. Install Dependensi
npm install

### 3. Jalankan Server
npm start

### 4. Buka di Browser
http://localhost:3000

## Struktur Proyek
admin-pembelian-toko/

├── views/

│   └── index.ejs          # Template halaman utama (keranjang, tabel, modal)

├── public/

│   └── style.css          # Styling responsif

├── db.js                  # Konfigurasi database & seed data

├── server.js              # Server Express & routes

├── package.json           # Dependensi & script

├── .gitignore             # File yang diabaikan Git

├── README.md              # Dokumentasi

└── toko.db                # Database SQLite (otomatis dibuat)


## Struktur Database
### Tabel: products
Kolom	    Tipe	    Keterangan

id	        INTEGER	    Primary Key

name	    TEXT	    Nama produk

price	    REAL	    Harga satuan

created_at	DATETIME	Waktu dibuat


### Tabel: stock
Kolom	    Tipe	    Keterangan

id	        INTEGER	    Primary Key

product_id	INTEGER	    Foreign Key produk

quantity	INTEGER	    Jumlah stok

updated_at	DATETIME	Waktu update stok


### Tabel: purchases
Kolom	        Tipe	    Keterangan

id	            INTEGER	    Primary Key

total_price	    REAL	    Total harga seluruh item

status	        TEXT	    'active' atau 'cancelled'

purchase_date	DATETIME	Waktu pembelian


### Tabel: purchase_items
Kolom	    Tipe	Keterangan

id	        INTEGER	Primary Key

purchase_id	INTEGER	Foreign Key purchases

product_id	INTEGER	Foreign Key produk

quantity	INTEGER	Jumlah per produk

price	    REAL	Harga satuan saat dibeli

subtotal	REAL	Subtotal (price × quantity)


## 10 Produk Default
No	Nama Produk	        Harga	    Stok Awal

1	Beras 5kg	        Rp 65.000	100

2	Gula Pasir 1kg	    Rp 14.500	100

3	Minyak Goreng 2L	Rp 32.000	100

4	Telur Ayam 1kg	    Rp 28.000	100

5	Tepung Terigu 1kg	Rp 12.000	100

6	Susu UHT 1L	        Rp 18.000	100

7	Kopi Bubuk 250g	    Rp 25.000	100

8	Teh Celup 25pcs	    Rp 8.000	100

9	Sabun Mandi Batang	Rp 5.000	100

10	Sampo 200ml	        Rp 21.000	100


## Panduan Penggunaan
### Menambah Pembelian
1. Lihat daftar produk dengan stok tersedia
2. Masukkan jumlah yang ingin dibeli di kolom "Jumlah Beli"
3. Klik tombol "➕ Tambah" untuk memasukkan ke keranjang
4. Ulangi untuk produk lain yang ingin dibeli
5. Di bagian Keranjang Belanja, Anda bisa:
    - Mengubah jumlah item
    - Menghapus item (🗑️)
    - Mengosongkan seluruh keranjang
6. Klik "✅ Proses Pembelian" untuk checkout
7. Stok akan otomatis berkurang

### Melihat Detail Pembelian
1. Di tabel Riwayat Pembelian, klik tombol "📋 Lihat Detail"
2. Modal popup akan menampilkan rincian setiap produk dalam transaksi
3. Klik "×" atau area luar modal untuk menutup

### Membatalkan Pembelian
1. Di tabel Riwayat Pembelian, cari pembelian dengan status "✅ Aktif"
2. Klik tombol "❌ Cancel"
3. Konfirmasi pembatalan
4. Status berubah menjadi "❌ Dibatalkan" dan stok kembali

## Debug Endpoint
Untuk monitoring dan debugging:
1. Cek Stok: http://localhost:3000/debug/stock
    - Menampilkan semua produk dan stok saat ini
2. Cek Pembelian: http://localhost:3000/debug/purchases
    - Menampilkan semua data purchases dan purchase_items

## Teknologi
Teknologi	Versi	Keterangan

Node.js	    v18+	Runtime JavaScript

Express.js	4.18+	Web framework

EJS	        3.1+	Template engine

sql.js	    1.10+	SQLite via WebAssembly

CSS Vanilla	-	    Styling responsif


## ⚠️ Catatan Penting
1. Database (toko.db) otomatis dibuat saat pertama kali aplikasi dijalankan
2. Produk & Stok otomatis di-seed jika database kosong
3. Tidak perlu install MySQL/PostgreSQL - SQLite berjalan langsung
4. Port default: 3000 (bisa diubah di server.js)
5. Untuk mereset database, hapus file toko.db dan restart server

## Troubleshooting
### Error: Cannot find module 'sql.js'
npm install sql.js

### Port 3000 sudah digunakan
Ubah PORT di server.js baris ke-6:
const PORT = 3001; // atau port lain

### Ingin menambah produk
Edit array products di db.js lalu hapus toko.db dan restart.

### Ingin reset data
del toko.db
npm start

# Lisensi
Proyek ini dibuat untuk keperluan tes/portofolio. Bebas digunakan dan dimodifikasi.

# Kontak
Untuk pertanyaan atau masalah:
Buka Issues

Email: farizsidki28@gmail.com
