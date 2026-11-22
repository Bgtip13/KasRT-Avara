import { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, View, useWindowDimensions } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from "react-native-reanimated";
import { C } from "./ui";

// Ukuran & latar HARUS sama dengan konfigurasi splash native di app.json (imageWidth 320 x logo 50% = 160),
// supaya peralihan dari splash native ke animasi ini tidak terlihat loncat. Latar putih, seperti pembuka pada video referensi.
export const BG_SPLASH = "#FFFFFF";
const LOGO = 160;
const GESER = 28;               // logo naik sedikit untuk memberi ruang ke wordmark
const MIN_MS = 2400;            // animasi diputar minimal selama ini
const EXIT_MS = 480;
const NAMA = "KasRT";

function Huruf({ ch, delay }: { ch: string; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }))); }, [delay, p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 18 }] }));
  return <Animated.Text style={[{ fontSize: 34, fontWeight: "800", color: C.ink, letterSpacing: -0.5 }, st]}>{ch}</Animated.Text>;
}

export function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const [minSelesai, setMinSelesai] = useState(false);
  const sudahPergi = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => { onDoneRef.current = onDone; });

  const skala = useSharedValue(1);    // logo "membal"
  const naik = useSharedValue(0);     // logo bergeser naik
  const garis = useSharedValue(0);    // garis diagonal tipis menyapu logo
  const pita1 = useSharedValue(0);    // pita diagonal lebar menyapu layar
  const pita2 = useSharedValue(0);
  const sub = useSharedValue(0);
  const bar = useSharedValue(0);
  const keluar = useSharedValue(0);

  useEffect(() => {
    skala.set(withDelay(200, withSequence(withTiming(1.08, { duration: 280, easing: Easing.out(Easing.cubic) }), withSpring(1, { damping: 8, stiffness: 150 }))));
    garis.set(withDelay(250, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) })));
    pita1.set(withDelay(500, withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) })));
    pita2.set(withDelay(750, withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) })));
    naik.set(withDelay(1500, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) })));
    sub.set(withDelay(1900, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) })));
    bar.set(withDelay(1500, withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.cubic) }), -1, false)));
    const t = setTimeout(() => setMinSelesai(true), MIN_MS);
    return () => clearTimeout(t);
  }, [skala, garis, pita1, pita2, naik, sub, bar]);

  // Selesai bila animasi sudah cukup lama DAN sesi sudah dimuat
  useEffect(() => {
    if (!minSelesai || !ready || sudahPergi.current) return;
    sudahPergi.current = true;
    keluar.set(withTiming(1, { duration: EXIT_MS, easing: Easing.inOut(Easing.cubic) }));
    const t = setTimeout(() => onDoneRef.current(), EXIT_MS + 60);
    return () => clearTimeout(t);
  }, [minSelesai, ready, keluar]);

  const root = useAnimatedStyle(() => ({ opacity: 1 - keluar.get(), transform: [{ scale: 1 + keluar.get() * 0.06 }] }));
  const stage = useAnimatedStyle(() => ({ transform: [{ translateY: -GESER * naik.get() }, { scale: skala.get() * (1 + keluar.get() * 0.1) }] }));
  const PANJANG = Math.max(W, H) * 1.6;
  const garisSt = useAnimatedStyle(() => ({ opacity: Math.sin(Math.PI * garis.get()) * 0.9, transform: [{ rotate: "-38deg" }, { translateX: (garis.get() - 0.5) * PANJANG * 0.5 }] }));
  const pita = (p: number) => { "worklet"; return { opacity: Math.sin(Math.PI * p) * 0.9, transform: [{ rotate: "-38deg" }, { translateX: (p - 0.5) * W * 2.2 }] }; };
  const p1 = useAnimatedStyle(() => pita(pita1.get()));
  const p2 = useAnimatedStyle(() => pita(pita2.get()));
  const subSt = useAnimatedStyle(() => ({ opacity: sub.get(), transform: [{ translateY: (1 - sub.get()) * 10 }] }));
  const barSt = useAnimatedStyle(() => ({ opacity: sub.get(), transform: [{ translateX: -50 + bar.get() * 150 }] }));

  return (
    <Animated.View
      onLayout={() => { SplashScreen.hideAsync().catch(() => {}); }}
      style={[StyleSheet.absoluteFill, { backgroundColor: BG_SPLASH, zIndex: 999 }, root]}>
      {/* pita diagonal translusen yang menyapu layar */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", alignItems: "center", justifyContent: "center" }]}>
        <Animated.View style={[{ position: "absolute", width: PANJANG, height: H * 0.2, backgroundColor: "rgba(147,181,238,0.38)" }, p1]} />
        <Animated.View style={[{ position: "absolute", width: PANJANG, height: H * 0.11, backgroundColor: "rgba(168,150,240,0.32)", top: H * 0.5 }, p2]} />
        <Animated.View style={[{ position: "absolute", width: PANJANG, height: 2, backgroundColor: C.navy }, garisSt]} />
      </View>

      {/* logo di tengah layar (sama persis dengan splash native) */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <Animated.View style={[{ width: LOGO, height: LOGO }, stage]}>
          <Image source={require("../assets/images/logo-mark.png")} style={{ width: LOGO, height: LOGO }} resizeMode="contain" />
        </Animated.View>
      </View>

      {/* wordmark di bawah logo */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <View style={{ alignItems: "center", transform: [{ translateY: LOGO / 2 + 38 }] }}>
          <View style={{ flexDirection: "row" }}>{NAMA.split("").map((ch, i) => <Huruf key={i} ch={ch} delay={1500 + i * 70} />)}</View>
          <Animated.Text style={[{ color: C.primary, fontSize: 13, fontWeight: "700", letterSpacing: 5, marginTop: 2 }, subSt]}>AVARA D&amp;E</Animated.Text>
        </View>
      </View>

      {/* indikator muat */}
      <View pointerEvents="none" style={{ position: "absolute", bottom: Math.max(56, H * 0.09), alignSelf: "center", width: 100, height: 4, borderRadius: 2, backgroundColor: "rgba(37,99,235,0.14)", overflow: "hidden" }}>
        <Animated.View style={[{ width: 50, height: 4, borderRadius: 2, backgroundColor: C.primary }, barSt]} />
      </View>
    </Animated.View>
  );
}
