import { ReactNode, useState } from "react";
import {
  View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, Alert, Modal, Platform, StyleSheet,
  TextInputProps, ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ConvexError } from "convex/values";
import { tglIndo, hariIni, namaBulan, geserBulan } from "./util";

// Palet mengikuti referensi video: navy pekat, kaca (glass) transparan, biru listrik sebagai aksen.
const TERANG = {
  bg: "#EDEFE9", card: "#FFFFFF", solid: "#FFFFFF",
  primary: "#15532E", primaryDark: "#0F3D22", primarySoft: "#E6EFE8",
  accent: "#2F9E6B", violet: "#B8962E",
  ink: "#1F2A22", muted: "#667068",
  line: "#E3E7DF", glass: "rgba(255,255,255,0.78)",
  navy: "#0F3D22", navy2: "#15532E",
  danger: "#DC2626", dangerSoft: "#FEE2E2",
  warn: "#B45309", warnSoft: "#FEF3C7",
  ok: "#15803D", okSoft: "#DCFCE7",
};
const GELAP: typeof TERANG = {
  bg: "#0F1511", card: "#18211B", solid: "#18211B",
  primary: "#28804F", primaryDark: "#86D4A5", primarySoft: "#1E3A2A",
  accent: "#4ADE80", violet: "#E0C26A",
  ink: "#E8EEE9", muted: "#9AA79E",
  line: "#2A362D", glass: "rgba(24,33,27,0.82)",
  navy: "#0A110D", navy2: "#123021",
  danger: "#F87171", dangerSoft: "#3B1D1D",
  warn: "#FBBF24", warnSoft: "#3A2E12",
  ok: "#4ADE80", okSoft: "#14301F",
};
// Palet aktif. Nilainya diganti oleh terapkanTema() lalu seluruh layar dipasang ulang (lihat src/tema.tsx).
export const C = { ...TERANG };
export const terapkanTema = (mode: "terang" | "gelap") => { Object.assign(C, mode === "gelap" ? GELAP : TERANG); };
// Warna segmen/legenda (hijau, oranye, biru, teal, merah, ungu)
export const PALET = ["#2F8F5B", "#F2A33A", "#3B82C4", "#18B6A8", "#E2506A", "#8B6CD6"];
// Kaca transparan di atas latar gelap
export const GLASS: ViewStyle = { backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.24)" };

export type IconName = keyof typeof Ionicons.glyphMap;
const ios = Platform.OS === "ios";
// Bayangan halus: kartu tampak "terangkat" tanpa ramai
const SOFT: ViewStyle = ios ? { shadowColor: "#0F3D22", shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } } : { elevation: 1 };

/* ------------------------------------------------------------------ Latar */

// Lingkaran konsentris bertransparansi rendah sebagai aproksimasi gradasi radial
export function Orb({ size, color, peak = 0.3, layers = 14, style }: { size: number; color: string; peak?: number; layers?: number; style?: any }) {
  const per = peak / layers;
  return (
    <View pointerEvents="none" style={[{ position: "absolute", width: size, height: size }, style]}>
      {Array.from({ length: layers }, (_, i) => {
        const s = size * (1 - i / layers);
        return <View key={i} style={{ position: "absolute", width: s, height: s, borderRadius: s / 2, backgroundColor: color, opacity: per, left: (size - s) / 2, top: (size - s) / 2 }} />;
      })}
    </View>
  );
}

// Gradasi vertikal tanpa pustaka tambahan: tumpukan pita tipis berwarna hasil interpolasi.
// Tanpa `tinggi` pita memakai persen (sedikit tumpang tindih supaya tak ada garis halus); dengan `tinggi` (px) dipakai untuk warna transparan.
export type GradStop = [number, string];
function urai(c: string): [number, number, number, number] {
  if (c.startsWith("rgba")) { const m = (c.match(/[\d.]+/g) ?? []).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; }
  const h = c.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
}
function warnaDi(stops: GradStop[], t: number): string {
  let i = 1;
  while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
  const k = t1 === t0 ? 0 : Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  const a = urai(c0), b = urai(c1);
  const mix = (x: number, y: number) => Math.round(x + (y - x) * k);
  return `rgba(${mix(a[0], b[0])},${mix(a[1], b[1])},${mix(a[2], b[2])},${(a[3] + (b[3] - a[3]) * k).toFixed(3)})`;
}
export function Gradasi({ stops, bands = 40, tinggi, style }: { stops: GradStop[]; bands?: number; tinggi?: number; style?: ViewStyle }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {Array.from({ length: bands }, (_, i) => {
        const pos: ViewStyle = tinggi
          ? { top: (i * tinggi) / bands, height: tinggi / bands }
          : { top: `${(i * 100) / bands}%`, height: `${100 / bands + 0.7}%` };
        return <View key={i} style={[{ position: "absolute", left: 0, right: 0, backgroundColor: warnaDi(stops, (i + 0.5) / bands) }, pos]} />;
      })}
    </View>
  );
}

