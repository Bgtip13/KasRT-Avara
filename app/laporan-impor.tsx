import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import * as XLSX from "xlsx";
import { useQ, useM, useSesi } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Field, Chip, Chips, Kosong, C, jalankan, pesanError } from "../src/ui";
import { rp, tglIndo, TipeImpor, adaKolomImpor, parseBarisBayar, parseBarisKeluar } from "../src/util";

// Satu baris yang sudah dicocokkan dengan data warga & jenis kas di aplikasi
type Siap = { tanggal: string; jumlah: number; kasId: string; kasNama: string; wargaId?: string; wargaNama?: string; noRumah?: string; metode?: string; catatan?: string; keterangan?: string };
type Salah = { nomor: number; label: string; alasan: string };
type Hasil = { tambah: number; duplikat: number; gagal: string[] };

const UKURAN = 40; // baris per kiriman ke server
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export default function LaporanImpor() {
  const r = useRouter();
  const { user } = useSesi();
  const kas = useQ(api.kas.daftar);
  const warga = useQ(api.warga.daftar);
  const imporBayar = useM(api.transaksi.imporBayar);
  const imporKeluar = useM(api.transaksi.imporKeluar);
  const [tipe, setTipe] = useState<TipeImpor>("bayar");
  const [link, setLink] = useState("");
  const [mentah, setMentah] = useState<any[] | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [maju, setMaju] = useState(0);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  const ganti = (t: TipeImpor) => { setTipe(t); setMentah(null); setHasil(null); };

  // Cocokkan nama kas dan warga dengan data di aplikasi (huruf besar/kecil tidak berpengaruh)
  const analisis = useMemo(() => {
    if (!mentah || !kas || !warga) return null;
    const kasMap = new Map<string, any>((kas as any[]).map((k) => [norm(k.nama), k] as const));
    const rumahMap = new Map<string, any[]>();
    for (const w of warga as any[]) { const key = norm(w.noRumah); rumahMap.set(key, [...(rumahMap.get(key) ?? []), w]); }
    const siap: Siap[] = []; const salah: Salah[] = [];
    const tolak = (nomor: number, label: string, alasan: string) => salah.push({ nomor, label, alasan });

    if (tipe === "keluar") {
      parseBarisKeluar(mentah).forEach((b, i) => {
        const label = `${b.keterangan || "(tanpa keterangan)"} · ${b.tanggal ? tglIndo(b.tanggal) : "-"}`;
        if (b.masalah) return tolak(i + 1, label, b.masalah);
        const k = kasMap.get(norm(b.kas));
        if (!k) return tolak(i + 1, label, `Kas “${b.kas}” tidak ada di aplikasi`);
        siap.push({ tanggal: b.tanggal, jumlah: b.jumlah, kasId: k._id, kasNama: k.nama, keterangan: b.keterangan });
      });
    } else {
      parseBarisBayar(mentah).forEach((b, i) => {
        const label = `${b.nama || `No. ${b.noRumah}`} · ${b.tanggal ? tglIndo(b.tanggal) : "-"}`;
        if (b.masalah) return tolak(i + 1, label, b.masalah);
        const k = kasMap.get(norm(b.kas));
        if (!k) return tolak(i + 1, label, `Kas “${b.kas}” tidak ada di aplikasi`);
        let calon: any[] = b.noRumah ? rumahMap.get(norm(b.noRumah)) ?? [] : (warga as any[]).filter((w) => norm(w.nama) === norm(b.nama));
        if (calon.length === 0) return tolak(i + 1, label, b.noRumah ? `Rumah ${b.noRumah} tidak ada di data warga` : `Warga “${b.nama}” tidak ditemukan`);
        if (calon.length > 1 && b.nama) {
          const persis = calon.filter((w) => norm(w.nama) === norm(b.nama));
          calon = persis.length ? persis : calon.filter((w) => norm(w.nama).includes(norm(b.nama)) || norm(b.nama).includes(norm(w.nama)));
        }
        if (calon.length !== 1) return tolak(i + 1, label, `Rumah ${b.noRumah || "?"} dihuni beberapa warga, nama tidak cocok`);
        const w = calon[0];
        siap.push({ tanggal: b.tanggal, jumlah: b.jumlah, kasId: k._id, kasNama: k.nama, wargaId: w._id, wargaNama: w.nama, noRumah: w.noRumah, metode: b.metode, catatan: b.catatan });
      });
    }
    const tgl = siap.map((x) => x.tanggal).sort();
    return { siap, salah, total: siap.reduce((s, x) => s + x.jumlah, 0), dari: tgl[0], sampai: tgl[tgl.length - 1] };
  }, [mentah, kas, warga, tipe]);

  // Baca semua sheet yang punya kolom tanggal, kas, dan jumlah (sheet catatan/ringkasan dilewati)
  const dariWorkbook = (wb: XLSX.WorkBook) => {
    const rows: any[] = [];
    for (const nama of wb.SheetNames) {
      const isi = XLSX.utils.sheet_to_json(wb.Sheets[nama], { defval: "", raw: true }) as any[];
      if (isi.length && adaKolomImpor(tipe, isi[0])) rows.push(...isi);
    }
    if (rows.length === 0) { Alert.alert("Kolom tidak dikenali", "Baris pertama harus berisi judul kolom, minimal: tanggal, kas, dan jumlah. Lihat contoh header di atas."); return; }
    setHasil(null); setMentah(rows);
  };

  const pilihFile = () => jalankan(async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel", "text/csv", "text/comma-separated-values", "*/*"], copyToCacheDirectory: true });
    if (res.canceled) return;
    const buf = await (await fetch(res.assets[0].uri)).arrayBuffer();
    dariWorkbook(XLSX.read(buf, { type: "array", raw: true }));
  });

  const ambilSheet = () => jalankan(async () => {
    const m = link.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (!m) { Alert.alert("Link tidak dikenali", "Tempel link Google Sheet lengkap (https://docs.google.com/spreadsheets/d/...)."); return; }
    const gid = link.match(/[#&?]gid=(\d+)/)?.[1];
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ""}`);
    const isi = await res.text();
    if (!res.ok || isi.trim().startsWith("<")) { Alert.alert("Tidak bisa dibuka", "Pastikan sheet dibagikan sebagai “Siapa saja yang memiliki link: Pelihat”."); return; }
    dariWorkbook(XLSX.read(isi, { type: "string", raw: true }));
  });

  const kirim = async () => {
    if (!analisis || analisis.siap.length === 0) return;
    const { siap } = analisis;
    setSibuk(true); setMaju(0);
    let tambah = 0, duplikat = 0; const gagal: string[] = [];
    try {
      for (let i = 0; i < siap.length; i += UKURAN) {
        const potong = siap.slice(i, i + UKURAN);
        const res = tipe === "bayar"
          ? await imporBayar({ baris: potong.map((x) => ({ wargaId: x.wargaId, kasId: x.kasId, tanggal: x.tanggal, jumlah: x.jumlah, metode: x.metode, catatan: x.catatan })) })
          : await imporKeluar({ baris: potong.map((x) => ({ kasId: x.kasId, tanggal: x.tanggal, jumlah: x.jumlah, keterangan: x.keterangan })) });
        tambah += res.ditambah; duplikat += res.duplikat;
        gagal.push(...res.gagal.map((g: any) => `Baris siap #${i + g.baris + 1}: ${g.alasan}`));
        setMaju(Math.min(i + UKURAN, siap.length));
      }
    } catch (e) {
      Alert.alert("Berhenti di tengah jalan", `${pesanError(e)}\n\nAman untuk mengulang: impor file yang sama lagi, baris yang sudah masuk dilewati sebagai duplikat.`);
    }
    setSibuk(false);
    setHasil({ tambah, duplikat, gagal });
    setMentah(null);
  };

  if (user?.role !== "admin") return <Screen><Kosong ikon="lock-closed-outline" teks="Hanya admin yang bisa mengimpor laporan lama." /></Screen>;

  const bayar = tipe === "bayar";
  const sampel = analisis?.siap.slice(0, 5) ?? [];
  return (
    <Screen>
      <T c={C.muted} size={14}>Masukkan catatan kas lama yang dulu ditulis manual, dari Excel, CSV, atau Google Sheet.</T>
      <Chips>
        <Chip label="Pembayaran (pemasukan)" aktif={bayar} onPress={() => ganti("bayar")} />
        <Chip label="Pengeluaran" aktif={!bayar} onPress={() => ganti("keluar")} />
      </Chips>

      <Card>
        <T b>Header kolom (baris pertama)</T>
        <T size={13} c={C.muted}>{bayar ? "tanggal | no_rumah | nama | kas | jumlah | metode | catatan" : "tanggal | kas | keterangan | jumlah"}</T>
        <T size={13} c={C.muted} s={{ marginTop: 4 }}>{bayar ? "Kolom nama, metode, dan catatan boleh kosong. Warga dicocokkan lewat no_rumah (nama dipakai bila satu rumah dihuni beberapa warga), jadi impor data warga dulu." : "Setiap baris diambil dari satu kas."}</T>
        <T size={13} c={C.muted} s={{ marginTop: 4 }}>Tanggal boleh 2025-01-15, 15/01/2025 (hari dulu), atau 15 Januari 2025. Jumlah boleh “50.000” atau “Rp 50.000”. Sheet yang tidak punya kolom tanggal, kas, dan jumlah dilewati.</T>
        <T size={13} c={C.muted} s={{ marginTop: 4 }}>Kolom kas harus sama dengan nama jenis kas di aplikasi{kas && kas.length ? `: ${(kas as any[]).map((k) => k.nama).join(", ")}` : ""}.</T>
      </Card>

      <Card s={{ backgroundColor: C.warnSoft, borderColor: "transparent" }}>
        <T b c={C.warn}>Baca dulu sebelum impor</T>
        <T size={13} c={C.warn}>Transaksi yang diimpor ikut dihitung ke saldo kas. Kalau saldo awal kas sudah mencakup transaksi lama itu, sesuaikan dulu di Jenis kas supaya tidak terhitung dua kali.</T>
        <T size={13} c={C.warn} s={{ marginTop: 4 }}>Impor tidak mengubah tagihan dan tunggakan warga. Baris yang persis sama dengan data yang sudah ada dilewati.</T>
      </Card>

      <Btn icon="document-attach-outline" label="Pilih file Excel / CSV" onPress={pilihFile} disabled={sibuk} />
      <Field label="…atau link Google Sheet" value={link} onChangeText={setLink} autoCapitalize="none" placeholder="https://docs.google.com/spreadsheets/d/…" />
      <Btn kind="ghost" label="Ambil dari Google Sheet" disabled={!link || sibuk} onPress={ambilSheet} />

      {mentah && !analisis && <T c={C.muted}>Memuat data kas dan warga…</T>}
      {analisis && (
        <Card s={{ gap: 4 }}>
          <T b>Pratinjau</T>
          <T c={C.primary}>{analisis.siap.length} baris siap diimpor{analisis.siap.length ? ` · ${rp(analisis.total)}` : ""}</T>
          {analisis.siap.length > 0 && <T size={13} c={C.muted}>{analisis.dari === analisis.sampai ? tglIndo(analisis.dari) : `${tglIndo(analisis.dari)} s.d. ${tglIndo(analisis.sampai)}`}</T>}
          {analisis.salah.length > 0 && <T c={C.danger} s={{ marginTop: 6 }}>{analisis.salah.length} baris bermasalah (dilewati)</T>}
          {analisis.salah.slice(0, 8).map((b, i) => <T key={i} size={13} c={C.danger}>• #{b.nomor} {b.label}: {b.alasan}</T>)}
          {analisis.salah.length > 8 && <T size={13} c={C.danger}>…dan {analisis.salah.length - 8} lainnya</T>}
          {sampel.length > 0 && <T size={13} b s={{ marginTop: 8 }}>Contoh baris</T>}
          {sampel.map((x, i) => <T key={i} size={13} c={C.muted}>{tglIndo(x.tanggal)} · {bayar ? `${x.wargaNama} (${x.noRumah})` : x.keterangan} · {x.kasNama} · {rp(x.jumlah)}</T>)}
          {analisis.siap.length > 5 && <T size={13} c={C.muted}>…dan {analisis.siap.length - 5} lainnya</T>}
        </Card>
      )}
      {analisis && <Btn label={sibuk ? `Mengimpor… ${maju}/${analisis.siap.length}` : `Impor ${analisis.siap.length} ${bayar ? "pembayaran" : "pengeluaran"}`} loading={sibuk} disabled={analisis.siap.length === 0} onPress={kirim} />}

      {hasil && (
        <Card s={{ gap: 4 }}>
          <T b size={17}>Selesai</T>
          <T c={C.primary}>{hasil.tambah} {bayar ? "pembayaran" : "pengeluaran"} dicatat</T>
          {hasil.duplikat > 0 && <T size={13} c={C.muted}>{hasil.duplikat} dilewati karena sudah ada</T>}
          {hasil.gagal.length > 0 && <T size={13} c={C.danger} s={{ marginTop: 4 }}>{hasil.gagal.length} gagal di server</T>}
          {hasil.gagal.slice(0, 8).map((g, i) => <T key={i} size={13} c={C.danger}>• {g}</T>)}
          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
            <Btn kind="ghost" label="Impor lagi" onPress={() => setHasil(null)} s={{ flex: 1 }} />
            <Btn label="Selesai" onPress={() => r.back()} s={{ flex: 1 }} />
          </View>
        </Card>
      )}
    </Screen>
  );
}
