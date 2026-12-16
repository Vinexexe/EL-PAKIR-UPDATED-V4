# EL-PARKIR

Ekstrak ZIP. Jalankan Mulai.bat di Windows dengan Python 3.12 atau gunakan perintah berikut dari folder proyek.

    python -m pip install -r requirements.txt
    python -m streamlit run parking_slot.py

Untuk memperbarui GitHub, unggah isi folder EL-PARKIR ke root repositori. Pertahankan struktur editor dan .streamlit. Gunakan parking_slot.py sebagai main file. Hapus file lama parking_anomaly.py jika masih ada dan nonaktifkan deployment lamanya bila pernah dibuat.

## Pemakaian

Pilih Upload foto untuk analisis otomatis atau Kamera live untuk mengaktifkan pratinjau kamera. Buka halaman lewat HTTPS atau localhost dan izinkan kamera. Kamera depan diprioritaskan. Gambar diproses di server Streamlit saat mulai, lalu setiap 5 menit. Biarkan tab terbuka dan perangkat tetap aktif. Browser dapat menunda pemindaian di latar belakang. Pindai sekarang memperbarui hasil dan memulai kembali hitung mundur. Lihat hasil menampilkan tangkapan terakhir dengan kotak deteksi. Matikan kamera untuk berhenti.

Kapasitas adalah estimasi jumlah prediksi occupied dan vacant dari modelAI.pt. Sisa slot adalah jumlah vacant. Status tersedia jika kurang dari 80% terisi, hampir penuh jika 80% hingga di bawah 100%, dan penuh jika semua slot yang terlihat terisi. Tanpa deteksi, status belum ada data. Slot tersembunyi atau prediksi yang keliru dapat mengubah estimasi.

## V4.1

Pilih beberapa foto sekaligus. Foto dipindai berurutan. Klik nama file untuk melihat hitungan dan mengunduh hasil setiap foto. Jumlah di dashboard berlaku untuk foto yang dipilih.

YOLO memakai imgsz=1280, max_det=300, conf=0.35, iou=0.50 dan agnostic_nms=True. Streamlit mengirim foto JPEG dengan sisi terpanjang maksimal 1600 piksel. Hasil bisa berbeda dari Colab atau ONNX di browser akibat praproses dan pembulatan.
Geser Confidence dan IoU, lalu klik Terapkan untuk memproses ulang semua foto atau mengambil gambar kamera baru. Confidence lebih tinggi menyaring lebih banyak deteksi. IoU lebih rendah menekan lebih banyak prediksi yang bertumpuk.
Untuk hasil seperti boxes=False, nonaktifkan Kotak deteksi dan Tampilkan confidence, lalu aktifkan Masker segmentasi.
Setelah pemindaian, klik empat sudut secara berurutan mengelilingi area. Ulangi untuk setiap ROI tambahan. Klik Selesai untuk membuang titik yang belum lengkap. Setiap deteksi dengan titik tengah di salah satu ROI dihitung satu kali. Tanpa ROI, semua deteksi dihitung.
Urungkan menghapus titik terakhir atau ROI terakhir. Simpan ROI menghasilkan JSON. Muat ROI hanya pada gambar dengan rasio dan sudut kamera yang sesuai. Tiap foto memiliki ROI tersendiri. Pada kamera, pilih Lihat hasil atau Tambah ROI. Area berlaku untuk setiap pemindaian hingga kamera dimatikan atau mode diganti.
Untuk memperbarui V4 di GitHub, timpa editor/ui.js, editor/index.html dan README.md.
Jika memperbarui V3 di GitHub cukup timpa parking_utils.py, test_app.py, README.md dan isi folder editor. Model dan dependensi tetap sama.