// Latar kepala layar: navy pekat di atas, memudar ke biru terang tepat di belakang tepi lembar putih
export const GRAD_KEPALA: GradStop[] = [[0, "#06140C"], [0.5, "#0F3D22"], [0.8, "#15532E"], [1, "#5FA37A"]];
// Latar layar sambut/login: teal terang di atas, indigo lalu navy di bawah
export const GRAD_SAMBUT: GradStop[] = [[0, "#B7E4C7"], [0.25, "#7FC8A0"], [0.5, "#2F7A4F"], [0.78, "#0F3D22"], [1, "#06140C"]];

export function KepalaLatar() {
  return (
    <>
      {/* perpanjangan ke atas supaya tarikan berlebih (overscroll) tetap gelap */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: -1400, height: 1400, backgroundColor: "#06140C" }} />
      <Gradasi stops={GRAD_KEPALA} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        <Orb size={380} color="#3FA56B" peak={0.22} layers={10} style={{ right: -150, bottom: -170 }} />
        <Orb size={300} color="#B8962E" peak={0.16} layers={10} style={{ left: -140, top: -60 }} />
      </View>
    </>
  );
}

// Layar penuh bergradasi (login, PIN) dengan isi yang bisa digulir
export function LayarGradasi({ children, rata = "tengah" }: { children: ReactNode; rata?: "tengah" | "bawah" }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.navy }}>
      <Gradasi stops={GRAD_SAMBUT} bands={48} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        <Orb size={520} color="#FFFFFF" peak={0.34} layers={12} style={{ alignSelf: "center", top: -240 }} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ flexGrow: 1, paddingTop: ins.top + 24, paddingBottom: ins.bottom + 24, paddingHorizontal: 24, justifyContent: rata === "bawah" ? "space-between" : "flex-start" }}>
        {children}
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ Layar & teks */

export const TAB_PAD = 118; // ruang untuk bilah tab kaca yang melayang di bawah
export function useTabPad() { const ins = useSafeAreaInsets(); return TAB_PAD + Math.max(0, ins.bottom - 8); }

export function Screen({ children, scroll = true, tab, plain, title, sub, hero, right }: {
  children: ReactNode; scroll?: boolean;
  tab?: boolean;    // layar di dalam tab: kepala gelap + lembar putih yang naik menutupinya
  plain?: boolean;  // tanpa header sistem
  title?: string; sub?: string; edges?: any;
  hero?: ReactNode; // isi kepala tambahan (saldo, tombol cepat) untuk beranda
  right?: ReactNode;
}) {
  const ins = useSafeAreaInsets();
  const pad = useTabPad();

  if (tab) {
    const kepala = (
      <View>
        <KepalaLatar />
        <View style={{ paddingTop: ins.top + 14, paddingHorizontal: 20, paddingBottom: 46, gap: 16 }}>
          {!!title && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={28} b c="#fff" s={{ letterSpacing: -0.5 }}>{title}</T>
                {!!sub && <T c="rgba(255,255,255,0.72)" size={14}>{sub}</T>}
              </View>
              {right}
            </View>
          )}
          {hero}
        </View>
      </View>
    );
    const lembar: ViewStyle = { backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -28, paddingHorizontal: 16, paddingTop: 22, gap: 12 };
    return scroll ? (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ flexGrow: 1 }}>
          {kepala}
          <View style={[lembar, { flexGrow: 1, paddingBottom: pad }]}>{children}</View>
        </ScrollView>
      </View>
    ) : (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        {kepala}
        <View style={[lembar, { flex: 1 }]}>{children}</View>
      </View>
    );
  }

  const top = plain ? ins.top + 20 : 18;
  const bottom = ins.bottom + 32;
  const isi = scroll ? (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: top, paddingBottom: bottom, gap: 12 }}>
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: top, paddingBottom: bottom, gap: 12 }}>{children}</View>
  );
  if (plain) return <View style={{ flex: 1, backgroundColor: C.bg }}>{isi}</View>;
  // Layar di dalam Stack: header navy dari sistem, isi di lembar putih dengan sudut membulat
  return (
    <View style={{ flex: 1, backgroundColor: C.navy }}>
      <View style={{ flex: 1, backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden" }}>{isi}</View>
    </View>
  );
}

export const T = ({ children, b, s, c, size, lines }: { children?: ReactNode; b?: boolean; s?: any; c?: string; size?: number; lines?: number }) => (
  <Text numberOfLines={lines} style={[{ color: c ?? C.ink, fontSize: size ?? 15, fontWeight: b ? "700" : "400" }, s]}>{children}</Text>
);

// Judul bagian: tebal, tanpa huruf kapital semua; tautan kecil opsional di kanan ("Lihat semua")
export const Judul = ({ children, aksi, onAksi }: { children: ReactNode; aksi?: string; onAksi?: () => void }) => (
  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6, marginHorizontal: 4 }}>
    <Text style={{ color: C.ink, fontSize: 19, fontWeight: "800", letterSpacing: -0.3 }}>{children}</Text>
    {!!aksi && <Pressable onPress={onAksi} hitSlop={10}><Text style={{ color: C.primary, fontSize: 13, fontWeight: "700" }}>{aksi}</Text></Pressable>}
  </View>
);

