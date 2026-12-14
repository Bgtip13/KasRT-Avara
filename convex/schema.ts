import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// admin = pemilik aplikasi, petugas = petugas kas, pengawas = pengurus RT (lihat saja), warga = pengguna umum (hanya lihat akunnya sendiri)
const role = v.union(v.literal("admin"), v.literal("petugas"), v.literal("pengawas"), v.literal("warga"));
const periode = v.union(v.literal("bulanan"), v.literal("sekali"), v.literal("bebas"));

export default defineSchema({
  users: defineTable({
    phone: v.string(),
    nama: v.string(),
    role,
    aktif: v.boolean(),
    pinHash: v.string(),
    pinSalt: v.string(),
    wajibGanti: v.boolean(), // true = masih PIN awal dari admin, wajib diganti saat masuk
    gagal: v.optional(v.number()),
    terkunciSampai: v.optional(v.number()),
    wargaId: v.optional(v.id("warga")), // hanya untuk role "warga": data warga yang terhubung dengan akun ini
  }).index("by_phone", ["phone"]).index("by_warga", ["wargaId"]),

  sessions: defineTable({ userId: v.id("users"), token: v.string(), expiresAt: v.number() })
    .index("by_token", ["token"])
    .index("by_user", ["userId"]),

  devices: defineTable({ userId: v.id("users"), keyHash: v.string() }).index("by_user", ["userId"]),

  warga: defineTable({
    nama: v.string(),
    noRumah: v.string(),
    noWa: v.string(),
    statusHunian: v.union(v.literal("tetap"), v.literal("kontrak")),
    blok: v.optional(v.string()),
    catatan: v.optional(v.string()),
    aktif: v.boolean(),
  }).index("by_rumah", ["noRumah"]),

  // Jenis kas dinamis: iuran wajib, jimpitan, bolo pecah, dst. Tambah dari aplikasi, tanpa ubah kode.
  jenisKas: defineTable({
    nama: v.string(),
    periode, // bulanan | sekali | bebas (sukarela, tanpa tagihan)
    nominal: v.number(),
    nominalKontrak: v.optional(v.number()),
    petugasIds: v.array(v.id("users")),
    aktif: v.boolean(),
    urutan: v.number(),
    saldoAwal: v.number(),
    // QRIS khusus kas ini (gambar di Convex storage). Kosong = kas ini tidak menerima bayar mandiri QRIS.
    qrisId: v.optional(v.id("_storage")),
    qrisNama: v.optional(v.string()),
    qrisCatatan: v.optional(v.string()),
  }),

  tagihan: defineTable({
    wargaId: v.id("warga"),
    kasId: v.id("jenisKas"),
    periode: v.string(), // "2026-11" atau "sekali"
    nominal: v.number(),
    terbayar: v.number(),
  })
    .index("by_warga_kas_periode", ["wargaId", "kasId", "periode"])
    .index("by_periode", ["periode"])
    .index("by_kas", ["kasId"]),

  pembayaran: defineTable({
    wargaId: v.id("warga"),
    kasId: v.id("jenisKas"),
    jumlah: v.number(),
    tanggal: v.string(),
    petugasId: v.id("users"),
    metode: v.optional(v.string()),
    catatan: v.optional(v.string()),
    alokasi: v.array(v.object({ tagihanId: v.id("tagihan"), jumlah: v.number() })),
    noKuitansi: v.string(),
    batal: v.boolean(),
    alasanBatal: v.optional(v.string()),
  })
    .index("by_kas", ["kasId"])
    .index("by_tanggal", ["tanggal"])
    .index("by_warga", ["wargaId"]),

  pengeluaran: defineTable({
    kasId: v.id("jenisKas"),
    jumlah: v.number(),
    tanggal: v.string(),
    keterangan: v.string(),
    fotoId: v.optional(v.id("_storage")),
    petugasId: v.id("users"),
    batal: v.boolean(),
    alasanBatal: v.optional(v.string()),
  })
    .index("by_kas", ["kasId"])
    .index("by_tanggal", ["tanggal"]),

  event: defineTable({
    judul: v.string(),
    tanggal: v.string(),
    jam: v.optional(v.string()),
    tempat: v.string(),
    deskripsi: v.optional(v.string()),
    diproses: v.boolean(), // tagihan H+1 sudah diproses
  }).index("by_tanggal", ["tanggal"]),

  // Antrean pesan WA (undangan & tagihan) per warga per acara
  antrean: defineTable({
    jenis: v.union(v.literal("undangan"), v.literal("tagihan")),
    eventId: v.id("event"),
    wargaId: v.id("warga"),
    status: v.union(v.literal("menunggu"), v.literal("terkirim")),
    terkirimPada: v.optional(v.number()),
    rincian: v.optional(v.string()),
    total: v.optional(v.number()),
  }).index("by_event", ["eventId", "jenis"]),

  // Pembayaran mandiri warga lewat QRIS: warga mengirim bukti, petugas memeriksa lalu menyetujui (otomatis jadi pembayaran) atau menolak
  pengajuan: defineTable({
    wargaId: v.id("warga"),
    kasId: v.id("jenisKas"),
    jumlah: v.number(),
    tanggal: v.string(),
    catatan: v.optional(v.string()),
    buktiId: v.optional(v.id("_storage")),
    status: v.union(v.literal("menunggu"), v.literal("disetujui"), v.literal("ditolak")),
    alasanTolak: v.optional(v.string()),
    diprosesOleh: v.optional(v.id("users")),
    pembayaranId: v.optional(v.id("pembayaran")),
    noKuitansi: v.optional(v.string()),
  }).index("by_status", ["status"]).index("by_warga", ["wargaId"]),

  // Layanan warga: pengumuman, kontak penting, polling
  pengumuman: defineTable({ judul: v.string(), isi: v.string(), kategori: v.string(), sematkan: v.boolean(), pembuat: v.string() }),
  kontak: defineTable({ nama: v.string(), telepon: v.string(), keterangan: v.optional(v.string()), urutan: v.number() }),
  polling: defineTable({ pertanyaan: v.string(), opsi: v.array(v.string()), tutup: v.boolean(), pembuat: v.string() }),
  suara: defineTable({ pollingId: v.id("polling"), userId: v.id("users"), pilihan: v.number() })
    .index("by_polling", ["pollingId"])
    .index("by_polling_user", ["pollingId", "userId"]),

  // Layanan warga: laporan masalah, permintaan bantuan, pengajuan surat (satu tabel, dibedakan "tipe")
  layanan: defineTable({
    tipe: v.union(v.literal("lapor"), v.literal("bantuan"), v.literal("surat")),
    judul: v.string(),
    kategori: v.optional(v.string()), // kategori laporan / tingkat urgensi bantuan
    lokasi: v.optional(v.string()),
    deskripsi: v.string(),
    status: v.string(),
    userId: v.id("users"),
    pemohon: v.string(),
    noRumah: v.optional(v.string()),
    catatan: v.array(v.object({ oleh: v.string(), teks: v.string(), waktu: v.number() })),
  }).index("by_user", ["userId"]).index("by_status", ["status"]),

  pengaturan: defineTable({ kunci: v.string(), nilai: v.string() }).index("by_kunci", ["kunci"]),

  log: defineTable({ userId: v.id("users"), nama: v.string(), aksi: v.string(), detail: v.string() }),
});
