import { useState } from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { useSesi, useQ, useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, SearchBar, AksiBar, Kosong, Tunggu, konfirmasi, jalankan, C } from "../src/ui";

export default function Kontak() {
  const { user } = useSesi();
  const r = useRouter();
  const admin = user?.role === "admin";
  const d = useQ(api.kontak.daftar);
  const hapus = useM(api.kontak.hapus);
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const hasil = ((d ?? []) as any[]).filter((k) => !q || (k.nama + " " + (k.keterangan ?? "") + " " + k.telepon).toLowerCase().includes(q));
  return (
    <Screen>
      {admin && <Btn icon="add" label="Tambah kontak" onPress={() => r.push("/kontak-form")} />}
      <SearchBar value={cari} onChangeText={setCari} placeholder="Cari nama atau keterangan" />
      {!d ? <Tunggu /> : hasil.length === 0 ? <Kosong ikon="call-outline" teks={q ? "Tidak ada kontak yang cocok." : "Belum ada kontak penting."} /> : hasil.map((k) => (
        <Card key={k._id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T b size={16}>{k.nama}</T>
              {!!k.keterangan && <T size={13} c={C.muted}>{k.keterangan}</T>}
              <T size={13}>{k.telepon}</T>
            </View>
            <Btn small icon="call" label="Telepon" onPress={() => Linking.openURL(`tel:${k.telepon}`)} />
          </View>
          <AksiBar items={[
            { label: "Edit", icon: "create-outline", hide: !admin, onPress: () => r.push({ pathname: "/kontak-form", params: { id: k._id, nama: k.nama, telepon: k.telepon, keterangan: k.keterangan ?? "" } }) },
            { label: "Hapus", icon: "trash-outline", tone: "danger", hide: !admin, onPress: () => konfirmasi(`Hapus “${k.nama}”?`, undefined, "Hapus", () => jalankan(() => hapus({ id: k._id }))) },
          ]} />
        </Card>
      ))}
    </Screen>
  );
}