/* ------------------------------------------------------------------ Kartu */

export const Card = ({ children, s, onPress }: { children: ReactNode; s?: ViewStyle; onPress?: () => void }) => {
  const st: ViewStyle = { backgroundColor: C.card, borderRadius: 22, padding: 16, gap: 4, borderWidth: 1, borderColor: C.line, ...SOFT, ...s };
  return onPress
    ? <Pressable onPress={onPress} style={({ pressed }) => [st, pressed && { opacity: 0.88 }]}>{children}</Pressable>
    : <View style={st}>{children}</View>;
};

// Kartu utama berwarna (dipertahankan untuk layar lain)
export const Hero = ({ children, s }: { children: ReactNode; s?: ViewStyle }) => (
  <View style={{ backgroundColor: C.navy2, borderRadius: 26, padding: 20, gap: 4, overflow: "hidden", ...(ios ? { shadowColor: C.primary, shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } } : { elevation: 3 }), ...s }}>
    <View pointerEvents="none" style={{ position: "absolute", width: 240, height: 240, borderRadius: 120, backgroundColor: "#3FA56B", opacity: 0.3, top: -110, right: -70 }} />
    <View pointerEvents="none" style={{ position: "absolute", width: 200, height: 200, borderRadius: 100, backgroundColor: "#B8962E", opacity: 0.3, bottom: -120, left: -60 }} />
    {children}
  </View>
);

// Kotak ikon membulat (avatar transaksi, ikon menu)
export function IkonKotak({ ikon, warna = C.primaryDark, bg = C.primarySoft, size = 44 }: { ikon: IconName; warna?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={ikon} size={size * 0.48} color={warna} />
    </View>
  );
}

// Tombol bulat kaca di atas latar gelap (lonceng, keluar, dsb.) dengan lencana angka opsional
export function TombolKaca({ ikon, onPress, badge = 0, label }: { ikon: IconName; onPress: () => void; badge?: number; label: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 }, GLASS]}>
      <Ionicons name={ikon} size={21} color="#fff" />
      {badge > 0 && <View style={{ position: "absolute", top: 2, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}><Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{badge > 9 ? "9+" : badge}</Text></View>}
    </Pressable>
  );
}

// Kapsul sapaan di kepala gelap (pengganti kolom pencarian pada video referensi)
export function Sapaan({ nama, ket, kanan }: { nama: string; ket?: string; kanan?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={[{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 52, borderRadius: 26, paddingLeft: 6, paddingRight: 16 }, GLASS]}>
        <Avatar nama={nama} size={40} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>Halo, {(nama || "").split(" ")[0]}</Text>
          {!!ket && <Text numberOfLines={1} style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>{ket}</Text>}
        </View>
      </View>
      {kanan}
    </View>
  );
}

