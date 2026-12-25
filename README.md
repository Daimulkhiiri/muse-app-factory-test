# Bloom Period Tracker

Starter project aplikasi Android pencatat siklus menstruasi. Desain pink, offline-first, tanpa akun/PIN, dan berbagi ringkasan secara manual melalui Android Share Sheet (pilih WhatsApp).

## Fitur starter
- Catat tanggal mulai haid dan tanggal selesai (opsional).
- Riwayat catatan lokal menggunakan SQLite.
- Rata-rata siklus dihitung dari jarak tanggal mulai haid.
- Prediksi haid berikutnya berdasarkan hingga 6 siklus terakhir.
- Estimasi ovulasi dan jendela subur kalender.
- Bagikan ringkasan melalui menu Share Android. Pengguna memilih WhatsApp dan menekan kirim sendiri.
- Tidak ada backend, login, analitik, atau sinkronisasi cloud.

## Penting tentang prediksi
Prediksi kalender hanya estimasi. Kode menggunakan rata-rata hingga enam jarak antar tanggal mulai haid. Estimasi ovulasi dihitung sekitar 14 hari sebelum prediksi haid berikutnya, dan jendela subur sekitar lima hari sebelum sampai satu hari sesudah estimasi ovulasi. Ini bukan pemeriksaan medis dan tidak boleh digunakan sebagai metode kontrasepsi. Siklus yang tidak teratur, perubahan hormon, kondisi kesehatan, stres, menyusui, dan faktor lain dapat mengubah waktu ovulasi.

## Persyaratan
- Node.js LTS
- npm
- Koneksi internet saat instalasi dependensi/build pertama
- Android device untuk memasang APK

## Jalankan untuk pengembangan
```bash
npm install
npx expo install --fix
npx expo-doctor
npx expo start
```
Untuk menjalankan di Android, gunakan Expo Go jika kompatibel dengan versi SDK yang terpasang. Untuk uji native SQLite dan build APK, gunakan development build atau workflow GitHub Actions.

## Build APK gratis melalui GitHub Actions
1. Buat repository GitHub. Untuk memakai runner standar tanpa biaya, pilih repository public. Source code repository publik terlihat oleh siapa pun.
2. Push seluruh isi proyek ini ke branch `main`.
3. Buka tab Actions pada repository dan aktifkan workflow bila diminta.
4. Jalankan workflow `Build Bloom Period Tracker APK`.
5. Setelah workflow sukses, buka run tersebut, unduh artifact `bloom-period-tracker-apk`.
6. Ekstrak ZIP artifact dan pasang `app-debug.apk` di Android.

APK ini standalone tanpa Metro: plugin lokal `plugins/withEmbeddedBundle.js` mengosongkan `debuggableVariants` saat `expo prebuild`, sehingga JS bundle (`assets/index.android.bundle`) tertanam di APK debug. Tanpa plugin itu, `assembleDebug` tidak menanam bundle dan APK menampilkan error merah "Unable to load script" di HP karena mencari Metro. Alternatif setara adalah `./gradlew assembleRelease`. APK uji ini ditandatangani debug keystore, cocok untuk uji pribadi, bukan distribusi Play Store. Jika memasang di atas versi lama gagal karena tanda tangan berbeda, uninstall versi lama dulu.

Repository private memakai kuota GitHub Actions sesuai paket akun. Jangan berasumsi semua build private gratis tanpa batas.

## Catatan privasi
Data siklus disimpan pada database SQLite lokal di perangkat. Tidak ada enkripsi aplikasi khusus, PIN, cloud backup, atau sinkronisasi. Siapa pun yang memiliki akses tidak terkunci ke perangkat dan data aplikasi mungkin dapat mengakses data tersebut. Jangan kirim ringkasan melalui WhatsApp kecuali pengguna memang ingin membagikannya.

## Rencana peningkatan sebelum rilis
- Tambahkan edit catatan (saat ini pengguna dapat menambah/menghapus).
- Tambahkan kalender bulanan visual.
- Validasi durasi haid dan rentang siklus dengan penjelasan, bukan diagnosis.
- Uji lintas perangkat dan versi Android.
- Review aksesibilitas dan ukuran teks.
- Tambahkan opsi ekspor/hapus seluruh data.
- Pertimbangkan enkripsi lokal jika kelak pengguna menginginkannya.

## Package Android
`com.muse.bloomperiodtracker`

Nama aplikasi: `Bloom Period Tracker`
