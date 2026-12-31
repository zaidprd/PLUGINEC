# KontenKit — PRD dan panduan melanjutkan proyek ZAID PRD

> **Pembaruan handoff setelah v1.6:** AI lain telah memindahkan panel ke `KontenKit/KontenKit.jsx` dan menambah fitur v1.7 (Slider Air, Water, Intro, galeri 16 vektor) serta laporan lokal `riset-reel/ARAH.md` dan `riset-reel/FITUR-DAN-ASET.md`. Baca `KontenKit/README.md` dan jalankan tes di folder baru. Riwayat v1.6 di bawah tetap berguna, tetapi path dan versi pada bagian awalnya sudah tidak mutakhir.
>
> **Koreksi bukti riset:** survei Apify pertama hanya mengambil metadata tujuh Reel dan thumbnail; agent pertama **belum melihat motion atau mendengar audio** ketika menyimpulkan gaya. AI lain kemudian membuat laporan frame-by-frame dari salinan video lokal; catatan gerak di `riset-reel/ARAH.md` adalah hasil kajian tersebut, **bukan verifikasi audio**. Suara referensi belum didengar; seluruh usulan SFX/ambience di laporan adalah rancangan, bukan transkripsi. Jangan unggah MP4, still frame atau audio referensi, jangan meniru secara identik. Tujuh URL dan cue frame tercatat di `riset-reel/ARAH.md`.
>
> **Audio proyek intro lokal:** `Intro-ZAID/ZAID-Glass-Control.ecproj` mempunyai precomp `SUARA` berisi WAV aktif. `ZAID PRD - Motion with Purpose.mp4` yang selesai sebelumnya berisi AAC stereo 48 kHz tetapi pelan (rata-rata −32,8 dB; puncak −8,2 dB menurut `ffmpeg volumedetect`). `ZAID-Glass-Control-preview.mp4` tidak memiliki stream audio. Pada screenshot Render Queue, baris kedua masih **Queued**; file output `_1.mp4` belum terlihat. Sebelum menyimpulkan render gagal audio, cek *nama file tepatnya*, apakah statusnya `Done`, stream lewat `ffprobe`, lalu monitor volume keluaran. Jangan render ulang 900 frame untuk diagnosis ini.

**Pemilik:** Ahmad Zaid / ZAID PRD · **Baseline kode:** `c044c52` (v1.6) · **Status:** prototipe untuk diuji, bukan rilis Pro.

**Bahasa:** diskusi dan edukasi dalam bahasa Indonesia; antarmuka plugin dalam bahasa Inggris.

**Tujuan:** membantu kreator membuat animasi antarmuka, iklan produk, dan video penjelasan di EffectCraft dengan lebih sedikit pekerjaan manual, hasil tetap bisa diedit, **tanpa musik**.

## 0. Mulai di sini jika percakapan lama tidak tersedia

**Tugas pertama yang direkomendasikan: audit dan perbaiki satu demo utama, Sleep UI, sebelum menambah fitur lain.** Buktikan bahwa animasi dan sound design bekerja di desktop, lalu adaptasi ke video vertikal untuk memperkenalkan ZAID PRD. Urutan di bawah adalah rekomendasi kerja; bukan izin untuk mengunggah konten atau mengubah akun.

1. Pastikan checkout berisi v1.6, bukan v1.4. Jalankan `git status -sb`, `git remote -v`, `git log -3 --oneline`. Saat serah terima, branch kerja `kontenkit-v1.6-prd` di `https://github.com/zaidprd/PLUGINEC.git`; default remote sebelumnya `kontenkit-v1.4`. Jangan mengasumsikan `main` terbaru. Pada PC pemilik, checkout kerja `E:\latihan\PLUGINEC` berbeda dari salinan terisolasi Delta di C:. Jangan menimpa pekerjaan lokal.
2. Baca [README](README.md), jalankan tes di bagian *Headless smoke test*, lalu buka `KontenKit.jsx` melalui **File → Scripts → Run Script File…**. Pastikan status panel menyebut **1.6**. Panel terpasang bisa masih versi lama. Gunakan **Type → Demo audio → Silent → Build Sleep UI / 1:1** untuk baseline visual. Proyek lokal opsional `Sleep-UI-SFX.ecproj` bisa diperiksa terpisah. Jangan timpa proyek asli.
3. Putar dengan Space. Nilai transisi pada frame 41–50, 76–90, 105–122, 147–170, 186–218, 260–296. Periksa tipografi, teks bertabrakan, gerak kursor, keselarasan perubahan bentuk dan latar. Catat frame, masalah, perubahan, dan hasil uji. Jangan merender video panjang tanpa permintaan pemilik. Jangan menyebut visual disetujui hanya karena tes kode lulus.
4. Dengarkan cue satu per satu. **Jangan gunakan `Glass`, `Pop`, atau cue bernada lain untuk publikasi sampai ditinjau pemilik.** Buat opsi `Natural Only` dan versi sunyi yang tidak membutuhkan WAV. Uji ulang di desktop. Lanjut ke spesifikasi §3.
5. Setelah mutu disetujui, buat intro 9:16 orisinal (§4). Untuk pekerjaan selanjutnya, perbarui baseline, keputusan, bukti uji dan tugas berikutnya di dokumen ini. Gunakan commit terpisah untuk perubahan yang bisa ditinjau mandiri.