// Ubin aksi cepat di kepala gelap: ikon dalam kotak navy + label kecil
export function UbinAksi({ items }: { items: { label: string; ikon: IconName; onPress: () => void }[] }) {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {items.map((x) => (
        <Pressable key={x.label} onPress={x.onPress} accessibilityRole="button" accessibilityLabel={x.label}
          style={({ pressed }) => ({ flex: 1, height: 86, borderRadius: 20, padding: 11, justifyContent: "space-between", backgroundColor: "rgba(255,255,255,0.9)", borderWidth: 1, borderColor: "rgba(255,255,255,0.95)", opacity: pressed ? 0.85 : 1 })}>
          <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: C.navy, alignItems: "center", justifyContent: "center" }}><Ionicons name={x.ikon} size={15} color="#fff" /></View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: C.navy, fontSize: 11, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase" }}>{x.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// Bilah segmen berwarna (ringkasan proporsi) + legenda dua kolom
export function BarSegmen({ data }: { data: { label: string; nilai: number; warna: string; teks?: string }[] }) {
  const total = data.reduce((a, x) => a + Math.max(0, x.nilai), 0);
  return (
    <View style={{ gap: 12, marginTop: 6 }}>
      <View style={{ flexDirection: "row", height: 7, borderRadius: 4, overflow: "hidden", backgroundColor: C.line, gap: 2 }}>
        {total > 0 && data.filter((x) => x.nilai > 0).map((x) => <View key={x.label} style={{ flex: x.nilai, backgroundColor: x.warna }} />)}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 6 }}>
        {data.map((x) => (
          <View key={x.label} style={{ width: "50%", flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x.warna }} />
            <Text numberOfLines={1} style={{ flexShrink: 1, color: C.muted, fontSize: 12 }}>{x.label} <Text style={{ color: C.ink, fontWeight: "700" }}>{x.teks ?? ""}</Text></Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// Kelompok transaksi per tanggal: judul tanggal + subtotal di luar, baris-baris di dalam satu kartu putih
export function labelTanggal(s: string) {
  const h = hariIni();
  if (s === h) return "Hari ini";
  const k = new Date(); k.setDate(k.getDate() - 1);
  const kemarin = `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, "0")}-${String(k.getDate()).padStart(2, "0")}`;
  return s === kemarin ? "Kemarin" : tglIndo(s);
}
export function kelompokTgl<X extends { tanggal: string }>(rows: X[]): { tanggal: string; rows: X[] }[] {
  const out: { tanggal: string; rows: X[] }[] = [];
  for (const x of rows) {
    const g = out[out.length - 1];
    if (g && g.tanggal === x.tanggal) g.rows.push(x); else out.push({ tanggal: x.tanggal, rows: [x] });
  }
  return out;
}
// Kelompok per bulan (urut terbaru): untuk riwayat panjang agar mudah dibaca per bulan dan tahun
export function kelompokBulan<X extends { tanggal: string }>(rows: X[]): { bulan: string; rows: X[] }[] {
  const out: { bulan: string; rows: X[] }[] = [];
  for (const x of rows) {
    const b = x.tanggal.slice(0, 7);
    const g = out[out.length - 1];
    if (g && g.bulan === b) g.rows.push(x); else out.push({ bulan: b, rows: [x] });
  }
  return out;
}
export function KelompokBulan({ bulan, jumlah, total, children }: { bulan: string; jumlah: number; total?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginHorizontal: 6 }}>
        <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16 }}>{namaBulan(bulan).replace(/\s*\d{4}$/, "")}</Text>
        <Text style={{ color: C.muted, fontWeight: "600", fontSize: 13 }}>{jumlah} catatan{total ? ` · ${total}` : ""}</Text>
      </View>
      {children}
    </View>
  );
}
export function Kelompok({ tanggal, total, children }: { tanggal: string; total?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginHorizontal: 6 }}>
        <Text style={{ color: C.ink, fontWeight: "700", fontSize: 14 }}>{labelTanggal(tanggal)}</Text>
        {!!total && <Text style={{ color: C.muted, fontWeight: "600", fontSize: 13 }}>{total}</Text>}
      </View>
      {children}
    </View>
  );
}

// Satu baris transaksi: kotak ikon, judul + keterangan, nilai + keterangan kanan
export function BarisTrx({ ikon = "arrow-down", warna, bg, judul, sub, nilai, subKanan, warnaNilai, redup }: {
  ikon?: IconName; warna?: string; bg?: string; judul: string; sub?: string; nilai: string; subKanan?: string; warnaNilai?: string; redup?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: redup ? 0.55 : 1 }}>
      <IkonKotak ikon={ikon} warna={warna} bg={bg} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={{ color: C.ink, fontWeight: "700", fontSize: 15 }}>{judul}</Text>
        {!!sub && <Text numberOfLines={1} style={{ color: C.muted, fontSize: 12 }}>{sub}</Text>}
      </View>
      <View style={{ alignItems: "flex-end", gap: 1 }}>
        <Text style={{ color: warnaNilai ?? C.ink, fontWeight: "800", fontSize: 15 }}>{nilai}</Text>
        {!!subKanan && <Text style={{ color: C.muted, fontSize: 11 }}>{subKanan}</Text>}
      </View>
    </View>
  );
}

