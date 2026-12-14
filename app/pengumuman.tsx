import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSesi, useQ, useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Chip, SearchBar, AksiBar, Badge, Kosong, Tunggu, konfirmasi, jalankan, C } from "../src/ui";
import { tglMs } from "../src/util";

const KATEGORI = ["Info", "Kegiatan", "Penting", "Keuangan"];
const NADA: Record<string, "info" | "danger" | "muted" | "warn"> = { Info: "muted", Kegiatan: "info", Penting: "danger", Keuangan: "warn" };

export default function Pengumuman() {
  const { user } = useSesi();
  const r = useRouter();
  const admin = user?.role === "admin";
  const d = useQ(api.pengumuman.daftar);
  const sematkan = useM(api.pengumuman.sematkan);
  const hapus = useM(api.pengumuman.hapus);
  const [kat, setKat] = useState("Semua");
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const hasil = ((d ?? []) as any[]).filter((p) => (kat === "Semua" || p.kategori === kat) && (!q || (p.judul + " " + p.isi).toLowerCase().includes(q)));
  return (
    <Screen>
      {admin && <Btn icon="add" label="Buat pengumuman" onPress={() => r.push("/pengumuman-form")} />}
      <SearchBar value={cari} onChangeText={setCari} placeholder="Cari pengumuman" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {["Semua", ...KATEGORI].map((k) => <Chip key={k} label={k} aktif={kat === k} onPress={() => setKat(k)} />)}
      </ScrollView>
      {!d ? <Tunggu /> : hasil.length === 0 ? <Kosong ikon="megaphone-outline" teks={q || kat !== "Semua" ? "Tidak ada pengumuman yang cocok." : "Belum ada pengumuman."} /> : hasil.map((p) => (
        <Card key={p._id} s={p.sematkan ? { borderColor: C.primary } : undefined}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Badge tone={NADA[p.kategori] ?? "muted"} label={p.kategori} />
            {p.sematkan && <Badge tone="info" label="Disematkan" />}
          </View>
          <T b size={16}>{p.judul}</T>
          <T size={14}>{p.isi}</T>
          <T size={12} c={C.muted}>{tglMs(p._creationTime)} · {p.pembuat}</T>
          <AksiBar items={[
            { label: p.sematkan ? "Lepas sematan" : "Sematkan", icon: "pin-outline", hide: !admin, onPress: () => jalankan(() => sematkan({ id: p._id, nilai: !p.sematkan })) },
            { label: "Edit", icon: "create-outline", hide: !admin, onPress: () => r.push({ pathname: "/pengumuman-form", params: { id: p._id, judul: p.judul, isi: p.isi, kategori: p.kategori, sematkan: p.sematkan ? "1" : "" } }) },
            { label: "Hapus", icon: "trash-outline", tone: "danger", hide: !admin, onPress: () => konfirmasi(`Hapus “${p.judul}”?`, undefined, "Hapus", () => jalankan(() => hapus({ id: p._id }))) },
          ]} />
        </Card>
      ))}
    </Screen>
  );
}
