import { Alert, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSesi, useQ, NAMA_ROLE } from "../../src/session";
import { api } from "../../convex/_generated/api";
import { Screen, T, Card, Btn, Chip, Judul, Avatar, C } from "../../src/ui";
import { useTema } from "../../src/tema";

export default function Lainnya() {
  const { user, keluar } = useSesi();
  const r = useRouter();
  const role = user?.role;
  const admin = role === "admin";
  const warga = role === "warga";
  const menunggu = useQ(api.pengajuan.jumlahMenunggu) ?? 0;
  const { pref, setPref } = useTema();
  type Baris = { ikon: any; judul: string; ket: string; path: string; badge?: number };
  const grup: [string, (Baris | false)[]][] = [
    ["Layanan warga", [
      { ikon: "clipboard-outline", judul: "Layanan warga", ket: "Lapor, minta bantuan, ajukan surat", path: "/layanan" },
      { ikon: "megaphone-outline", judul: "Pengumuman", ket: "Kabar terbaru dari pengurus RT", path: "/pengumuman" },
      { ikon: "stats-chart-outline", judul: "Polling warga", ket: "Beri suara untuk keputusan bersama", path: "/polling" },
      { ikon: "call-outline", judul: "Kontak penting", ket: "Pengurus, faskes, nomor darurat", path: "/kontak" },
    ]],
    ["Pembayaran & laporan", [
      warga && { ikon: "qr-code-outline", judul: "Bayar dengan QRIS", ket: "Bayar iuran lalu kirim bukti", path: "/bayar-qris" },
      !warga && { ikon: "qr-code-outline", judul: "Konfirmasi pembayaran QRIS", ket: "Periksa bukti bayar warga", path: "/konfirmasi", badge: menunggu },
      !warga && { ikon: "document-text-outline", judul: "Laporan", ket: "Status iuran, rekap bulanan, tunggakan, PDF", path: "/laporan" },
      admin && { ikon: "wallet-outline", judul: "Jenis kas", ket: "Iuran, jimpitan, kas lain, petugas", path: "/kas" },
      admin && { ikon: "cloud-upload-outline", judul: "Impor laporan lama", ket: "Dari Excel, CSV, atau Google Sheet", path: "/laporan-impor" },
    ]],
    ["Pengelolaan", [
      admin && { ikon: "people-circle-outline", judul: "Pengguna & peran", ket: "Akun pengurus dan warga, reset PIN", path: "/pengguna" },
      (admin || role === "pengawas") && { ikon: "time-outline", judul: "Log aktivitas", ket: "Siapa mengubah apa dan kapan", path: "/log" },
      admin && { ikon: "settings-outline", judul: "Pengaturan RT & template", ket: "Nama, logo, ketua, template pesan", path: "/pengaturan" },
      admin && { ikon: "trash-bin-outline", judul: "Reset data", ket: "Kosongkan data tertentu atau semuanya", path: "/reset-data" },
    ]],
    ["Akun", [{ ikon: "shield-checkmark-outline", judul: "Keamanan", ket: "Biometrik dan ganti PIN", path: "/keamanan" }]],
  ];
  const daftar = (rows: Baris[]) => (
    <Card s={{ padding: 0, gap: 0, overflow: "hidden" }}>
      {rows.map((x, i) => (
        <Pressable key={x.path} onPress={() => r.push(x.path as any)} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: pressed ? C.primarySoft : "transparent", borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderBottomColor: C.line })}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={x.ikon} size={20} color={C.primaryDark} />
          </View>
          <View style={{ flex: 1, gap: 1 }}><T b>{x.judul}</T><T size={12} c={C.muted}>{x.ket}</T></View>
          {!!x.badge && <View style={{ backgroundColor: C.danger, borderRadius: 11, minWidth: 22, height: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}><T c="#fff" size={12} b>{x.badge}</T></View>}
          <Ionicons name="chevron-forward" size={18} color={C.muted} />
        </Pressable>
      ))}
    </Card>
  );
  return (
    <Screen tab title={warga ? "Akun" : "Lainnya"}>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar nama={user?.nama ?? ""} size={52} />
          <View style={{ flex: 1, gap: 2 }}><T b size={17}>{user?.nama}</T><T c={C.muted} size={13}>{role ? NAMA_ROLE[role] : ""} · {user?.phone}</T></View>
        </View>
      </Card>
      {grup.map(([judul, rows]) => {
        const ada = rows.filter(Boolean) as Baris[];
        return ada.length === 0 ? null : <View key={judul} style={{ gap: 8 }}><Judul>{judul}</Judul>{daftar(ada)}</View>;
      })}
      <Judul>Tampilan</Judul>
      <Card s={{ gap: 10 }}>
        <T size={13} c={C.muted}>Pilih warna layar yang paling nyaman di mata.</T>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Chip label="Ikuti perangkat" aktif={pref === "sistem"} onPress={() => setPref("sistem")} />
          <Chip label="Terang" aktif={pref === "terang"} onPress={() => setPref("terang")} />
          <Chip label="Gelap" aktif={pref === "gelap"} onPress={() => setPref("gelap")} />
        </View>
      </Card>
      <Btn kind="ghost" label="Keluar" onPress={() => Alert.alert("Keluar?", undefined, [{ text: "Batal" }, { text: "Keluar", onPress: keluar }])} s={{ marginTop: 4 }} />
    </Screen>
  );
}
