import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useSesi, useQ, useM } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, AksiBar, Badge, Kosong, Tunggu, konfirmasi, jalankan, C } from "../src/ui";
import { tglMs } from "../src/util";

export default function Polling() {
  const { user } = useSesi();
  const r = useRouter();
  const admin = user?.role === "admin";
  const d = useQ(api.polling.daftar);
  const pilih = useM(api.polling.pilih);
  const tutup = useM(api.polling.tutup);
  const hapus = useM(api.polling.hapus);
  return (
    <Screen>
      {admin && <Btn icon="add" label="Buat polling" onPress={() => r.push("/polling-form")} />}
      {!d ? <Tunggu /> : d.length === 0 ? <Kosong ikon="stats-chart-outline" teks="Belum ada polling." /> : (d as any[]).map((p) => (
        <Card key={p._id} s={{ gap: 8 }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Badge tone={p.tutup ? "muted" : "info"} label={p.tutup ? "Ditutup" : "Terbuka"} />
            <T size={12} c={C.muted}>{tglMs(p.dibuat)} · {p.total} suara</T>
          </View>
          <T b size={16}>{p.pertanyaan}</T>
          {p.opsi.map((teks: string, i: number) => {
            const pct = p.total ? Math.round((p.hitung[i] / p.total) * 100) : 0;
            const dipilih = p.saya === i;
            return (
              <Pressable key={i} disabled={p.tutup} onPress={() => jalankan(() => pilih({ pollingId: p._id, pilihan: i }))} accessibilityRole="button" accessibilityState={{ selected: dipilih }}
                style={{ borderWidth: 1.5, borderColor: dipilih ? C.primary : C.line, borderRadius: 14, overflow: "hidden", backgroundColor: C.solid }}>
                <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: C.primarySoft }} />
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12, paddingHorizontal: 14, gap: 8 }}>
                  <T b={dipilih} s={{ flex: 1 }}>{dipilih ? "✓ " : ""}{teks}</T>
                  <T b size={13} c={C.primaryDark}>{pct}% ({p.hitung[i]})</T>
                </View>
              </Pressable>
            );
          })}
          <T size={12} c={C.muted}>{p.tutup ? "Polling sudah ditutup." : p.saya == null ? "Ketuk satu pilihan untuk memberi suara. Pilihan bisa diganti selama polling terbuka." : "Suaramu tercatat. Ketuk pilihan lain untuk mengganti."}</T>
          <AksiBar items={[
            { label: p.tutup ? "Buka lagi" : "Tutup polling", icon: p.tutup ? "lock-open-outline" : "lock-closed-outline", hide: !admin, onPress: () => jalankan(() => tutup({ id: p._id, nilai: !p.tutup })) },
            { label: "Hapus", icon: "trash-outline", tone: "danger", hide: !admin, onPress: () => konfirmasi("Hapus polling ini?", "Semua suara ikut terhapus.", "Hapus", () => jalankan(() => hapus({ id: p._id }))) },
          ]} />
        </Card>
      ))}
    </Screen>
  );
}
