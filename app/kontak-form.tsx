import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, Card, Btn, Field, jalankan } from "../src/ui";

export default function KontakForm() {
  const p = useLocalSearchParams<{ id?: string; nama?: string; telepon?: string; keterangan?: string }>();
  const r = useRouter();
  const simpan = useM(api.kontak.simpan);
  const [nama, setNama] = useState(p.nama ?? "");
  const [telepon, setTelepon] = useState(p.telepon ?? "");
  const [keterangan, setKeterangan] = useState(p.keterangan ?? "");
  const [sibuk, setSibuk] = useState(false);
  return (
    <Screen>
      <Card s={{ gap: 12 }}>
        <Field label="Nama" value={nama} onChangeText={setNama} placeholder="mis. Ketua RT 01, Puskesmas, Pemadam" />
        <Field label="Nomor telepon" value={telepon} onChangeText={setTelepon} keyboardType="phone-pad" placeholder="mis. 112 atau 0812xxxxxxx" />
        <Field label="Keterangan (opsional)" value={keterangan} onChangeText={setKeterangan} placeholder="mis. Siaga 24 jam" />
      </Card>
      <Btn label={p.id ? "Simpan perubahan" : "Tambah kontak"} loading={sibuk} onPress={async () => {
        setSibuk(true);
        const ok = await jalankan(() => simpan({ id: p.id || undefined, nama, telepon, keterangan: keterangan || undefined }).then(() => true));
        setSibuk(false); if (ok) r.back();
      }} />
    </Screen>
  );
}
