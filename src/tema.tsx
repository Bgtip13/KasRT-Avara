import { Fragment, createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";
import { terapkanTema } from "./ui";

export type PrefTema = "sistem" | "terang" | "gelap";
const KUNCI = "kasrt_tema";
const Ctx = createContext<{ pref: PrefTema; mode: "terang" | "gelap"; setPref: (p: PrefTema) => void }>({ pref: "sistem", mode: "terang", setPref: () => {} });
export const useTema = () => useContext(Ctx);

// Warna dibaca dari objek C saat render, jadi ganti tema = isi ulang C lalu pasang ulang layar (key).
export function TemaProvider({ children }: { children: ReactNode }) {
  const sistem = useColorScheme();
  const [pref, setPrefState] = useState<PrefTema>("sistem");
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    (async () => {
      try { const v = await SecureStore.getItemAsync(KUNCI); if (v === "terang" || v === "gelap") setPrefState(v); } catch {}
      setSiap(true);
    })();
  }, []);
  const mode = pref === "sistem" ? (sistem === "dark" ? "gelap" : "terang") : pref;
  terapkanTema(mode);
  const setPref = (p: PrefTema) => {
    setPrefState(p);
    SecureStore.setItemAsync(KUNCI, p).catch(() => {});
  };
  if (!siap) return null;
  return <Ctx.Provider value={{ pref, mode, setPref }}><Fragment key={mode}>{children}</Fragment></Ctx.Provider>;
}
