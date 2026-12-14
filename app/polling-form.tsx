import { useState } from "react";
import { useRouter } from "expo-router";
import { useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, Card, Btn, Field, jalankan } from "../src/ui";

export default function PollingForm() {
  const r = useRouter();
  const simpan = useM(api.polling.simpan);
  const [tanya, setTanya] = useState("");
  const [opsi, setOpsi] = useState(["", ""]);
  const [sibuk, setSibuk] = useState(false);
  const ubah = (i: number, v: string) => setOpsi((o) => o.map((x, j) => (j === i ? v : x)));
  return (
    <Screen>
      <Card s={{ gap: 12 }}>
        <Field label="Pertanyaan" value={tanya} onChangeText={setTanya} placeholder="mis. Setuju iuran keamanan naik?" multiline />
        {opsi.map((o, i) => <Field key={i} label={`Pilihan ${i + 1}`} value={o} onChangeText={(v) => ubah(i, v)} />)}
        {opsi.length < 6 && <Btn kind="soft" small icon="add" label="Tambah pilihan" onPress={() => setOpsi((o) => [...o, ""])} />}
      </Card>
      <Btn label="Terbitkan polling" loading={sibuk} onPress={async () => {
        setSibuk(true);
        const ok = await jalankan(() => simpan({ pertanyaan: tanya, opsi }).then(() => true));
        setSibuk(false); if (ok) r.back();
      }} />
    </Screen>
  );
}
