export const rp = (n: number) => "Rp " + Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export function normWa(x: string) {
  let d = String(x || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d;
}
export const validWa = (d: string) => /^62\d{8,13}$/.test(d);
const p2 = (x: number) => String(x).padStart(2, "0");
export const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const bulanIni = () => hariIni().slice(0, 7);
export const geserBulan = (b: string, n: number) => { const [y, m] = b.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const namaBulan = (b: string) => `${BULAN[+b.slice(5, 7) - 1]} ${b.slice(0, 4)}`;
export const tglIndo = (s: string) => { const [y, m, d] = s.split("-").map(Number); return `${d} ${BULAN[m - 1]} ${y}`; };
export const isiTemplate = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
export const linkWa = (no: string, pesan: string) => `https://wa.me/${no}?text=${encodeURIComponent(pesan)}`;
export const acakRentang = (a: number, b: number) => Math.round(a + Math.random() * Math.max(0, b - a));
export const esc = (s: any) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

export const TPL_UNDANGAN =
  "Yth. Bapak/Ibu {nama} (Rumah No. {no_rumah}),\n\nKami mengundang Bapak/Ibu pada acara {judul}:\nHari/Tanggal: {tanggal}\nPukul: {jam}\nTempat: {tempat}\n\nMohon kehadirannya. Terima kasih.\n{rt}";
export const TPL_TAGIHAN =
  "Yth. Bapak/Ibu {nama} (Rumah No. {no_rumah}),\n\nPengingat kas {rt}. Hingga saat ini masih ada tagihan:\n{rincian}\n\nTotal: {total}\n\nBila sudah membayar, abaikan pesan ini. Terima kasih.";
export const TPL_KUITANSI =
  "Kuitansi {no_kuitansi}\n{rt}\n\nTelah diterima dari {nama} (Rumah No. {no_rumah})\nKas: {kas}\nJumlah: {jumlah}\nTanggal: {tanggal}\nPetugas: {petugas}\n\nTerima kasih.";

// ---- Impor data warga (Excel / CSV / Google Sheet) ----
const ALIAS: Record<string, string> = {
  nama: "nama", nama_warga: "nama", nama_kk: "nama", nama_kepala_keluarga: "nama",
  no_rumah: "noRumah", nomor_rumah: "noRumah", rumah: "noRumah",
  no_wa: "noWa", wa: "noWa", no_hp: "noWa", hp: "noWa", whatsapp: "noWa",
  status_hunian: "statusHunian", status: "statusHunian", blok: "blok", catatan: "catatan",
};
export type Baris = { nama: string; noRumah: string; noWa: string; statusHunian: "tetap" | "kontrak"; blok?: string; catatan?: string; masalah?: string };
export function parseBaris(rows: any[]): Baris[] {
  const lihat = new Set<string>();
  return rows.map((r) => {
    const o: any = {};
    for (const k of Object.keys(r)) {
      const key = ALIAS[k.trim().toLowerCase().replace(/[\s.]+/g, "_")];
      if (key) o[key] = String(r[k] ?? "").trim();
    }
    const noWa = normWa(o.noWa || "");
    let masalah: string | undefined;
    if (!o.nama) masalah = "Nama kosong";
    else if (!o.noRumah) masalah = "No. rumah kosong";
    else if (!validWa(noWa)) masalah = "No. WA tidak valid";
    else {
      const k = (o.noRumah + "|" + o.nama).toLowerCase();
      if (lihat.has(k)) masalah = "Duplikat di file";
      lihat.add(k);
    }
    return { nama: o.nama || "", noRumah: o.noRumah || "", noWa, statusHunian: /kontrak|sewa/i.test(o.statusHunian || "") ? "kontrak" : "tetap", blok: o.blok || undefined, catatan: o.catatan || undefined, masalah };
  });
}

export const bulanPendek = (b: string) => `${BULAN[+b.slice(5, 7) - 1].slice(0, 3)} ${b.slice(0, 4)}`;
// "Nov 2026" atau "Nov 2026 s.d. Jan 2027 (3 bln)"
export function periodeTeks(list: string[] | undefined) {
  const u = [...new Set((list ?? []).filter((p) => /^\d{4}-\d{2}$/.test(p)))].sort();
  if (u.length === 0) return "";
  if (u.length === 1) return bulanPendek(u[0]);
  return `${bulanPendek(u[0])} s.d. ${bulanPendek(u[u.length - 1])} (${u.length} bln)`;
}

const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
function tb(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return tb(n - 10) + " belas";
  if (n < 100) return tb(Math.floor(n / 10)) + " puluh" + (n % 10 ? " " + tb(n % 10) : "");
  if (n < 200) return "seratus" + (n > 100 ? " " + tb(n - 100) : "");
  if (n < 1000) return tb(Math.floor(n / 100)) + " ratus" + (n % 100 ? " " + tb(n % 100) : "");
  if (n < 2000) return "seribu" + (n > 1000 ? " " + tb(n - 1000) : "");
  if (n < 1e6) return tb(Math.floor(n / 1000)) + " ribu" + (n % 1000 ? " " + tb(n % 1000) : "");
  if (n < 1e9) return tb(Math.floor(n / 1e6)) + " juta" + (n % 1e6 ? " " + tb(n % 1e6) : "");
  if (n < 1e12) return tb(Math.floor(n / 1e9)) + " miliar" + (n % 1e9 ? " " + tb(n % 1e9) : "");
  return String(n);
}
export function terbilang(n: number) {
  const x = Math.floor(Math.abs(n || 0));
  const t = x === 0 ? "nol" : tb(x);
  return t.charAt(0).toUpperCase() + t.slice(1) + " rupiah";
}

// ---- Impor laporan lama (pembayaran & pengeluaran dari catatan manual) ----
const BULAN_NAMA: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5,
  jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agus: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};
const tglSah = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 1990 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};
const tglTeks = (y: number, m: number, d: number) => (tglSah(y, m, d) ? `${y}-${p2(m)}-${p2(d)}` : null);
const tahun4 = (y: number) => (y < 100 ? 2000 + y : y);