export function Badge({ label, tone = "info" }: { label: string; tone?: "info" | "danger" | "muted" | "warn" }) {
  const bg = tone === "danger" ? C.dangerSoft : tone === "muted" ? "rgba(95,111,146,0.14)" : tone === "warn" ? C.warnSoft : C.primarySoft;
  const fg = tone === "danger" ? C.danger : tone === "muted" ? C.muted : tone === "warn" ? C.warn : C.primaryDark;
  return <View style={{ alignSelf: "flex-start", backgroundColor: bg, paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999 }}><Text style={{ color: fg, fontSize: 12, fontWeight: "700" }}>{label}</Text></View>;
}

// Baris "label ........ nilai" untuk rincian
export const Info = ({ label, value, b }: { label: string; value: ReactNode; b?: boolean }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
    <T size={13} c={C.muted}>{label}</T>
    <T size={13} b={b} s={{ flexShrink: 1, textAlign: "right" }}>{value}</T>
  </View>
);

/* ------------------------------------------------------------------ Tombol, isian, chip */

export function Btn({ label, onPress, kind = "primary", disabled, loading, s, icon, small }: {
  label: string; onPress: () => void; kind?: "primary" | "ghost" | "danger" | "soft" | "terang" | "kaca"; disabled?: boolean; loading?: boolean; s?: ViewStyle; icon?: IconName; small?: boolean;
}) {
  const bg = kind === "primary" ? C.primary : kind === "danger" ? C.danger : kind === "soft" ? C.primarySoft : kind === "terang" ? "#FFFFFF" : kind === "kaca" ? "rgba(255,255,255,0.14)" : C.solid;
  const fg = kind === "ghost" || kind === "soft" ? C.primaryDark : kind === "terang" ? C.navy : "#fff";
  const glow: ViewStyle = kind === "primary" || kind === "danger" ? (ios ? { shadowColor: kind === "danger" ? C.danger : C.primary, shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } } : { elevation: 2 }) : {};
  const garis = kind === "ghost" ? { borderWidth: 1.5, borderColor: C.primary + "4D" } : kind === "kaca" ? { borderWidth: 1, borderColor: "rgba(255,255,255,0.26)" } : { borderWidth: 0 };
  return (
    <Pressable onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [{ backgroundColor: bg, borderRadius: 999, paddingVertical: small ? 10 : 15, paddingHorizontal: small ? 14 : 20, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : pressed ? 0.88 : 1 }, garis, glow, s]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          {!!icon && <Ionicons name={icon} size={small ? 16 : 18} color={fg} />}
          <Text style={{ color: fg, fontWeight: "700", fontSize: small ? 13 : 15 }}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({ label, ...p }: { label: string } & TextInputProps) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600", marginLeft: 2 }}>{label}</Text>}
      <TextInput placeholderTextColor={C.muted} {...p}
        onFocus={(e) => { setFokus(true); p.onFocus?.(e); }}
        onBlur={(e) => { setFokus(false); p.onBlur?.(e); }}
        style={[{ backgroundColor: C.solid, borderWidth: fokus ? 1.5 : 1, borderColor: fokus ? C.primary : C.line, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13, fontSize: 16, color: C.ink }, p.multiline ? { minHeight: 110, textAlignVertical: "top" } : null, p.style]} />
    </View>
  );
}

// Kolom pencarian satu baris: ikon kaca pembesar + tombol hapus. Tanpa label supaya tidak menumpuk dengan elemen lain.
export function SearchBar({ value, onChangeText, placeholder = "Cari…", s, autoFocus }: { value: string; onChangeText: (t: string) => void; placeholder?: string; s?: ViewStyle; autoFocus?: boolean }) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", backgroundColor: C.solid, borderRadius: 999, borderWidth: fokus ? 1.5 : 1, borderColor: fokus ? C.primary : C.line, paddingHorizontal: 16, height: 48, gap: 8 }, s]}>
      <Ionicons name="search" size={18} color={C.muted} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.muted} autoFocus={autoFocus}
        onFocus={() => setFokus(true)} onBlur={() => setFokus(false)} returnKeyType="search" autoCorrect={false} autoCapitalize="none"
        style={{ flex: 1, fontSize: 15, color: C.ink, paddingVertical: 0 }} />
      {value.length > 0 && <Pressable onPress={() => onChangeText("")} hitSlop={10}><Ionicons name="close-circle" size={18} color={C.muted} /></Pressable>}
    </View>
  );
}

