# BankID.API - API Daftar Bank & E-Wallet Indonesia Terlengkap & Gratis

API publik gratis berisi kode bank transfer, nama resmi, nama singkat, sandi BIC (SWIFT), kode kantor, daftar e-wallet Indonesia, dan logo PNG 128×128 untuk **124 bank dan 18 e-wallet di Indonesia** (mengacu pada Tabel Sandi Bank per 31 Maret 2026 serta penyesuaian nama/aksi korporasi OJK hingga Juli 2026).

API ini didesain agar **100% statis**, dihost secara gratis melalui Vercel CDN, sehingga memiliki latensi ultra-cepat (~0ms), mendukung CORS secara bawaan (CORS-enabled), dan tanpa batasan rate limit (unlimited rate limits).

---

## ⚡ Fitur Utama

- **CORS-Enabled**: Menggunakan header `Access-Control-Allow-Origin: *` sehingga dapat di-fetch langsung dari frontend (seperti Flutter, React, Vue, Android, iOS).
- **Performa CDN**: Hosted statically on Vercel CDN untuk respon instan tanpa database cold start.
- **Dua Endpoint List**: Mendukung `/api/banks.json` dan `/api/bank.json`.
- **Lookup Individual**: Mendukung lookup per kode bank (`/api/banks/code/{code}.json`) dan per sandi BIC (`/api/banks/bic/{bic}.json`).
- **Logo Bank Terstandar**: Setiap bank dilengkapi aset logo PNG transparan berukuran seragam `128×128 px` yang sudah dioptimasi (`/logos/{sandi_bic}.png`).

---

## 🚀 Daftar Endpoint API

### 1. Dapatkan Semua Daftar Bank
Mengembalikan list lengkap 124 bank beserta seluruh strukturnya.
- **URL**: `https://list-bank-indonesia.vercel.app/api/banks.json` (atau `https://list-bank-indonesia.vercel.app/api/bank.json`)
- **Method**: `GET`
- **Response**: `Array of Bank Objects`

### 2. Dapatkan Bank Berdasarkan Kode Bank (3-Digit)
- **URL**: `https://list-bank-indonesia.vercel.app/api/banks/code/{code}.json`
- **Method**: `GET`
- **Contoh**: [https://list-bank-indonesia.vercel.app/api/banks/code/014.json](https://list-bank-indonesia.vercel.app/api/banks/code/014.json) (BCA)
- **Unit usaha syariah (UUS)**: UUS memakai kode yang sama dengan bank induknya. Endpoint ini mengembalikan bank induk, misalnya `022` untuk CIMB Niaga. Untuk UUS, gunakan lookup BIC, misalnya [SYNAIDJ1](https://list-bank-indonesia.vercel.app/api/banks/bic/SYNAIDJ1.json).

### 3. Dapatkan Bank Berdasarkan Sandi BIC (SWIFT)
- **URL**: `https://list-bank-indonesia.vercel.app/api/banks/bic/{bic}.json`
- **Method**: `GET`
- **Contoh**: [https://list-bank-indonesia.vercel.app/api/banks/bic/CENAIDJA.json](https://list-bank-indonesia.vercel.app/api/banks/bic/CENAIDJA.json) (BCA)

### 4. Dapatkan Semua Daftar E-Wallet
Mengembalikan list lengkap 18 dompet digital (DANA, ShopeePay, GoPay, OVO, LinkAja, AstraPay, DOKU, i.saku, dan lainnya).
- **URL**: `https://list-bank-indonesia.vercel.app/api/ewallets.json` (atau `https://list-bank-indonesia.vercel.app/api/ewallet.json`)
- **Method**: `GET`
- **Contoh Lookup**: [https://list-bank-indonesia.vercel.app/api/ewallets/dana.json](https://list-bank-indonesia.vercel.app/api/ewallets/dana.json) (DANA)

### 5. Dapatkan Logo Bank & E-Wallet (PNG 128×128)
- **Logo Bank**: `https://list-bank-indonesia.vercel.app/logos/{sandi_bic}.png` (cth: `CENAIDJA.png`)
- **Logo E-Wallet**: `https://list-bank-indonesia.vercel.app/logos/ewallets/{code}.png` (cth: `dana.png`, `shopeepay.png`)
- **Method**: `GET`

```html
<!-- Langsung pakai Sandi BIC -->
<img src="https://list-bank-indonesia.vercel.app/logos/CENAIDJA.png" alt="Logo BCA" width="48" height="48" />
```

Atau gunakan properti `logo` langsung dari response JSON:
```javascript
fetch('https://list-bank-indonesia.vercel.app/api/banks/code/014.json')
  .then(res => res.json())
  .then(bank => {
    // bank.logo -> "https://list-bank-indonesia.vercel.app/logos/CENAIDJA.png"
    console.log(bank.logo);
  });
```

---

## 📝 Skema Data JSON

Setiap objek bank memiliki struktur sebagai berikut (nama bank sudah bersih tanpa awalan PT):

```json
{
  "no": 83,
  "sandi_bic": "CENAIDJA",
  "name": "BANK CENTRAL ASIA Tbk.",
  "name_singkat": "BCA",
  "code": "014",
  "kode_kantor": "0397",
  "logo": "https://list-bank-indonesia.vercel.app/logos/CENAIDJA.png"
}
```

### Penjelasan Field:
- `no`: Nomor urut data (Integer).
- `sandi_bic`: Sandi BIC (Bank Identifier Code) atau SWIFT Code bank.
- `name`: Nama resmi hukum/legal dari bank (tanpa awalan PT).
- `name_singkat`: Nama populer/singkat dari bank.
- `code`: 3-digit kode transfer bank (misal `014` untuk BCA, `008` untuk Mandiri).
- `kode_kantor`: 4-digit kode kantor pusat bank.
- `logo`: URL gambar logo bank terkompresi (`128×128 px` PNG transparan).

---

## 💻 Contoh Integrasi Kode

### JavaScript
```javascript
fetch('https://list-bank-indonesia.vercel.app/api/banks.json')
  .then(response => response.json())
  .then(data => console.log(data))
  .catch(error => console.error('Error:', error));
```

### Dart / Flutter
```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

Future<List<dynamic>> fetchBanks() async {
  final url = Uri.parse('https://list-bank-indonesia.vercel.app/api/banks.json');
  final response = await http.get(url);

  if (response.statusCode == 200) {
    return jsonDecode(response.body);
  } else {
    throw Exception('Gagal mengambil data bank');
  }
}
```

### Python
```python
import requests

response = requests.get("https://list-bank-indonesia.vercel.app/api/banks.json")
if response.status_code == 200:
    banks = response.json()
    print(banks)
```

---

## ⚖️ Lisensi & Atribusi

- Kode sumber, skrip generator, dan halaman web pada proyek ini menggunakan lisensi [**MIT**](LICENSE). Lisensi ini tidak mencakup logo dan merek dagang bank maupun e-wallet.
- Data sandi bank bersumber dari **Tabel Sandi Bank (Bank Indonesia / direktori kliring)** serta pembaruan persetujuan nama oleh **OJK**.
- Seluruh merek dagang dan logo bank merupakan hak milik masing-masing pemegang merek bank terkait. Sebagian aset logo vektor berasal dari koleksi [`hafidznoor/idn-finlogos`](https://github.com/hafidznoor/idn-finlogos) ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)), Wikimedia Commons, serta situs resmi masing-masing bank. Penggunaan logo untuk kebutuhan komersial tunduk pada izin pemegang merek masing-masing bank.