**Prompt singkat untuk model berikutnya:**

> Baca PRD.md dan README.md. Verifikasi branch, versi, dan perubahan lokal. Lanjut dari §0 dan §3: fokus kualitas Sleep UI, tipografi dan audio natural tanpa musik. Jangan buat ulang dari nol, jangan unggah referensi, jangan ekspor video atau publish otomatis. Laporkan apa yang benar-benar diuji dan apa yang masih perlu penilaian Ahmad.

## 1. Keputusan produk

- **EffectCraft (EC) adalah target.** After Effects (AE) bahan pembanding pekerjaan, bukan target porting. FilmCraft nanti untuk kebutuhan editor seperti zoom tutorial. VectorCraft opsional untuk aset vektor; integrasi tidak wajib.
- **Satu plugin, satu kelompok pekerjaan.** KontenKit menggabungkan alat bawaan EC untuk mempercepat pekerjaan motion graphics komersial. Tidak perlu menemukan efek baru: otomatisasi beberapa langkah, buat mudah direvisi, dan pertahankan layer, animator serta keyframe biasa. Prioritas pada pemula yang ingin mempelajari cara kerjanya.
- **Demo harus dibuat dari panel.** Bukan sekadar MP4, atau script terpisah yang melakukan sebagian besar pekerjaan. Setiap demo punya tombol, komposisi baru, salinan yang bisa diedit, dan petunjuk pengulangan.
- **Tanpa musik di seluruh produksi.** Termasuk intro, demo, promosi, tutorial dan pendidikan. Narasi, keheningan, suara tindakan nyata (foley), ambience alami dan SFX nonmusikal boleh. Bukan sekadar mengecilkan volume musik. Pemilik menilai kecocokan suara; jangan mengklaim sertifikasi agama.
- **Mutu visual:** satu fokus utama, tipografi sans-serif rapi, kontras jelas, ruang kosong, easing terarah, transisi yang menyambung. Gunakan referensi sebagai studi, bukan klaim afiliasi, penyalinan identitas, atau lisensi distribusi. Untuk materi publik gunakan desain, grafis, nama, teks, dan audio yang berhak dipakai.
- **Bukan prioritas versi ini:** membuat tracker/mesin rigging dari nol, integrasi sosial langsung di panel, plugin semua genre, atau menambah banyak preset sebelum demo dasar meyakinkan. Fitur lama dipertahankan agar proyek tidak rusak.

### Siapa yang dilayani dan bagaimana mengukur manfaat

| Pengguna | Pekerjaan | Uji manfaat |
|---|---|---|
| Kreator dan motion designer | UI aplikasi, teks, transisi, SFX | Bandingkan waktu menyusun dan merevisi adegan yang sama secara manual vs panel. |
| Pembuat iklan dan affiliate | Produk → manfaat → harga → CTA | Perbesar produk tanpa menggerakkan CTA. Revisi harga dan timing tanpa membangun ulang. |
| Kreator Muslim tanpa musik | Membuat gerak terasa hidup tanpa latar musik | Bandingkan versi sunyi, foley saja, serta foley + ambience + narasi. Cek kejelasan suara di ponsel. |
| Orang tua dan pendidik | Konten anak dengan sumber jelas | Ini jalur media terpisah (§5), bukan alasan menumpuk fitur pendidikan di panel utama. |

