import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSesi, useQ, useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Chip, Field, SearchBar, AksiBar, Badge, Kosong, Tunggu, konfirmasi, jalankan, C } from "../src/ui";
import { tglMs } from "../src/util";
import { cetakSurat } from "../src/cetak";

const TIPE: Record<string, string> = { lapor: "Laporan", bantuan: "Bantuan", surat: "Surat" };
const NADA: Record<string, "info" | "danger" | "muted" | "warn"> = { Baru: "warn", Menunggu: "warn", Diproses: "info", Disetujui: "info", Selesai: "muted", Ditolak: "danger" };
const TAHAP: Record<string, string[]> = { Baru: ["Baru", "Menunggu"], Diproses: ["Diproses", "Disetujui"], Selesai: ["Selesai", "Ditolak"] };

export default function Layanan() {
  const { user } = useSesi();
  const r = useRouter();
  const pengurus = user?.role === "admin" || user?.role === "pengawas";
  const [tab, setTab] = useState<"masuk" | "saya">(pengurus ? "masuk" : "saya");
  const [tahap, setTahap] = useState("Baru");
  const [cari, setCari] = useState("");
  const [tanggap, setTanggap] = useState<{ id: string; teks: string } | null>(null);
  const saya = useQ(api.layanan.saya);
  const masuk = useQ(api.layanan.kotakMasuk, pengurus ? {} : "skip");
  const pg = useQ(api.pengaturan.ambil);
  const aksiTanggapi = useM(api.layanan.tanggapi);
  const batalkan = useM(api.layanan.batalkan);
  const q = cari.trim().toLowerCase();

  const data: any[] | undefined = tab === "masuk" ? masuk?.rows : saya;
  const hasil = (data ?? []).filter((x) =>
    (tab !== "masuk" || tahap === "Semua" || TAHAP[tahap].includes(x.status)) &&
    (!q || [x.judul, x.pemohon, x.noRumah, x.deskripsi, x.lokasi].join(" ").toLowerCase().includes(q)));

  const ubah = (x: any, status: string) => jalankan(() => aksiTanggapi({ id: x._id, status }));
  return (
    <Screen>
      {pengurus && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip label={`Kotak masuk${masuk?.baru ? ` (${masuk.baru})` : ""}`} aktif={tab === "masuk"} onPress={() => setTab("masuk")} />
          <Chip label="Pengajuan saya" aktif={tab === "saya"} onPress={() => setTab("saya")} />
        </View>
      )}
      {tab === "saya" && (
        <View style={{ gap: 8 }}>
          <Btn icon="clipboard-outline" label="Lapor masalah" onPress={() => r.push({ pathname: "/layanan-form", params: { tipe: "lapor" } })} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Btn kind="soft" icon="help-buoy-outline" label="Minta bantuan" s={{ flex: 1 }} onPress={() => r.push({ pathname: "/layanan-form", params: { tipe: "bantuan" } })} />
            <Btn kind="soft" icon="mail-outline" label="Ajukan surat" s={{ flex: 1 }} onPress={() => r.push({ pathname: "/layanan-form", params: { tipe: "surat" } })} />
          </View>
        </View>
      )}
      {tab === "masuk" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {["Baru", "Diproses", "Selesai", "Semua"].map((t) => <Chip key={t} label={t === "Baru" ? "Perlu ditindak" : t} aktif={tahap === t} onPress={() => setTahap(t)} />)}
        </ScrollView>
      )}
      <SearchBar value={cari} onChangeText={setCari} placeholder={tab === "masuk" ? "Cari nama, rumah, atau isi" : "Cari pengajuan saya"} />
      {!data ? <Tunggu /> : hasil.length === 0 ? (
        <Kosong ikon="file-tray-outline" teks={q ? "Tidak ada yang cocok." : tab === "masuk" ? "Tidak ada pengajuan di tahap ini." : "Belum ada pengajuan. Mulai dari tombol di atas."} />
      ) : hasil.map((x) => (
        <Card key={x._id} s={{ gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Badge tone={NADA[x.status] ?? "muted"} label={x.status} />
            <Badge tone="muted" label={TIPE[x.tipe]} />
            {!!x.kategori && <Badge tone={x.tipe === "bantuan" && x.kategori === "Tinggi" ? "danger" : "muted"} label={x.tipe === "bantuan" ? `Urgensi ${x.kategori}` : x.kategori} />}
          </View>
          <T b size={16}>{x.judul}</T>
          <T size={12} c={C.muted}>{x.pemohon}{x.noRumah ? ` · No. ${x.noRumah}` : ""} · {tglMs(x._creationTime)}</T>
          {!!x.lokasi && <T size={13}>Lokasi: {x.lokasi}</T>}
          <T size={14}>{x.deskripsi}</T>
          {x.catatan.map((c: any, i: number) => (
            <View key={i} style={{ backgroundColor: C.primarySoft, borderRadius: 12, padding: 10, gap: 2 }}>
              <T size={12} c={C.muted}>{c.oleh} · {tglMs(c.waktu)}</T>
              <T size={13}>{c.teks}</T>
            </View>
          ))}
          {tab === "masuk" && (<>
            {tanggap?.id === x._id ? (
              <View style={{ gap: 8 }}>
                <Field label="Tanggapan untuk pemohon" value={tanggap!.teks} onChangeText={(t) => setTanggap({ id: x._id, teks: t })} multiline />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Btn small label="Kirim" s={{ flex: 1 }} onPress={async () => { const ok = await jalankan(() => aksiTanggapi({ id: x._id, catatan: tanggap!.teks }).then(() => true)); if (ok) setTanggap(null); }} />
                  <Btn small kind="ghost" label="Batal" onPress={() => setTanggap(null)} />
                </View>
              </View>
            ) : null}
            <AksiBar items={[
              { label: "Tanggapi", icon: "chatbubble-outline", onPress: () => setTanggap({ id: x._id, teks: "" }) },
              { label: "Proses", icon: "time-outline", hide: x.tipe === "surat" || x.status !== "Baru", onPress: () => ubah(x, "Diproses") },
              { label: "Setujui", icon: "checkmark-circle-outline", hide: x.tipe !== "surat" || x.status !== "Menunggu", onPress: () => ubah(x, "Disetujui") },
              { label: "Tolak", icon: "close-circle-outline", tone: "danger", hide: x.tipe !== "surat" || x.status !== "Menunggu", onPress: () => konfirmasi("Tolak pengajuan surat ini?", "Sebaiknya beri tanggapan alasan penolakan.", "Tolak", () => ubah(x, "Ditolak")) },
              { label: "Cetak surat", icon: "print-outline", hide: x.tipe !== "surat" || (x.status !== "Disetujui" && x.status !== "Selesai"), onPress: () => jalankan(() => cetakSurat(x, pg ?? {})) },
              { label: "Selesai", icon: "checkmark-done-outline", hide: x.status === "Selesai" || x.status === "Ditolak" || x.status === "Baru" || x.status === "Menunggu", onPress: () => ubah(x, "Selesai") },
            ]} />
          </>)}
          {tab === "saya" && (x.status === "Baru" || x.status === "Menunggu") && (
            <AksiBar items={[{ label: "Batalkan", icon: "trash-outline", tone: "danger", onPress: () => konfirmasi("Batalkan pengajuan ini?", undefined, "Batalkan", () => jalankan(() => batalkan({ id: x._id }))) }]} />
          )}
        </Card>
      ))}
    </Screen>
  );
}
