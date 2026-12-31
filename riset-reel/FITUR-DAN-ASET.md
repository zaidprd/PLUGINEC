# Riset produksi untuk KontenKit

## Dari tujuh Reel ke fitur

F mengacu pada nomor frame dari pemutar riset lokal (`index.html`, tidak diunggah bersama dokumen ini). Prioritas di sini adalah usulan dari riset. Urutan rilis tetap mengacu pada PRD.

| Referensi dan bukti | Fitur KontenKit yang diusulkan | Hasil yang harus bisa diperiksa |
|---|---|---|
| edutech_aman F136–145, kartu berpisah dan judul muncul di celah | **Card Split** untuk ZAID PRD. Atur jarak, durasi, easing, dan jeda judul. | Dua kartu bergerak dari posisi awalnya. Judul tetap di pusat. Geser waktu masuk tanpa membangun ulang. |
| buksedits F150–168, kartu melebar dan grafik muncul | **Resize Card** untuk ZAID PRD. Animasi ukuran dan radius shape, lalu buka area detail. | Ubah dari kartu ringkas ke lebar. Teks dan ikon tetap sejajar dan tidak ikut gepeng. |
| grafiiiiiiiii F219–246, ikon bertahan saat panel bergeser | **Carry Icon** untuk ZAID PRD. Gunakan kembali ikon sebagai penghubung dua keadaan panel. | Dalam preview, ikon muncul satu kali dan posisi sambungan tidak melompat. Undur atau geser durasi lalu periksa ulang. |
| Quranreview F1622–1640, isi papan berganti dengan bingkai tetap | **Diagram Reveal** untuk edukasi. Pisahkan panah, label dan highlight. | Label bisa diganti. Panah dan highlight bisa diulang pada objek berikutnya. |
| kontenpedia.id F1162–1171, ruang bergeser sementara tokoh tetap dekat pusat | **Scene Slide**. Tentukan anchor subjek saat dua scene diganti. | Misalnya tanaman tetap di posisi yang sama saat kebun berpindah dari kering ke basah. |
| Nuzul Dzikri DW3WQeRj-ao F95–96, potongan langsung dengan teks stabil | **Caption Hold**. Simpan caption di atas beberapa scene dan beri bidang kontras. | Teks tetap di area aman saat ilustrasi diganti, dengan isi dan ukuran yang bisa diedit. |
| Nuzul Dzikri DBgF-jUvBN9 F873–891, sapuan mengganti latar | **Ink Wipe** sebagai preset mask orisinal. Tajuk dapat dipertahankan di depan. | Sapuan menutup latar selama transisi tanpa menutup tajuk yang dipilih. |

**Uji fitur pertama yang diusulkan.** Buat Resize Card pada salinan demo UI setelah pemeriksaan P0. Tekniknya sudah punya dasar di `interfaceDemo`, yang mengubah ukuran dan radius shape. Gunakan satu contoh di mana kartu statistik melebar menjadi tampilan detail. Ubah teks, ganti ikon, geser durasi, lalu pastikan semuanya masih bisa direvisi di EffectCraft. Untuk pilot hujan, uji Diagram Reveal sebagai teknik kedua. Card Split, Carry Icon, dan transisi khusus masuk antrean setelah dua pekerjaan itu bisa diulang dengan baik.

## Library mirip Canva

Di v1.6, tab **Library** sudah menyisipkan **Chat, Button, Answer, Clock, Stats, dan Moon** melalui dropdown dan `Insert at Playhead`. PRD §3 P1 mencatat galeri komponen dengan preview, kategori, pencarian, kontrol warna/ukuran, dan favorit.

Alur yang dicontoh dari Canva adalah **lihat thumbnail → pilih aset → masukkan ke timeline → edit**. Dalam plugin, bedakan tiga jenis entri agar cara editnya bisa dipahami.

| Jenis | Isi dan cara pakai |
|---|---|
| **Component** | Shape dan teks native EffectCraft. Contoh kartu, badge, caption, grid, label, dan panah. Sisipkan sebagai satu kelompok di playhead. |
| **Artwork** | Ilustrasi produksi dari VectorCraft. Simpan sumber yang bisa diedit dan sediakan PNG transparan untuk impor yang mudah. Untuk animasi, beri PNG terpisah per objek dengan ukuran kanvas dan titik acuan yang sama. |
| **Motion Preset** | Aksi atas layer terpilih. Contoh Resize Card dan Diagram Reveal. Setiap item memberi preview dan kontrol durasi serta arah. |

Mulai galeri dari enam komponen yang sudah ada. Uji thumbnail, pemilihan, sisip di playhead, edit teks, perpindahan grup, dan undo dalam ScriptUI. Kelompok produksi **ZAID PRD UI** dan **Edukasi** dapat ditambahkan setelah alur itu berfungsi. Styling konten mengikuti masing-masing channel.

## Paket produksi

**ZAID PRD · UI bergaya Apple.** Siapkan kartu ringkas dan komposisi detailnya, kapsul tombol, indikator progres, latar lembut, dan teks live di EffectCraft. Satu showcase memakai satu fokus dan satu warna aksen. Rekam manual versus panel untuk tutorial YouTube, lalu ambil versi pendek untuk Reels, TikTok, dan Shorts.

**Edukasi Islam anak · pilot hujan.** Siapkan langit, awan, tetes, tanah, tanaman, serta panah/label. Perlakuan visual mengikuti tiga fungsi yang terlihat di referensi. Quranreview untuk diagram dan penekanan kata. Reel kota Nuzul Dzikri untuk ilustrasi lingkungan dan caption stabil. Reel tipografi Nuzul Dzikri untuk satu aksen stiker atau sapuan pada pergantian bagian. Alurnya mengikuti PRD, awan → hujan → tanaman → pertanyaan → jeda → jawaban → ajakan membaca bersama orang tua.

**Audio untuk audiens Sunnah/Salafi.** ZAID PRD bisa menguji klik mekanis pada interaksi panel dan gesekan singkat saat kartu bergerak. Pilot hujan bisa memakai ambience halaman, tetes air, dan narasi. Cue ini usulan produksi. Audio Reel asli belum diperiksa.

## Aset awal yang sudah tersedia

| Channel | Master VectorCraft | Komponen siap diimpor sebagai PNG |
|---|---|---|
| ZAID PRD | [Dua keadaan kartu UI](aset/zaid-ui.vectorcraft) · [preview](aset/zaid-ui.png) | [Ringkas](aset/panel-ringkas.png), [Detail](aset/panel-detail.png). Tambahkan teks live di EffectCraft. |
| Edukasi | [Adegan hujan](aset/edukasi-hujan.vectorcraft) · [preview](aset/edukasi-hujan.png) | [Latar](aset/langit-dan-kebun.png), [awan](aset/awan.png), [tetes](aset/tetes.png), [tanaman](aset/tanaman.png), [panah](aset/panah-diagram.png). Susun di kanvas 720 × 1280 dengan posisi pusat yang sama. |

Setiap komponen juga punya sumber SVG di folder aset. PNG diekspor memakai VectorCraft MCP. Transparansi komponen sudah diperiksa, dan satu kartu serta satu tanaman berhasil diimpor sebagai layer lewat EffectCraft CLI. Kartu PNG berguna sebagai acuan tata letak. Untuk Resize Card, gunakan shape native dan teks live agar ukuran, radius dan isi dapat dianimasikan masing-masing.