// Membaca tanggal dari sel Excel/CSV: nomor seri Excel, "2025-01-15", "15/01/2025" (hari dulu), "15 Januari 2025". Hasil "YYYY-MM-DD" atau null.
export function parseTanggal(v: any): string | null {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : tglTeks(v.getFullYear(), v.getMonth() + 1, v.getDate());
  if (typeof v === "number") {
    if (v < 20000 || v > 80000) return null; // di luar rentang tanggal wajar (1954-2119)
    const d = new Date(Math.round((v - 25569) * 86400000));
    return tglTeks(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = String(v ?? "").trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (m) return tglTeks(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return tglTeks(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?:[T\s].*)?$/);
  if (m) return tglTeks(tahun4(+m[3]), +m[2], +m[1]);
  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{2}|\d{4})$/);
  if (m && BULAN_NAMA[m[2].toLowerCase()]) return tglTeks(tahun4(+m[3]), BULAN_NAMA[m[2].toLowerCase()], +m[1]);
  return null;
}

// Membaca nominal rupiah: 50000, "50.000", "Rp 50.000,-", "50,000". Hasil bilangan bulat > 0 atau null.
export function parseJumlah(v: any): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 && v <= 1e12 ? Math.round(v) : null;
  let s = String(v ?? "").toLowerCase().replace(/rp\.?/g, "").replace(/\s/g, "");
  if (!s || s.startsWith("-") || s.startsWith("(")) return null;
  s = s.replace(/[.,]-+$/, "").replace(/[.,]\d{1,2}$/, ""); // buang ",-" dan sen
  const n = Number(s.replace(/\D/g, ""));
  return n > 0 && n <= 1e12 ? n : null;
}