// Hasil pencarian dalam satu kotak berbaris (bukan kartu-kartu bertumpuk)
export function PilihList({ items, onPick, kosong }: { items: { key: string; judul: string; sub?: string }[]; onPick: (key: string) => void; kosong?: string }) {
  return (
    <View style={{ backgroundColor: C.solid, borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: "hidden" }}>
      {items.length === 0 && !!kosong && <Text style={{ color: C.muted, fontSize: 13, padding: 14 }}>{kosong}</Text>}
      {items.map((x, i) => (
        <Pressable key={x.key} onPress={() => onPick(x.key)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: pressed ? C.primarySoft : C.solid, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: C.line })}>
          <Avatar nama={x.judul} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.ink, fontWeight: "600", fontSize: 15 }}>{x.judul}</Text>
            {!!x.sub && <Text style={{ color: C.muted, fontSize: 12 }}>{x.sub}</Text>}
          </View>
          <Ionicons name="chevron-forward" size={16} color={C.muted} />
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ label, aktif, onPress }: { label: string; aktif?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999, backgroundColor: aktif ? C.navy2 : C.solid, borderWidth: 1, borderColor: aktif ? C.navy2 : C.line, opacity: pressed ? 0.85 : 1 })}>
      <Text style={{ color: aktif ? "#fff" : C.ink, fontWeight: "600", fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}
export const Chips = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
export const Kosong = ({ teks, ikon = "file-tray-outline" }: { teks: string; ikon?: IconName }) => (
  <View style={{ alignItems: "center", gap: 10, paddingVertical: 32, paddingHorizontal: 16 }}>
    <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.primarySoft, alignItems: "center", justifyContent: "center" }}><Ionicons name={ikon} size={26} color={C.primaryDark} /></View>
    <Text style={{ color: C.muted, textAlign: "center", lineHeight: 21 }}>{teks}</Text>
  </View>
);
export const Tunggu = () => <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />;

// Pilihan bagian layar (2-3 opsi sejajar). Hanya satu bagian tampil sekaligus, supaya layar tidak panjang.
export function Segmen<K extends string>({ items, value, onChange }: { items: { key: K; label: string; icon?: IconName }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: "rgba(95,111,146,0.12)", borderRadius: 20, padding: 4, gap: 4 }}>
      {items.map((it) => {
        const aktif = it.key === value;
        return (
          <Pressable key={it.key} onPress={() => onChange(it.key)}
            style={[{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16, backgroundColor: aktif ? C.solid : "transparent" }, aktif ? SOFT : null]}>
            {!!it.icon && <Ionicons name={it.icon} size={20} color={aktif ? C.primaryDark : C.muted} />}
            <Text style={{ textAlign: "center", fontSize: 12, fontWeight: "700", color: aktif ? C.primaryDark : C.muted }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ Aksi pada catatan (Edit / Cetak / Hapus) */

export type AksiItem = { label: string; icon: IconName; onPress: () => void; tone?: "danger"; hide?: boolean };
export function AksiBar({ items }: { items: AksiItem[] }) {
  const tampil = items.filter((x) => !x.hide);
  if (tampil.length === 0) return null;
  return (
    <View style={{ flexDirection: "row", marginTop: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 4 }}>
      {tampil.map((x, i) => {
        const warna = x.tone === "danger" ? C.danger : C.primaryDark;
        return (
          <Pressable key={i} onPress={x.onPress} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 9, borderRadius: 10, backgroundColor: pressed ? C.primarySoft : "transparent" })}>
            <Ionicons name={x.icon} size={16} color={warna} />
            <Text style={{ color: warna, fontWeight: "600", fontSize: 13 }}>{x.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type SheetItem = { label: string; ket?: string; icon?: IconName; tone?: "danger"; onPress: () => void };
// Menu pilihan dari bawah layar (tidak dibatasi 3 tombol seperti Alert di Android)
export function Sheet({ tampil, judul, sub, items, onTutup }: { tampil: boolean; judul?: string; sub?: string; items: SheetItem[]; onTutup: () => void }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={tampil} transparent animationType="fade" onRequestClose={onTutup} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable onPress={onTutup} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(7,11,31,0.55)" }]} />
        <View style={{ backgroundColor: C.solid, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 10, paddingHorizontal: 16, paddingBottom: ins.bottom + 16, gap: 2 }}>
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 10 }} />
          {!!judul && <T b size={17}>{judul}</T>}
          {!!sub && <T size={13} c={C.muted}>{sub}</T>}
          <View style={{ height: 6 }} />
          {items.map((it, i) => {
            const warna = it.tone === "danger" ? C.danger : C.ink;
            return (
              <Pressable key={i} onPress={() => { onTutup(); setTimeout(it.onPress, 300); }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 14, backgroundColor: pressed ? C.primarySoft : "transparent" })}>
                {!!it.icon && <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: it.tone === "danger" ? C.dangerSoft : C.primarySoft, alignItems: "center", justifyContent: "center" }}><Ionicons name={it.icon} size={19} color={it.tone === "danger" ? C.danger : C.primaryDark} /></View>}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: warna, fontWeight: "600", fontSize: 15 }}>{it.label}</Text>
                  {!!it.ket && <Text style={{ color: C.muted, fontSize: 12, marginTop: 1 }}>{it.ket}</Text>}
                </View>
              </Pressable>
            );
          })}
          <Btn kind="ghost" label="Tutup" onPress={onTutup} s={{ marginTop: 8 }} />
        </View>
      </View>
    </Modal>
  );
}

