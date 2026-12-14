import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Field, Chip, Chips, jalankan } from "../src/ui";

const KONFIG = {
  lapor: { tombol: "Kirim laporan", pilih: ["Fasilitas umum", "Kebersihan", "Keamanan", "Lingkungan", "Lainnya"], pilihLabel: "Kategori" },
  bantuan: { tombol: "Kirim permintaan", pilih: ["Kesehatan", "Sembako", "Transportasi", "Lainnya"], pilihLabel: "Jenis bantuan" },
  surat: { tombol: "Ajukan surat", pilih: ["Surat Pengantar RT", "Surat Domisili", "Surat Keterangan Usaha", "Surat Keterangan Tidak Mampu"], pilihLabel: "Jenis surat" },
} as const;

export default function LayananForm() {
  const { tipe: t } = useLocalSearchParams<{ tipe?: string }>();
  const tipe = (t === "bantuan" || t === "surat" ? t : "lapor") as keyof typeof KONFIG;
  const k = KONFIG[tipe];
  const r = useRouter();
  const buat = useM(api.layanan.buat);
  const [judul, setJudul] = useState(tipe === "lapor" ? "" : k.pilih[0] as string);
  const [kategori, setKategori] = useState(tipe === "lapor" ? k.pilih[0] as string : "Sedang");
  const [lokasi, setLokasi] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [sibuk, setSibuk] = useState(false);
  return (
    <Screen>
      <Card s={{ gap: 12 }}>
        {tipe === "lapor" ? (<>
          <Field label="Judul laporan" value={judul} onChangeText={setJudul} placeholder="mis. Lampu jalan di gang 3 mati" />
          <T b size={13}>{k.pilihLabel}</T>
          <Chips>{k.pilih.map((o) => <Chip key={o} label={o} aktif={kategori === o} onPress={() => setKategori(o)} />)}</Chips>
          <Field label="Lokasi (opsional)" value={lokasi} onChangeText={setLokasi} placeholder="mis. Gang 3, depan rumah No. 12" />
        </>) : (<>
          <T b size={13}>{k.pilihLabel}</T>
          <Chips>{k.pilih.map((o) => <Chip key={o} label={o} aktif={judul === o} onPress={() => setJudul(o)} />)}</Chips>
          {tipe === "bantuan" && (<>
            <T b size={13}>Tingkat urgensi</T>
            <Chips>{["Rendah", "Sedang", "Tinggi"].map((o) => <Chip key={o} label={o} aktif={kategori === o} onPress={() => setKategori(o)} />)}</Chips>
          </>)}
        </>)}
        <Field label={tipe === "surat" ? "Keperluan" : "Deskripsi"} value={deskripsi} onChangeText={setDeskripsi} multiline
          placeholder={tipe === "surat" ? "mis. Pendaftaran sekolah anak" : "Ceritakan singkat dan jelas"} />
      </Card>
      <Btn label={k.tombol} loading={sibuk} onPress={async () => {
        setSibuk(true);
        const ok = await jalankan(() => buat({ tipe, judul, kategori: tipe === "surat" ? undefined : kategori, lokasi: lokasi || undefined, deskripsi }).then(() => true));
        setSibuk(false); if (ok) r.back();
      }} />
    </Screen>
  );
}
