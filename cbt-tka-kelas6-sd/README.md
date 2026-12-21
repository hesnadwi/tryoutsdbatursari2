# APLIKASI CBT TKA KELAS 6 SD (Matematika & Bahasa Indonesia)

Aplikasi Computer Based Test (CBT) berbasis **HTML5, CSS3, dan JavaScript** yang responsif (HP Android, tablet, laptop, komputer) dengan **Dashboard Guru**, **Sistem Token**, **Penilaian Otomatis**, **Analisis Butir Soal**, **Ekspor Excel/PDF**, serta dukungan **Database Online (Firebase / Supabase)** dengan mode *offline-first* (`localStorage` fallback).

## Fitur Utama
1. **Halaman Utama & Identitas Sekolah**
   - Logo sekolah dapat diunggah oleh guru.
   - Nama sekolah dan tahun pelajaran dapat diedit.
   - Akses cepat Masuk Siswa dan Dashboard Guru.
2. **Sistem Login Siswa & Token**
   - Input Nama Lengkap, Nomor Absen, Kelas, Mata Pelajaran, Paket Soal, dan Token Ujian.
   - Token unik per paket, dapat diaktifkan/dinonaktifkan/diganti guru.
   - Identitas siswa tersimpan dalam sesi.
3. **6 Paket Soal (Total 180 Soal)**
   - Matematika: Paket 1, 2, 3 (masing-masing 30 soal).
   - Bahasa Indonesia: Paket 1, 2, 3 (masing-masing 30 soal).
   - Tipe soal: **Pilihan Ganda (PG)**, **Pilihan Ganda Kompleks**, dan **Benar/Salah**.
   - Dilengkapi stimulus visual SVG untuk soal geometri, diagram, dan pengukuran.
4. **Halaman Ujian CBT**
   - Timer hitung mundur 75 menit (otomatis selesai saat waktu habis).
   - Navigasi nomor soal (Abu-abu: belum dijawab, Hijau: sudah dijawab, Kuning: ragu-ragu).
   - Tombol **SEBELUMNYA** (biru), **RAGU-RAGU** (kuning), **SELANJUTNYA** (hijau).
   - Auto-save jawaban & konfirmasi akhir ujian.
5. **Dashboard Guru**
   - Login default: Username `guru` | Password `admin123` (segera ubah di `app.js` atau gunakan Firebase Auth).
   - Statistik & grafik interaktif (Chart.js).
   - Manajemen Paket & Soal (Tambah/Edit/Hapus/Import JSON/Aktif-Nonaktif).
   - Manajemen Token per paket.
   - Data Hasil Ujian (Cari, Filter, Urutkan, Detail Jawaban, Hapus).
   - Analisis Hasil TKA (Individu, Klasikal, Butir Soal).
   - Pembahasan Soal (toggle akses untuk siswa).
   - Ekspor Excel (`.xlsx`), PDF (`.pdf`), dan Cetak Laporan.

## Cara Menjalankan (Lokal)
1. Ekstrak file `cbt-tka-kelas6-sd.zip`.
2. Buka file `index.html` menggunakan browser modern (Chrome/Edge/Firefox).
3. Aplikasi langsung dapat digunakan dengan penyimpanan lokal (`localStorage`).

## Cara Menghubungkan ke Database Online (Firebase Firestore)
Agar hasil ujian dari HP siswa langsung masuk ke Dashboard Guru lintas perangkat:
1. Buat project baru di [Firebase Console](https://console.firebase.google.com/).
2. Aktifkan **Firestore Database** dan **Authentication** (Email/Password untuk guru).
3. Salin konfigurasi Firebase Anda ke file `firebase-config.js` dan ubah `USE_FIREBASE = true`.
4. Publikasikan folder ini ke **Netlify**, **Vercel**, atau **GitHub Pages** secara gratis agar dapat diakses siswa melalui HP Android menggunakan satu link URL.

## Daftar Token Default
- Matematika Paket 1: `MTK101`
- Matematika Paket 2: `MTK202`
- Matematika Paket 3: `MTK303`
- Bahasa Indonesia Paket 1: `BIN101`
- Bahasa Indonesia Paket 2: `BIN202`
- Bahasa Indonesia Paket 3: `BIN303`