const ALIAS_BAYAR: Record<string, string> = {
  tanggal: "tanggal", tgl: "tanggal", tanggal_bayar: "tanggal", date: "tanggal",
  no_rumah: "noRumah", nomor_rumah: "noRumah", rumah: "noRumah",
  nama: "nama", nama_warga: "nama", nama_kk: "nama",
  kas: "kas", jenis_kas: "kas", nama_kas: "kas", jenis: "kas",
  jumlah: "jumlah", jumlah_bayar: "jumlah", jumlah_rp: "jumlah", nominal: "jumlah", nilai: "jumlah", total: "jumlah",
  metode: "metode", metode_bayar: "metode", cara_bayar: "metode",
  catatan: "catatan", keterangan: "catatan",
};
const ALIAS_KELUAR: Record<string, string> = {
  tanggal: "tanggal", tgl: "tanggal", tanggal_keluar: "tanggal", date: "tanggal",
  kas: "kas", jenis_kas: "kas", nama_kas: "kas", jenis: "kas", diambil_dari: "kas",
  keterangan: "keterangan", uraian: "keterangan", deskripsi: "keterangan", catatan: "keterangan", untuk: "keterangan",
  jumlah: "jumlah", jumlah_rp: "jumlah", nominal: "jumlah", nilai: "jumlah", biaya: "jumlah", total: "jumlah",
};
function petakan(r: any, alias: Record<string, string>) {
  const o: Record<string, any> = {};
  for (const k of Object.keys(r)) {
    const key = alias[k.trim().toLowerCase().replace(/[\s.]+/g, "_")];
    if (key && o[key] === undefined) o[key] = r[k];
  }
  return o;
}
const barisKosong = (r: any) => Object.values(r).every((x) => String(x ?? "").trim() === "");
const teks = (x: any) => String(x ?? "").trim();

export type TipeImpor = "bayar" | "keluar";
// Apakah sheet ini punya kolom wajib (tanggal, kas, jumlah)? Dipakai untuk melewati sheet catatan/ringkasan.
export function adaKolomImpor(tipe: TipeImpor, contoh: any) {
  const o = petakan(contoh, tipe === "bayar" ? ALIAS_BAYAR : ALIAS_KELUAR);
  return ["tanggal", "kas", "jumlah"].every((k) => k in o);
}

export type BarisBayar = { tanggal: string; noRumah: string; nama: string; kas: string; jumlah: number; metode?: string; catatan?: string; masalah?: string };
export function parseBarisBayar(rows: any[]): BarisBayar[] {
  return rows.filter((r) => !barisKosong(r)).map((r) => {
    const o = petakan(r, ALIAS_BAYAR);
    const tanggal = parseTanggal(o.tanggal), jumlah = parseJumlah(o.jumlah);
    const noRumah = teks(o.noRumah), nama = teks(o.nama), kas = teks(o.kas);
    const masalah = !tanggal ? "Tanggal tidak terbaca" : !kas ? "Kolom kas kosong" : !noRumah && !nama ? "No. rumah dan nama kosong" : !jumlah ? "Jumlah tidak valid" : undefined;
    return { tanggal: tanggal ?? "", noRumah, nama, kas, jumlah: jumlah ?? 0, metode: teks(o.metode) || undefined, catatan: teks(o.catatan) || undefined, masalah };
  });
}

export type BarisKeluar = { tanggal: string; kas: string; keterangan: string; jumlah: number; masalah?: string };
export function parseBarisKeluar(rows: any[]): BarisKeluar[] {
  return rows.filter((r) => !barisKosong(r)).map((r) => {
    const o = petakan(r, ALIAS_KELUAR);
    const tanggal = parseTanggal(o.tanggal), jumlah = parseJumlah(o.jumlah);
    const kas = teks(o.kas), keterangan = teks(o.keterangan);
    const masalah = !tanggal ? "Tanggal tidak terbaca" : !kas ? "Kolom kas kosong" : !keterangan ? "Keterangan kosong" : !jumlah ? "Jumlah tidak valid" : undefined;
    return { tanggal: tanggal ?? "", kas, keterangan, jumlah: jumlah ?? 0, masalah };
  });
}

// Tanggal Indonesia dari cap waktu (ms), zona WIB
export const tglMs = (ms: number) => tglIndo(new Date(ms + 7 * 3600e3).toISOString().slice(0, 10));
