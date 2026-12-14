import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQ, useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Field, Tunggu, jalankan, C } from "../src/ui";

// Bagian yang ikut terhapus bila bagian tertentu dipilih (sama dengan aturan di server)
const IKUT: Record<string, string[]> = {
  keuangan: ["qris"],
  warga: ["keuangan", "qris", "acara"],
  kas: ["keuangan", "qris", "pengeluaran"],
  akun: ["keuangan", "qris", "pengeluaran", "layanan", "log"],
};

type Baris = { k: string; judul: string; ket: string; jml: number; aman?: boolean };

export default function ResetData() {
  const r = useQ(api.reset.ringkasan);
  const eksekusi = useM(api.reset.eksekusi);
  const [pilih, setPilih] = useState<string[]>([]);
  const [kode, setKode] = useState("");
  const [pin, setPin] = useState("");
  const [proses, setProses] = useState<string | null>(null);

  if (!r) return <Screen><Tunggu /></Screen>;
  const baris: Baris[] = [
    { k: "tagihanKosong", judul: "Tagihan yang belum dibayar sama sekali", ket: "Tagihan bulanan otomatis dengan terbayar Rp 0. Pembayaran dan kuitansi tidak disentuh.", jml: r.tagihanKosong, aman: true },
    { k: "keuangan", judul: "Pembayaran & semua tagihan", ket: "Semua kuitansi dan tagihan, termasuk yang sudah lunas. Saldo kas kembali ke saldo awal.", jml: r.pembayaran + r.tagihan },
    { k: "pengeluaran", judul: "Pengeluaran", ket: "Beserta foto nota.", jml: r.pengeluaran },
    { k: "qris", judul: "Pembayaran QRIS dari warga", ket: "Pengajuan dan bukti transfer.", jml: r.qris },
    { k: "acara", judul: "Acara & antrean pesan", ket: "Acara, antrean undangan dan pengingat tagihan.", jml: r.acara },
    { k: "pengumuman", judul: "Pengumuman", ket: "", jml: r.pengumuman },
    { k: "polling", judul: "Polling & suara", ket: "", jml: r.polling },
    { k: "kontak", judul: "Kontak penting", ket: "", jml: r.kontak },
    { k: "layanan", judul: "Laporan, bantuan & pengajuan surat", ket: "", jml: r.layanan },
    { k: "log", judul: "Log aktivitas", ket: "", jml: r.log },
    { k: "warga", judul: "Data warga", ket: "Ikut menghapus tagihan, pembayaran, QRIS, dan antrean acara. Akun warga tetap ada tetapi terlepas dari data rumah.", jml: r.warga },
    { k: "kas", judul: "Jenis kas", ket: "Ikut menghapus tagihan, pembayaran, pengeluaran, dan QRIS.", jml: r.kas },
    { k: "akun", judul: "Akun pengguna selain admin", ket: "Petugas, pengawas, dan akun warga. Ikut menghapus pembayaran, pengeluaran, laporan warga, dan log.", jml: r.akun },
  ];
  // bagian yang otomatis ikut terhapus karena dipilih bagian lain
  const paksa = new Set<string>();
  for (const k of pilih) for (const x of IKUT[k] ?? []) paksa.add(x);
  const efektif = new Set([...pilih, ...paksa]);
  const semua = baris.map((b) => b.k);
  const ganti = (k: string) => setPilih((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const siap = pilih.length > 0 && kode.trim().toUpperCase() === "RESET" && pin.length === 6 && !proses;

  const jalan = async () => {
    setProses("Menghapus data…");
    let total = 0;
    try {
      for (let i = 0; i < 300; i++) {
        const h = await jalankan(() => eksekusi({ pin, bagian: pilih }));
        if (!h) return;
        if (!h.ok) { Alert.alert("Reset dibatalkan", h.pesan); return; }
        total += h.dihapus;
        setProses(`Menghapus data… ${total} terhapus`);
        if (h.selesai) {
          Alert.alert("Selesai", `${total} data dihapus.`);
          setPilih([]); setKode(""); setPin("");
          return;
        }
      }
      Alert.alert("Belum selesai", `${total} data terhapus. Jalankan lagi untuk menghapus sisanya.`);
    } finally { setProses(null); }
  };

  return (
    <Screen>
      <Card s={{ backgroundColor: C.dangerSoft, borderColor: C.danger }}>
        <T b c={C.danger}>Data yang dihapus tidak bisa dikembalikan</T>
        <T size={13} c={C.danger}>Centang bagian yang mau dikosongkan. Pengaturan RT (nama, logo, template) dan akun admin tidak ikut terhapus. Sebaiknya ekspor laporan PDF dulu bila perlu arsip.</T>
      </Card>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn small kind="soft" label="Pilih semua" s={{ flex: 1 }} onPress={() => setPilih(semua)} />
        <Btn small kind="ghost" label="Kosongkan pilihan" s={{ flex: 1 }} onPress={() => setPilih([])} />
      </View>
      <Card s={{ padding: 0, gap: 0, overflow: "hidden" }}>
        {baris.map((b, i) => {
          const centang = efektif.has(b.k);
          const ikut = paksa.has(b.k) && !pilih.includes(b.k);
          return (
            <Pressable key={b.k} disabled={ikut} onPress={() => ganti(b.k)} accessibilityRole="checkbox" accessibilityState={{ checked: centang, disabled: ikut }}
              style={{ flexDirection: "row", gap: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: "flex-start", borderBottomWidth: i === baris.length - 1 ? 0 : 1, borderBottomColor: C.line, opacity: ikut ? 0.7 : 1 }}>
              <Ionicons name={centang ? "checkbox" : "square-outline"} size={24} color={centang ? (b.aman ? C.primary : C.danger) : C.muted} />
              <View style={{ flex: 1, gap: 2 }}>
                <T b>{b.judul}</T>
                {!!b.ket && <T size={12} c={C.muted}>{b.ket}</T>}
                <T size={12} c={b.jml > 0 ? C.ink : C.muted}>{b.jml > 0 ? `${b.jml} data` : "Kosong"}{ikut ? " · ikut terhapus" : ""}{b.aman ? " · aman, tidak menyentuh pembayaran" : ""}</T>
              </View>
            </Pressable>
          );
        })}
      </Card>
      <Card s={{ gap: 12 }}>
        <T b>Konfirmasi</T>
        <Field label="Ketik RESET untuk melanjutkan" value={kode} onChangeText={setKode} autoCapitalize="characters" />
        <Field label="PIN admin" value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={6} />
      </Card>
      <Btn kind="danger" icon="trash-outline" loading={!!proses} disabled={!siap}
        label={proses ?? (efektif.size === baris.length ? "Reset semua data" : `Hapus ${efektif.size} bagian terpilih`)}
        onPress={() => Alert.alert("Hapus data terpilih?", "Tindakan ini tidak bisa dibatalkan.", [{ text: "Batal" }, { text: "Hapus", style: "destructive", onPress: jalan }])} />
    </Screen>
  );
}
