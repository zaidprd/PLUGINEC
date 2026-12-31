# Arah gerak KontenKit dan cerita anak

Tujuan proyek PLUGINEC adalah membangun plugin KontenKit untuk EffectCraft dan memproduksi konten untuk dua channel Zaid. Gunakan riset ini untuk memilih animasi yang layak dijadikan fitur panel dan aset yang perlu disiapkan untuk produksi.

| Hasil proyek | Penerapan riset |
|---|---|
| Plugin KontenKit | Bangun alat untuk pekerjaan berulang, seperti mengubah ukuran kartu sambil menjaga tata letak isi, atau menampilkan label secara bertahap. Hasil harus bisa direvisi di EffectCraft. |
| Channel ZAID PRD | Produksi showcase bergaya Apple, tutorial teknik, dan demo yang memperlihatkan tindakan di panel serta hasilnya. |
| Channel edukasi Islam anak | Produksi video penjelasan dengan aset orisinal seperti ilustrasi lingkungan, benda konkret, dan diagram. Pakai alat KontenKit yang membantu pekerjaan berulang. |

**Arah dari Zaid.** Untuk ZAID PRD, gunakan gaya Apple seperti pada referensi widget dan UI. Untuk edukasi Islam anak, bedah @quranreview dan dua Reel Muhammad Nuzul Dzikri sampai ke tingkat aset. Ketujuh Reel tetap tercatat dalam perbandingan. Pilihan aset dan perlakuan visual untuk tiap adegan masih bisa diuji.

Pemutar `index.html` dan salinan tujuh Reel hanya ada di folder lokal pemilik, bukan di GitHub. Catatan di bawah memuat cuplikan temuan dan nomor frame untuk diperiksa ulang bila tersedia akses yang sah. Urutan mengikuti tautan yang dikirim. Angka F mulai dari nol. Semua waktu di bawah untuk rancangan baru pada 30 fps.

## Perbandingan tujuh referensi