// Dialog konfirmasi dua tombol
export function konfirmasi(judul: string, pesan: string | undefined, labelOk: string, onOk: () => void, bahaya = true) {
  Alert.alert(judul, pesan, [{ text: "Batal", style: "cancel" }, { text: labelOk, style: bahaya ? "destructive" : "default", onPress: onOk }]);
}

/* ------------------------------------------------------------------ Util */

export function pesanError(e: any) {
  if (e instanceof ConvexError) return String(e.data);
  return "Terjadi kesalahan. Periksa koneksi internet lalu coba lagi.";
}
export async function jalankan<R>(fn: () => Promise<R>): Promise<R | undefined> {
  try { return await fn(); } catch (e) { Alert.alert("Gagal", pesanError(e)); }
}

function ModalKotak({ tampil, onBatal, children }: { tampil: boolean; onBatal: () => void; children: ReactNode }) {
  return (
    <Modal visible={tampil} transparent animationType="fade" onRequestClose={onBatal}>
      <View style={{ flex: 1, backgroundColor: "rgba(15,27,61,0.5)", justifyContent: "center", padding: 24 }}>
        <View style={{ backgroundColor: C.solid, borderRadius: 24, padding: 20, gap: 14 }}>{children}</View>
      </View>
    </Modal>
  );
}

export function AlasanModal({ tampil, judul, onBatal, onOk, labelOk = "Batalkan data", label = "Alasan (tercatat di log)" }: { tampil: boolean; judul: string; onBatal: () => void; onOk: (alasan: string) => void; labelOk?: string; label?: string }) {
  const [a, setA] = useState("");
  return (
    <ModalKotak tampil={tampil} onBatal={onBatal}>
      <T b size={18}>{judul}</T>
      <Field label={label} value={a} onChangeText={setA} autoFocus />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn kind="ghost" label="Batal" onPress={() => { setA(""); onBatal(); }} s={{ flex: 1 }} />
        <Btn kind="danger" label={labelOk} disabled={!a.trim()} onPress={() => { const x = a; setA(""); onOk(x); }} s={{ flex: 1 }} />
      </View>
    </ModalKotak>
  );
}

// Isian satu baris (mis. ubah nama)
export function IsianModal({ tampil, judul, label, awal, labelOk = "Simpan", onBatal, onOk }: { tampil: boolean; judul: string; label: string; awal: string; labelOk?: string; onBatal: () => void; onOk: (nilai: string) => void }) {
  const [a, setA] = useState(awal);
  // Isi ulang nilai awal setiap kali modal dibuka (disesuaikan saat render, bukan lewat effect)
  const [tampilSblm, setTampilSblm] = useState(tampil);
  if (tampil !== tampilSblm) { setTampilSblm(tampil); if (tampil) setA(awal); }
  return (
    <ModalKotak tampil={tampil} onBatal={onBatal}>
      <T b size={18}>{judul}</T>
      <Field label={label} value={a} onChangeText={setA} autoFocus />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn kind="ghost" label="Batal" onPress={onBatal} s={{ flex: 1 }} />
        <Btn label={labelOk} disabled={!a.trim()} onPress={() => onOk(a.trim())} s={{ flex: 1 }} />
      </View>
    </ModalKotak>
  );
}

