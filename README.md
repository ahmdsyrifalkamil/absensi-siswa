# Aplikasi Absensi Siswa (PWA Android)

## Isi fitur
- Login email/password Firebase Authentication.
- Peran admin dan guru dari koleksi `users`.
- Data siswa tersimpan online di Cloud Firestore.
- Absensi harian dengan status Hadir, Izin, Sakit, Alfa.
- QR unik per siswa; scan QR menandai Hadir.
- Rekap harian/bulanan, export XLSX dan PDF, grafik bulanan.
- Bisa dipasang ke layar utama Android sebagai PWA.

## 1. Siapkan Firebase
1. Buat project di https://console.firebase.google.com
2. Tambahkan aplikasi Web dan salin konfigurasi ke `firebase-config.js`.
3. Authentication > Sign-in method > aktifkan Email/Password.
4. Buat Cloud Firestore database.
5. Firestore > Rules: salin isi `firestore.rules`, lalu Publish.
6. Authentication > Users > Add user: buat akun admin pertama.
7. Salin UID admin, lalu Firestore > Start collection `users`, document ID harus sama dengan UID tersebut. Isi:
   - `name` (string): Administrator
   - `role` (string): admin
   - `email` (string): email admin
8. Login. Admin dapat membuat akun guru di Authentication > Users > Add user. Untuk memberi akses, buka tab Pengguna dan masukkan UID guru beserta nama dan peran `teacher`.
   Catatan: pembuatan akun Authentication dilakukan dari Firebase Console, bukan dari halaman aplikasi. Jangan pernah menaruh Firebase Admin SDK/private key di frontend.

## 2. Jalankan dan pasang di Android
Aplikasi berbasis web/PWA, bukan APK native. Upload seluruh folder ke hosting HTTPS, misalnya Firebase Hosting, Netlify, atau server HTTPS. Untuk Firebase Hosting:
- Pasang Firebase CLI di komputer: `npm install -g firebase-tools`
- `firebase login`
- Di folder project jalankan `firebase init hosting`, pilih folder saat diminta (folder project ini), gunakan `index.html` sebagai entry point, jangan overwrite file yang sudah ada.
- `firebase deploy`
Buka URL HTTPS hasil deploy di Chrome Android > menu ⋮ > Tambahkan ke layar utama / Install app.
Kamera QR memerlukan HTTPS atau localhost dan izin kamera.

## 3. Konfigurasi sekolah
Edit `SCHOOL_NAME` di `firebase-config.js`.
Edit juga nilai Firebase config. Jangan publikasikan konfigurasi dengan placeholder.

## 4. Catatan penting
- Data absensi menggunakan satu dokumen per siswa per tanggal; menyimpan ulang akan memperbarui status, bukan menggandakan.
- `students` memakai ID dokumen berdasarkan NIS; pastikan NIS unik dan tidak mengandung karakter `/`.
- Guru dapat menambah/mengubah data siswa dan absensi; hanya admin yang dapat menghapus siswa/absensi dan mengatur peran.
- Rules ini adalah contoh awal. Untuk produksi, sebaiknya batasi guru berdasarkan kelas, tambahkan audit log, validasi data lebih ketat, dan backup berkala.
- Ekspor Excel/PDF dan grafik memakai library CDN sehingga memerlukan koneksi internet.
- PWA cache hanya menyimpan shell aplikasi; operasi database tetap membutuhkan internet.
- Jika Firestore menolak query, pastikan Rules sudah dipublikasikan dan akun punya dokumen `users` dengan UID tepat.