| Reel | Latar dan tipografi | Gerak atau transisi yang bisa diuji |
|---|---|---|
| [quranreview](https://www.instagram.com/reel/DfUU0fXTJ-I/) | Grid biru dan teks putih dengan sorotan kuning | Grid bertahan saat angka memudar dan kapal kembali, F1622–1640 |
| [kontenpedia.id](https://www.instagram.com/reel/DgPmR7RuWhc/) | Kamar gelap berubah menjadi lanskap pagi, kata penting berwarna koral | Tokoh tetap dekat tengah saat dua latar bergeser, F1162–1171 |
| [edutech_aman](https://www.instagram.com/reel/DYCWOHCzS4v/) | Latar biru pucat, kartu putih, judul sans tebal | Dua kartu memberi ruang untuk kalimat, F136–145 |
| [buksedits](https://www.instagram.com/reel/DcwC2_BMcNV/) | Latar terang dengan warna kabur, angka rapat di kartu hitam | Siluet kartu melebar sambil grafik muncul di kanan, F150–168 |
| [grafiiiiiiiii](https://www.instagram.com/reel/DLjnoidKiQm/) | Lanskap gelap, panel transparan, label sans tipis | Ikon bertahan saat panel bergeser dan lanskap baru muncul, F219–246 |
| [Muhammad Nuzul Dzikri · ilustrasi kota](https://www.instagram.com/reel/DW3WQeRj-ao/) | Tekstur ilustrasi warna pasir, teks kecil dalam bidang gelap | Potongan langsung dari balkon ke tampak luar, posisi teks stabil, F95–96 |
| [Muhammad Nuzul Dzikri · tipografi stiker](https://www.instagram.com/reel/DBgF-jUvBN9/) | Tekstur kertas, huruf bulat dan tulisan kuas | Sapuan tinta mengganti latar sambil menjaga teks di tengah, F873–891 |

Untuk membandingkan gaya secara adil, uji fragmen 5–8 detik dengan naskah, durasi, dan ukuran layar yang sama. Nilai mana yang paling cepat dipahami, mana yang paling sesuai dengan selera visualmu, dan mana yang bisa diulang dalam alur produksi EffectCraft. Suara referensi masih perlu diverifikasi.

## Gaya Apple untuk ZAID PRD

Pakai satu kartu utama dengan sudut membulat, ruang kosong yang cukup, sans yang bersih, dan satu warna aksen untuk hasil. Ambil perubahan ukuran kartu dari buksedits, hierarki pesan dari edutech_aman, dan kesinambungan ikon saat berpindah ruang dari grafiiiiiiiii. Untuk demo pertama, latar terang memudahkan panel dan kursor terbaca. Gunakan identitas, ikon, dan data contoh ZAID PRD sendiri.

## Aset untuk edukasi Islam anak

| Acuan | Aset yang terlihat di Reel | Aset orisinal yang bisa dibuat untuk pilot hujan |
|---|---|---|
| Quranreview | Grid, bingkai ukur, tabel keterangan, kapal dari garis tipis, jalur arah, jam dan angka aksen | Grid tipis, ikon awan dan tetes, panah jatuh, garis permukaan tanah, label pendek. Pisahkan garis dan isi agar bisa dianimasikan. |
| Nuzul Dzikri · ilustrasi kota | Langit dan tanah bertekstur, buku, peta, bangunan, orang, pepohonan, bidang gelap untuk subtitle | Langit, awan, kebun, tanaman dan genangan sebagai layer terpisah. Pakai tekstur kertas lembut untuk menyatukan adegan. |
| Nuzul Dzikri · tipografi stiker | Buku, bangku, ikon benda, huruf bertepi putih, bentuk sapuan tinta | Stiker tetes atau daun, satu kata aksen, dan bentuk sapuan untuk membuka adegan baru. |

Untuk **“Siapa yang menurunkan hujan?”**, buat satu adegan kebun yang bertekstur. Tampilkan awan, hujan, dan tanaman secara berurutan. Saat hubungan hujan dan tanaman perlu diperjelas, tahan latar dan munculkan garis serta label sederhana. Ini memberi anak benda konkret untuk diamati sambil menjaga arah baca. Suara tetes air, daun dan suasana kebun adalah usulan produksi.

## Contoh uji untuk ZAID PRD · 12 detik

**Janji yang diuji** — penonton bisa menyebut tindakan di panel dan perubahan yang dihasilkan. Rekam panel asli dan pastikan fungsi yang diperlihatkan tersedia.

| Frame | Layar dan gerak | Usulan suara alami |
|---|---|---|
| 0–44 | Tampilkan dua kartu bertumpuk. Teks “Judulnya ketutup?” tetap diam. | Hening |
| 45–104 | Perlihatkan panel dan kursor menuju kontrol yang dipakai. Dekatkan kamera hanya saat nama kontrol perlu dibaca. | Satu klik saat ditekan |
| 105–119 | Kartu depan naik 235 px, belakang turun 235 px pada kanvas 1080 × 1920. Kurangi kecepatan menjelang akhir. Judul mulai terlihat di F111. | Gesekan kertas 0,25 detik |
| 120–209 | Tahan hasil. Luruskan judul, batasi kemiringan kartu sekitar 5°. | Hening |
| 210–269 | Ulangi sebelum dan sesudah dari sudut kamera yang sama. | Tanpa klik kedua |
| 270–359 | Dekatkan kartu selama 9 frame. Pudarkan selama 3 frame. Munculkan kapsul “Coba KontenKit” dan rapikan teks dalam 7 frame. Tahan hingga akhir. | Ketukan meja lembut saat berhenti |

Mulai dengan **Inter SemiBold**, latar #E2F0FA, tulisan #152435 dan satu warna penanda aksi. Jika tidak tersedia, pakai Segoe UI Semibold dan cek ulang panjang baris. Ambil perubahan proporsi dari [buksedits](https://www.instagram.com/reel/DcwC2_BMcNV/) dan kesinambungan objek dari [grafiiiiiiiii](https://www.instagram.com/reel/DLjnoidKiQm/) hanya bila dibutuhkan untuk menjelaskan fungsi.

## Contoh uji untuk anak · 15 detik

**Uji gerak dengan contoh angin.** “Kalau angin tak terlihat, kok kita tahu ada angin?” Contoh ini menguji aset dan transisi. Pilot dalam PRD tetap bertema hujan.

| Detik | Isi layar | Usulan suara alami |
|---|---|---|
| 0–3 | Papan biru, satu daun diam, pertanyaan di atas. Sorot kata “angin” dengan kuning. | Narasi dekat, suasana halaman tenang |
| 3–6 | Tangkai menekuk, daun menyusul. Gambar satu garis mengikuti arah gerak. | Gesek daun mengikuti tekukan |
| 6–10 | Pertahankan garis dan bingkai. Ganti daun dengan perahu kertas. Layar mengembang sebelum perahu bergerak. | Hembusan pelan, lalu riak air |
| 10–13 | Tampilkan dua benda berdampingan dan kalimat “Kita lihat apa yang bergerak.” | Turunkan ambience agar kalimat jelas |
| 13–15 | “Di dekatmu, apa yang bergerak?” Tahan gambar agar anak sempat menjawab. | Beri jeda |

Gunakan judul Montserrat ExtraBold, kalimat Medium, satu aksen tulisan tangan untuk label. Coba judul 90 px dan kalimat 56 px pada lebar 1080 px. Grid dibuat tipis. Angka ukuran dan nama font adalah titik awal uji. Untuk perpindahan lokasi, ikuti [kontenpedia.id](https://www.instagram.com/reel/DgPmR7RuWhc/) dengan mempertahankan posisi subjek. Untuk cerita panjang, pilih potongan langsung dengan posisi teks stabil seperti [ilustrasi kota](https://www.instagram.com/reel/DW3WQeRj-ao/). Simpan [sapuan tinta](https://www.instagram.com/reel/DBgF-jUvBN9/) untuk satu perubahan bab.

## Batas bukti

Data berasal dari hasil Apify yang sudah ada. Total 10.090 frame pada salinan visual lebar 360 px. Kecepatan 30 fps untuk nomor 1–5, 24 fps untuk 6 dan 25 fps untuk 7. Durasi dapat berbeda sedikit dari metadata Reel. CSV berisi selisih rata-rata absolut tiga kanal warna pada gambar 90 × 160 terhadap frame sebelumnya. Frame pertama diberi nilai nol. Pengamatan visual menggunakan sampel sepanjang durasi, dilanjutkan pemeriksaan rapat di dua atau lebih bagian per video. Nilai perubahan tidak mengidentifikasi jenis transisi secara otomatis.

Audio asli belum didengar. Enam entri berlabel Original audio, nomor 3 tanpa informasi tersebut. Semua cue di sini usulan tanpa musik sesuai PRD. Uji dengan rekaman sendiri dan dengarkan bersama narasi sebelum dipakai. Simpan berkas MP4 dan JPG di folder ini untuk kajian lokal.
