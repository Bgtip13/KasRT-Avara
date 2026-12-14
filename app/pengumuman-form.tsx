import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Field, Chip, Chips, jalankan } from "../src/ui";

const KATEGORI = ["Info", "Kegiatan", "Penting", "Keuangan"];

export default function PengumumanForm() {
  const p = useLocalSearchParams<{ id?: string; judul?: string; isi?: string; kategori?: string; sematkan?: string }>();
  const r = useRouter();
  const simpan = useM(api.pengumuman.simpan);
  const [judul, setJudul] = useState(p.judul ?? "");
  const [isi, setIsi] = useState(p.isi ?? "");
  const [kategori, setKategori] = useState(p.kategori ?? "Info");
  const [sematkan, setSematkan] = useState(!!p.sematkan);
  const [sibuk, setSibuk] = useState(false);
  return (
    <Screen>
      <Card s={{ gap: 12 }}>
        <Field label="Judul" value={judul} onChangeText={setJudul} placeholder="mis. Kerja bakti Minggu pagi" />
        <T b size={13}>Kategori</T>
        <Chips>{KATEGORI.map((k) => <Chip key={k} label={k} aktif={kategori === k} onPress={() => setKategori(k)} />)}</Chips>
        <Field label="Isi pengumuman" value={isi} onChangeText={setIsi} multiline />
        <Chip label={sematkan ? "Disematkan di atas" : "Sematkan di atas"} aktif={sematkan} onPress={() => setSematkan(!sematkan)} />
      </Card>
      <Btn label={p.id ? "Simpan perubahan" : "Terbitkan pengumuman"} loading={sibuk} onPress={async () => {
        setSibuk(true);
        const ok = await jalankan(() => simpan({ id: p.id || undefined, judul, isi, kategori, sematkan }).then(() => true));
        setSibuk(false); if (ok) r.back();
      }} />
    </Screen>
  );
}