**Dasar riset, bukan bukti penjualan EC:** [KeyFast](https://aescripts.com/keyfast/) untuk aksi cepat, [ChronoKeys](https://aescripts.com/chronokeys/) untuk revisi timing, [TextFlex](https://aescripts.com/textflex/) untuk tipografi, [Animation Composer](https://misterhorse.com/animation-composer-for-after-effects) untuk library. Di EC sudah ada offset, preset, parenting, tracking, dan alat komunitas seperti [Motion Kit](https://github.com/onlykshitij/effectcraft-extensions) dan [RigForge](https://github.com/justanshh/RigForge). Tanyakan kepada calon pengguna: “Di proyek terakhir, apa yang paling sering kamu ulang, berapa kali, dan dengan alat apa?” Jangan samakan popularitas AE dengan kemauan membeli di EC.

## 2. Inventaris aktual

| Versi | Yang sudah ada |
|---|---|
| 1.0–1.1 | Zoom, Titles dengan penyesuaian lebar dan posisi vertikal, Highlights, antarmuka Inggris dan pengenalan beberapa nama layer lama. |
| 1.2–1.3 | Slide + Fade, Pop In, stagger, Focus Zoom pada grup terpilih; Toss + Land, Detail Sweep, Lift Off. Reveal menolak konflik properti. Focus memakai null, bukan pelacakan objek. |
| 1.4 | Lima preset Type dengan In/Out dan jeda; Aurora, simulasi Liquid Glass, Orbit, Iris Wipe, Ripples/Bubbles/Splash native; lima WAV original dan demo NARA. |
| 1.5 | Sleep UI persegi, 334 frame pada 30 fps, teks Segoe UI dan bentuk native. Bukan video tertanam. |
| 1.6 | Library enam komponen (chat, tombol, chip jawaban, jam, statistik, bulan), Auto SFX, demo kuis jam 9:16. Library masih dropdown, bukan galeri thumbnail. |

**Berkas penting:** `KontenKit.jsx` adalah panel dan sumber fungsi `$.global.KontenKit`. Cari `interfaceDemo`, `waterDemo`, `quizDemo`, `insertAsset`, `autoSound`, `typeCue`, `glassCard`, `water`, `productMove`. `make_sfx.py` menghasilkan `KontenKit-SFX/*.wav` (48 kHz mono); instalasi panel tidak menyalin folder ini. `tests/MotionSmoke.jsx` dan `tests/StudioSmoke.jsx` dijalankan bersama panel sesuai README. Uji sebelumnya memakai EffectCraft CLI 0.27.0 Windows. Periksa versi aktual; MCP tidak selalu terhubung. Mode headless berbeda dari jendela aktif.

| Cara membangun | Ekspektasi teknis v1.6 | Penilaian yang belum selesai |
|---|---|---|
| Type → Build Sleep UI / 1:1 | 720×720, 52 layer visual, 8 cue opsional. Chat → bulan → slider → statistik → alarm → pesan → penutup. | Bandingkan dengan referensi lokal. Belum ada persetujuan visual akhir atau audio. |
| Type → Build Water Demo | 1080×1920, 12 detik, 37 layer termasuk 9 cue. | Pemilik menolak tampilannya sebagai standar premium: botol datar, gelembung menutupi teks, font dan latar kurang serasi. Pertahankan sebagai uji teknis. |
| Library → Build Clock Quiz / 9:16 | 1080×1920, 10 detik, 15 layer termasuk 5 cue; jawaban detik ke-6. | Contoh interaksi, bukan arah editorial utama akun anak. |

**Keterbatasan:** Auto SFX memakai nama komponen, indeks keyframe tertentu dan pola transform, bukan pemahaman visual. Jeda minimum 0,32 detik; perubahan nama, timing atau keyframe dapat memutus deteksi. WAV tidak mengikuti revisi otomatis. Glass adalah simulasi mask, blur, pembesaran dan highlight. Water bukan simulasi fluida fisik. Belum ada galeri visual, preset pengguna, ambience, ducking, atau variasi format Sleep yang responsif. Tes headless memeriksa struktur, bukan estetika, kenyamanan panel, hasil suara atau respons audiens.

**Aset lokal tidak disertakan di Git:** dua MP4 referensi (Apple-style UI dan Beliv8 SaaS), `NARA-Move/`, `Demo-Affiliate-NARA.ecproj`, `NARA-Air.ecproj`, `Sleep-UI.ecproj`, `Sleep-UI-SFX.ecproj`, `Tebak-Jam.ecproj`. Tanpa file lokal tetap bisa membangun tiga demo lewat panel. Jangan `git add .` di checkout berisi aset pribadi.

## 3. Backlog dan syarat selesai

### P0 — Kualitas demo utama dan aturan audio

- **Review Sleep UI.** Cek keterbacaan di ponsel dan desktop, ketebalan font, kontinuitas posisi, dan transisi saat panel berubah ukuran. Perbaiki sumber plugin, bukan sekadar satu `.ecproj`. Geser waktu keyframe pada satu adegan untuk menguji revisi.
- **Natural Only.** Usulan default untuk proyek baru: hanya efek nonmusikal yang telah ditinjau atau sunyi jika belum tersedia. Pertahankan opsi Silent tanpa import. Terapkan ke demo, manual dan Auto SFX. Jangan mengubah media di proyek lama diam-diam. Sediakan pengganti natural untuk bunyi sintetis yang ditolak. Uji dengar pemilik wajib.
- **Audio yang mengikuti aksi.** Pilih event penting, bukan bunyi di setiap keyframe. Hindari duplikasi saat diklik ulang. Usulkan penanda stabil untuk event, bukan nama layer saja. Saat retime, jangan menimpa audio manual. Jika pack hilang, beri petunjuk pemulihan dan jangan meninggalkan demo setengah jadi.
- **Intro 9:16** dibuat lewat panel, tanpa meregangkan komposisi persegi. Judul dan CTA terlihat di area aman, copy dapat diubah, tidak perlu plugin pihak ketiga. Validasi pada preview desktop; ekspor hanya saat diminta.

### P1 — Library dan revisi cepat

- Galeri komponen dengan preview visual, kategori, pencarian, kontrol warna/ukuran dan favorit. Mulai dari enam komponen v1.6. Seleksi → insert → ubah teks → geser satu parent → undo, tanpa memutus hubungan layer. Uji batas ScriptUI dulu.
- Simpan animasi sendiri dan reusable scene. Prioritaskan `Update Timing` / `Extend Hold` yang hanya memindahkan keyframe milik plugin dan menjaga durasi masuk/keluar. Tes dengan animasi dan ekspresi pengguna yang sudah ada.
- Preset untuk perubahan bentuk, jalur gerak, interaksi kursor, teks dan transisi. Setiap tambahan harus mempunyai contoh tugas nyata dan perbandingan sebelum/sesudah.
- Ambience dan foley: angin, hujan, aliran air, suasana malam, kertas, pena, langkah. Preview, panjang mengikuti adegan, fade, kontrol level dan ducking narasi. Catat asal dan hak lisensi tiap aset. Pisahkan sebagai Natural Sound Kit bila sudah menjadi alur tersendiri.

### P2 — Eksperimen setelah validasi

Variasi iklan dari template/CSV, label mengikuti hasil tracking EC, warna merek, dan library eksternal. Pertimbangkan RigKit, EduKit/KisahKit, atau CreatorKit untuk FilmCraft secara terpisah. Belum ada keputusan membuat semua produk. Hindari blur privasi sebagai janji keamanan sebelum diuji sepanjang klip.

**Gerbang beta:** tes headless dan klik tombol ScriptUI lulus, uji desktop dan audio selesai, satu pengguna baru bisa memasang dan membuat demo tanpa bantuan, waktu pembuatan dan revisi tercatat, semua aset punya izin. Jangan menyebut “lebih cepat X kali” tanpa pengukuran. Tidak ada target harga final atau jaminan penjualan.

## 4. Jalur kreator dan penjualan plugin

**Pertahankan `@zaidprd` dan YouTube ZAID PRD.** IG Reels, TikTok dan YouTube Shorts menunjukkan hasil dan menarik minat; tutorial lengkap di YouTube. Situs atau GitHub untuk dokumentasi dan unduhan. Bio usulan: “Belajar motion graphics tanpa musik · EffectCraft, AI & creative tools · Tutorial lengkap di YouTube.” Jangan mengubah akun otomatis.

**Intro pertama:** “Bisakah animasi terasa hidup tanpa musik?” Tagline usulan: *Motion with Purpose*. Durasi awal 25–30 detik. Bukan pembuka logo panjang.

| Detik | Rencana visual dan audio |
|---|---|
| 0–3 | Latar terang, “Tanpa musik.” Suasana ruangan tipis. |
| 3–6 | “Bisa tetap hidup?” Klik ringan. |
| 6–14 | Tombol → slider → tetes → riak. Sinkronkan gesekan dan air dengan gerakan. |
| 14–22 | Riak menjadi lingkaran dan halaman buku; perlihatkan cuplikan karya. Foley halaman. |
| 22–30 | Tampilkan panel saat bekerja, ZAID PRD dan CTA “Tutorial lengkap di YouTube ZAID PRD”. |

Narasi draf: “Bismillah. Bisakah sebuah animasi terasa hidup tanpa musik? Saya Zaid. Di sini saya belajar membuat animasi, membangun alat kreatif, dan membagikan prosesnya. Semoga bermanfaat.”

**Satu proyek, banyak format:** showcase, before/after, satu teknik singkat, sound design, manual vs plugin, tutorial lengkap, proses membangun dengan AI, dan file latihan. Ajarkan manual dahulu lalu tunjukkan manfaat panel. Urutan tutorial usulan setelah Transform & Keyframe: easing → parenting → shape → teks → mask → morph → glass → UI → audio → iklan → SaaS explainer → edukasi → scripting → proyek lengkap.

**Eksperimen 30 hari, bukan komitmen:** empat proyek dan tutorial, 16–24 potongan pendek, halaman unduh dan beta kecil. Mulai manual dengan 5–10 postingan, ukur retensi awal, completion, komentar, simpan, klik ke tutorial, unduhan dan keberhasilan instalasi. Uji Lite gratis vs Pro berbayar dan paket aset. Kisaran awal yang dibahas Rp99–199 ribu atau USD 15–29, **belum divalidasi**. Tinjau lisensi kode dan aset sebelum distribusi; repo publik bukan otomatis izin redistribusi.

## 5. Jalur pendidikan Islam anak — akun terpisah

**Fokus pemilik:** fondasi tauhid dan sunnah sesuai pemahaman Salafus Shalih. Anak 5–7 tahun: satu konsep, benda konkret, narasi sederhana. Usia 8–10: sebab-akibat, pertanyaan dan diskusi. Orang tua dan guru adalah pendamping serta pembeli. Nama seperti Tunas Sunnah atau Jejak Tauhid masih ide; cek ketersediaan dan merek dahulu.

Seri prioritas: mengenal Allah, tauhid dalam ibadah, kisah nabi dan sahabat, Al-Qur'an dan adab. Gunakan pemandangan, peta, kapal, buku, cuaca, tipografi dan narasi; jangan menggambarkan nabi atau sahabat. Jangan menambahkan dialog, detail gaib atau kejadian yang tidak bersumber. Pastikan teks Arab, arah tulisan, terjemahan, konteks, kesahihan hadis dan rujukan tafsir diperiksa. Jangan menjadikan AI atau data tren sebagai sumber agama.

**Pilot:** “Siapa yang menurunkan hujan?” Awan → hujan → tanaman → pertanyaan → jeda → jawaban → ajakan membaca bersama orang tua. Rujukan awal QS An-Nahl 10–11 dan Al-Baqarah 21–22. Ide selanjutnya: bahtera Nabi Nuh (Hud 36–48), Nabi Musa (Asy-Syu'ara 60–68), nasihat Luqman (Luqman 13–19). **Semua draf wajib ditelaah ustaz atau penelaah kompeten sebelum publikasi**, sertakan sumber di caption atau slide akhir.

Validasi produk lewat worksheet gratis untuk orang tua → buku aktivitas digital → flashcard atau cetak setelah ada permintaan. Hindari promosi menekan anak. Produksi yang sama bisa jadi tutorial teknik hujan di ZAID PRD dan cerita edukasi di akun keluarga, dengan naskah serta tujuan berbeda.

## 6. Otomatisasi nanti, bukan sekarang

Pemilik sudah punya VPS, n8n dan Cloudflare. **Belum ada integrasi atau izin publikasi.** Setelah mutu konten stabil, gunakan API resmi Meta untuk satu uji Reels yang disetujui. Verifikasi akun profesional, izin dan App Review, OAuth, endpoint HTTPS, akses media dan metrik yang tersedia berdasarkan dokumentasi Meta terbaru. Jangan memakai password Instagram atau bot login.

Alur usulan: riset publik opsional via Apify → ide dan naskah → produksi EC → review visual/audio dan penelaahan agama jika perlu → penyimpanan media (R2 opsional) → draft caption dan jadwal WIB di n8n → preview serta persetujuan pemilik (Telegram opsional) → API resmi → simpan ID, status dan insights. Cegah posting ganda saat retry; batalkan jika ditolak atau persetujuan kedaluwarsa. Jangan posting saat persetujuan belum ada.

Apify hanya untuk riset data publik yang diizinkan. Periksa ketentuan, biaya dan batas penggunaan sebelum menjalankan Actor. Uji awal kecil, bukan pengambilan massal otomatis. Jangan simpan token dalam repo, chat, log atau workflow yang dibagikan. Gunakan credential manager n8n atau OAuth. Referensi: [Meta](https://developers.facebook.com/docs/instagram-platform/), [n8n](https://docs.n8n.io/), [Apify MCP](https://github.com/apify/apify-mcp-server), [EffectCraft](https://github.com/storytold/effectcraft).