// Isian tanggal: tampil seperti kolom isian, tapi mengetuknya membuka kalender sendiri (bukan ketik manual). Nilai tetap "YYYY-MM-DD".
export function FieldTanggal({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [buka, setBuka] = useState(false);
  const ada = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600", marginLeft: 2 }}>{label}</Text>}
      <Pressable onPress={() => setBuka(true)} accessibilityRole="button" accessibilityLabel={`${label}, ${ada ? tglIndo(value) : "belum dipilih"}. Ketuk untuk membuka kalender`}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.solid, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ flex: 1, fontSize: 16, color: ada ? C.ink : C.muted }}>{ada ? tglIndo(value) : "Pilih tanggal"}</Text>
        <Ionicons name="calendar-outline" size={20} color={C.primaryDark} />
      </Pressable>
      <KalenderModal tampil={buka} awal={value} onBatal={() => setBuka(false)} onPilih={(t) => { setBuka(false); onChange(t); }} />
    </View>
  );
}

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
function NavKal({ ikon, onPress, label }: { ikon: IconName; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? C.primarySoft : "transparent" })}>
      <Ionicons name={ikon} size={20} color={C.primaryDark} />
    </Pressable>
  );
}
function KalenderModal({ tampil, awal, onBatal, onPilih }: { tampil: boolean; awal: string; onBatal: () => void; onPilih: (t: string) => void }) {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(awal);
  const [bln, setBln] = useState((valid ? awal : hariIni()).slice(0, 7));
  // Setiap kali dibuka, kembali ke bulan tanggal yang sedang dipilih (disesuaikan saat render, bukan lewat effect)
  const [tampilSblm, setTampilSblm] = useState(tampil);
  if (tampil !== tampilSblm) { setTampilSblm(tampil); if (tampil) setBln((valid ? awal : hariIni()).slice(0, 7)); }

  const [y, m] = bln.split("-").map(Number);
  const geser = (n: number) => setBln(geserBulan(bln, n));
  const kosongAwal = (new Date(y, m - 1, 1).getDay() + 6) % 7; // minggu dimulai Senin
  const sel: (number | null)[] = [...Array<null>(kosongAwal).fill(null), ...Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => i + 1)];
  while (sel.length % 7) sel.push(null);
  const minggu: (number | null)[][] = [];
  for (let i = 0; i < sel.length; i += 7) minggu.push(sel.slice(i, i + 7));
  const ymd = (d: number) => `${bln}-${String(d).padStart(2, "0")}`;
  const hari = hariIni();
  return (
    <ModalKotak tampil={tampil} onBatal={onBatal}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <NavKal ikon="play-back" onPress={() => geser(-12)} label="Tahun sebelumnya" />
        <NavKal ikon="chevron-back" onPress={() => geser(-1)} label="Bulan sebelumnya" />
        <Text style={{ flex: 1, textAlign: "center", color: C.ink, fontWeight: "700", fontSize: 16 }}>{namaBulan(bln)}</Text>
        <NavKal ikon="chevron-forward" onPress={() => geser(1)} label="Bulan berikutnya" />
        <NavKal ikon="play-forward" onPress={() => geser(12)} label="Tahun berikutnya" />
      </View>
      <View>
        <View style={{ flexDirection: "row" }}>
          {HARI.map((h, i) => <Text key={h} style={{ flex: 1, textAlign: "center", color: i === 6 ? C.danger : C.muted, fontSize: 12, fontWeight: "700", paddingBottom: 6 }}>{h}</Text>)}
        </View>
        {minggu.map((mg, wi) => (
          <View key={wi} style={{ flexDirection: "row" }}>
            {mg.map((d, di) => {
              if (d === null) return <View key={di} style={{ flex: 1, aspectRatio: 1 }} />;
              const t = ymd(d), dipilih = t === awal, ini = t === hari;
              return (
                <Pressable key={di} onPress={() => onPilih(t)} accessibilityRole="button" accessibilityLabel={tglIndo(t)}
                  style={{ flex: 1, aspectRatio: 1, padding: 2 }}>
                  {({ pressed }) => (
                    <View style={{ flex: 1, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: dipilih ? C.primary : pressed ? C.primarySoft : "transparent", borderWidth: ini && !dipilih ? 1.5 : 0, borderColor: C.primary }}>
                      <Text style={{ fontSize: 15, fontWeight: dipilih || ini ? "700" : "400", color: dipilih ? "#fff" : di === 6 ? C.danger : C.ink }}>{d}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn kind="ghost" label="Batal" onPress={onBatal} s={{ flex: 1 }} />
        <Btn kind="soft" label="Hari ini" onPress={() => onPilih(hari)} s={{ flex: 1 }} />
      </View>
    </ModalKotak>
  );
}

// Lingkaran inisial nama
export function Avatar({ nama, size = 42 }: { nama: string; size?: number }) {
  const huruf = (nama || "?").trim().charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.primarySoft, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: C.primaryDark, fontWeight: "800", fontSize: size * 0.42 }}>{huruf}</Text>
    </View>
  );
}
