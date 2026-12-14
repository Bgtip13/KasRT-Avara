import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQ, useSesi } from "./session";
import { api } from "../convex/_generated/api";
import { T, Card, Badge, Judul, Btn, C } from "./ui";
import { tglMs } from "./util";

// Pengumuman terbaru (yang disematkan lebih dulu) untuk beranda semua peran
export function KartuPengumuman() {
  const r = useRouter();
  const d = useQ(api.pengumuman.daftar);
  const p = (d as any[] | undefined)?.[0];
  if (!p) return null;
  return (<>
    <Judul aksi="Lihat semua" onAksi={() => r.push("/pengumuman")}>Pengumuman</Judul>
    <Card onPress={() => r.push("/pengumuman")}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <Badge tone={p.kategori === "Penting" ? "danger" : "info"} label={p.kategori} />
        <T size={12} c={C.muted}>{tglMs(p._creationTime)}</T>
      </View>
      <T b size={15}>{p.judul}</T>
      <T size={13} c={C.muted} lines={2}>{p.isi}</T>
    </Card>
  </>);
}

// Pintasan layanan: pengurus melihat jumlah pengajuan yang menunggu; warga melihat tombol cepat
export function KartuLayanan() {
  const r = useRouter();
  const { user } = useSesi();
  const pengurus = user?.role === "admin" || user?.role === "pengawas";
  const k = useQ(api.layanan.kotakMasuk, pengurus ? {} : "skip");
  if (pengurus) {
    if (!k?.baru) return null;
    return (
      <Card onPress={() => r.push("/layanan")} s={{ backgroundColor: "#FEF3C7", borderColor: "#FDE68A" }}>
        <T b c="#92400E">{k.baru} pengajuan warga menunggu tanggapan</T>
        <T size={13} c="#92400E">Ketuk untuk membuka kotak masuk.</T>
      </Card>
    );
  }
  return (<>
    <Judul>Butuh sesuatu?</Judul>
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Btn small kind="soft" icon="clipboard-outline" label="Lapor" s={{ flex: 1 }} onPress={() => r.push({ pathname: "/layanan-form", params: { tipe: "lapor" } })} />
      <Btn small kind="soft" icon="help-buoy-outline" label="Bantuan" s={{ flex: 1 }} onPress={() => r.push({ pathname: "/layanan-form", params: { tipe: "bantuan" } })} />
      <Btn small kind="soft" icon="mail-outline" label="Surat" s={{ flex: 1 }} onPress={() => r.push({ pathname: "/layanan-form", params: { tipe: "surat" } })} />
    </View>
  </>);
}
