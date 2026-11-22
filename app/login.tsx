import { useEffect, useRef, useState } from "react";
import { View, Pressable, Text, Alert, Image, TextInput } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { useSesi } from "../src/session";
import { PinDots, PinPad } from "../src/pin";
import { LayarGradasi, Tunggu, jalankan, GLASS } from "../src/ui";
import { Btn } from "../src/ui";

export default function Login() {
  const s = useSesi();
  const idt = useQuery(api.pengaturan.identitas, {});
  const [pin, setPin] = useState("");
  const [ph, setPh] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [err, setErr] = useState("");

  // Objek sesi dibuat ulang tiap render; simpan di ref supaya biometrik hanya dipicu saat status berubah
  const sRef = useRef(s);
  useEffect(() => { sRef.current = s; });
  useEffect(() => {
    const c = sRef.current;
    if (c.status === "terkunci" && c.bioAktif) c.masukBio().then((e) => e && setErr(e));
  }, [s.status]);

  const selesai = async (p: string) => {
    setSibuk(true);
    const e = await jalankan(() => s.masukPin(p)); // null = berhasil, string = pesan salah, undefined = gagal jaringan
    if (e !== null) { setPin(""); if (e) setErr(e); }
    setSibuk(false);
  };

  const logo = (ukuran: number) => (
    <Image source={idt?.logoUrl ? { uri: idt.logoUrl } : require("../assets/images/logo-mark.png")}
      style={{ width: ukuran, height: ukuran, borderRadius: ukuran * 0.26 }} resizeMode="contain" />
  );

  if (s.status === "memuat") return <LayarGradasi><StatusBar style="dark" /><Tunggu /></LayarGradasi>;

  // Layar sambut: logo di atas, judul besar di kiri bawah, dua tombol bulat (meniru video referensi)
  if (s.status === "keluar")
    return (
      <LayarGradasi rata="bawah">
        <StatusBar style="dark" />
        <View style={{ alignItems: "center", marginTop: 56 }}>{logo(104)}</View>
        <View style={{ gap: 14, marginTop: 40 }}>
          <Text style={{ color: "#fff", fontSize: 34, fontWeight: "800", letterSpacing: -0.8, lineHeight: 38 }}>{idt?.namaRT || "Kas RT"}{"\n"}tercatat rapi, terbuka untuk warga.</Text>
          <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 15, lineHeight: 22 }}>
            {idt?.tagline || "Pantau iuran, pembayaran, dan laporan RT dalam satu aplikasi."} Masukkan nomor HP yang didaftarkan pengurus.
          </Text>
          <TextInput value={ph} onChangeText={setPh} keyboardType="phone-pad" placeholder="Nomor HP, mis. 0812xxxxxxxx" placeholderTextColor="rgba(255,255,255,0.5)"
            accessibilityLabel="Nomor HP"
            style={[{ height: 54, borderRadius: 27, paddingHorizontal: 22, fontSize: 16, color: "#fff", marginTop: 6 }, GLASS]} />
          <Btn kind="terang" label="Lanjut" disabled={ph.length < 9} onPress={() => s.pakaiNomor(ph)} />
          <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12, textAlign: "center", lineHeight: 18 }}>Belum punya akun atau lupa PIN? Hubungi pengurus RT.</Text>
        </View>
      </LayarGradasi>
    );

  return (
    <LayarGradasi>
      <StatusBar style="light" />
      <View style={{ alignItems: "center", gap: 6, marginTop: 8 }}>
        {logo(68)}
        <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", letterSpacing: -0.5, marginTop: 12 }}>Masukkan PIN</Text>
        <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 15 }}>{s.phone}</Text>
      </View>
      <View style={{ marginVertical: 16, gap: 10 }}>
        <PinDots panjang={pin.length} error={err} />
        <Text style={{ color: "#FFB4B4", fontSize: 13, textAlign: "center", minHeight: 18 }}>{err}</Text>
      </View>
      <PinPad value={pin} onChange={(v) => { setPin(v); setErr(""); }} onComplete={selesai} busy={sibuk}
        bio={s.bioAktif} onBio={() => s.masukBio().then((e) => e && setErr(e))} />
      <Pressable onPress={() => Alert.alert("Ganti nomor?", "Aplikasi akan melupakan nomor dan biometrik di HP ini.", [{ text: "Batal" }, { text: "Ganti", onPress: s.lupaAkun }])}
        style={{ alignSelf: "center", paddingVertical: 14, paddingHorizontal: 12, marginTop: 8 }}>
        <Text style={{ color: "rgba(255,255,255,0.85)", fontWeight: "600" }}>Bukan akun saya / ganti nomor</Text>
      </Pressable>
    </LayarGradasi>
  );
}
