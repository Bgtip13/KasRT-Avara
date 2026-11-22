import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSesi } from "../../src/session";
import { C, Gradasi, Sheet } from "../../src/ui";

const web = Platform.OS === "web";
const IKON: Record<string, [any, any]> = {
  index: ["home", "home-outline"],
  warga: ["people", "people-outline"],
  transaksi: ["receipt", "receipt-outline"],
  event: ["calendar", "calendar-outline"],
  lainnya: ["apps", "apps-outline"],
};
// Kaca: transparan putih + blur (blur hanya di web; di HP cukup transparansi tinggi)
const KACA: any = {
  backgroundColor: "rgba(255,255,255,0.82)", borderWidth: 1, borderColor: "rgba(255,255,255,0.95)",
  ...(Platform.OS === "ios" ? { shadowColor: "#1E3A8A", shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } } : { elevation: 8 }),
  ...(web ? { backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)" } : null),
};

// Bilah tab kaca yang melayang: pil berisi tab + tombol bulat aksi cepat di kanan (seperti pada video referensi)
function BilahTab({ state, descriptors, navigation }: any) {
  const ins = useSafeAreaInsets();
  const r = useRouter();
  const { user } = useSesi();
  const [menu, setMenu] = useState(false);
  const role = user?.role;
  const warga = role === "warga";
  const bisaCatat = role === "admin" || role === "petugas";
  const rute = state.routes.filter((x: any) => !(warga && x.name === "warga"));
  const bawah = Math.max(ins.bottom, 12);

  return (
    <>
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 150 + bawah }}>
        <Gradasi tinggi={150 + bawah} bands={30} stops={[[0, "rgba(206,222,250,0)"], [1, "rgba(206,222,250,0.96)"]]} />
      </View>
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: bawah, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 }}>
        <View style={[{ flex: 1, flexDirection: "row", borderRadius: 34, padding: 5 }, KACA]}>
          {rute.map((route: any) => {
            const fokus = state.routes[state.index]?.key === route.key;
            const opsi = descriptors[route.key]?.options ?? {};
            const [aktif, mati] = IKON[route.name] ?? ["ellipse", "ellipse-outline"];
            const label = typeof opsi.title === "string" ? opsi.title : route.name;
            const tekan = () => {
              const e = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!fokus && !e.defaultPrevented) navigation.navigate(route.name, route.params);
            };
            return (
              <Pressable key={route.key} onPress={tekan} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: fokus }}
                style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 8, borderRadius: 28, backgroundColor: fokus ? "rgba(37,99,235,0.13)" : "transparent" }}>
                <Ionicons name={fokus ? aktif : mati} size={21} color={fokus ? C.primary : "#1B2447"} />
                <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: fokus ? "800" : "600", color: fokus ? C.primary : "#1B2447" }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {(bisaCatat || warga) && (
          <Pressable onPress={() => (warga ? r.push("/bayar-qris" as any) : setMenu(true))} accessibilityRole="button" accessibilityLabel={warga ? "Bayar dengan QRIS" : "Catat baru"}
            style={({ pressed }) => [{ width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 }, KACA]}>
            <Ionicons name={warga ? "qr-code-outline" : "add"} size={warga ? 26 : 32} color={C.navy} />
          </Pressable>
        )}
      </View>
      <Sheet tampil={menu} judul="Catat baru" onTutup={() => setMenu(false)} items={[
        { label: "Catat pembayaran", ket: "Iuran masuk dari warga", icon: "arrow-down-circle-outline", onPress: () => r.push("/bayar" as any) },
        { label: "Catat pengeluaran", ket: "Biaya yang dikeluarkan kas", icon: "arrow-up-circle-outline", onPress: () => r.push("/pengeluaran-form" as any) },
      ]} />
    </>
  );
}

export default function TabsLayout() {
  const { user } = useSesi();
  const warga = user?.role === "warga";
  return (
    <Tabs tabBar={(p: any) => <BilahTab {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: "Beranda" }} />
      <Tabs.Screen name="warga" options={{ title: "Warga", href: warga ? null : undefined }} />
      <Tabs.Screen name="transaksi" options={{ title: warga ? "Riwayat" : "Transaksi" }} />
      <Tabs.Screen name="event" options={{ title: "Acara" }} />
      <Tabs.Screen name="lainnya" options={{ title: warga ? "Akun" : "Lainnya" }} />
    </Tabs>
  );
}
