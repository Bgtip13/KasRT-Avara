import { useState } from "react";
import { KartuPengumuman, KartuLayanan } from "../../src/pengumuman-kartu";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSesi, useQ, NAMA_ROLE } from "../../src/session";
import { api } from "../../convex/_generated/api";
import { Screen, T, Card, Judul, Sapaan, BarSegmen, BarisTrx, Kelompok, IkonKotak, TombolKaca, UbinAksi, Tunggu, Kosong, C, PALET, kelompokTgl } from "../../src/ui";
import { rp, tglIndo, namaBulan } from "../../src/util";
import { BerandaWarga } from "../../src/warga-views";

export default function Beranda() {
  const { user } = useSesi();
  return user?.role === "warga" ? <BerandaWarga /> : <BerandaStaf />;
}

function BerandaStaf() {
  const { user } = useSesi();
  const r = useRouter();
  const d = useQ(api.laporan.dashboard);
  const bayar = useQ(api.transaksi.daftarBayar, {});
  const menunggu = useQ(api.pengajuan.jumlahMenunggu) ?? 0;
  const [pilih, setPilih] = useState("semua");
  const role = user?.role;
  const bisaCatat = role === "admin" || role === "petugas";
  const go = (p: string) => () => r.push(p as any);
  const nav = (p: string) => () => r.navigate(p as any);

  const aksi = bisaCatat
    ? [{ label: "Catat bayar", ikon: "add" as const, onPress: go("/bayar") }, { label: "Pengeluaran", ikon: "arrow-up" as const, onPress: go("/pengeluaran-form") }, { label: "Laporan", ikon: "document-text-outline" as const, onPress: go("/laporan") }, { label: "Warga", ikon: "people-outline" as const, onPress: nav("/warga") }]
    : [{ label: "Laporan", ikon: "document-text-outline" as const, onPress: go("/laporan") }, { label: "Warga", ikon: "people-outline" as const, onPress: nav("/warga") }, { label: "Transaksi", ikon: "receipt-outline" as const, onPress: nav("/transaksi") }, { label: "Acara", ikon: "calendar-outline" as const, onPress: nav("/event") }];

  const kasList: any[] = d?.kas ?? [];
  const terpilih = kasList.find((k) => k._id === pilih);
  const saldo = terpilih ? terpilih.saldo : d?.totalSaldo ?? 0;

  const hero = (
    <View style={{ gap: 18 }}>
      <Sapaan nama={user?.nama ?? ""} ket={role ? NAMA_ROLE[role] : undefined}
        kanan={<TombolKaca ikon="notifications-outline" label="Pembayaran QRIS menunggu konfirmasi" badge={menunggu} onPress={go("/konfirmasi")} />} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 22, paddingRight: 8 }}>
        {[{ _id: "semua", nama: "Semua kas", saldo: d?.totalSaldo ?? 0 }, ...kasList].map((k) => {
          const aktif = k._id === pilih;
          return (
            <Pressable key={k._id} onPress={() => setPilih(k._id)} accessibilityRole="button" accessibilityState={{ selected: aktif }} style={{ gap: 4 }}>
              <Text style={{ color: aktif ? "#fff" : "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: "600" }}>{k.nama}</Text>
              <Text style={{ color: aktif ? "#fff" : "rgba(255,255,255,0.6)", fontSize: 13, fontWeight: "800" }}>{rp(k.saldo)}</Text>
              <View style={{ height: 2, borderRadius: 1, backgroundColor: aktif ? "#fff" : "transparent", marginTop: 4 }} />
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ gap: 4 }}>
        <Text style={{ color: "#fff", fontSize: 42, fontWeight: "800", letterSpacing: -1 }} numberOfLines={1} adjustsFontSizeToFit>{d ? rp(saldo) : "…"}</Text>
        <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 13 }}>
          {terpilih ? `Bulan ini: masuk ${rp(terpilih.masukBulan)} · keluar ${rp(terpilih.keluarBulan)}` : d ? `Total saldo semua kas · ${d.wargaAktif} warga aktif` : ""}
        </Text>
      </View>
      <UbinAksi items={aksi} />
    </View>
  );

  if (!d) return <Screen tab hero={hero}><Tunggu /></Screen>;

  const sumber = terpilih ? [terpilih] : kasList;
  const masukTotal = sumber.reduce((a, k) => a + k.masukBulan, 0);
  const keluarTotal = sumber.reduce((a, k) => a + k.keluarBulan, 0);
  const segmen = terpilih
    ? [{ label: "Masuk", nilai: terpilih.masukBulan, warna: PALET[0], teks: rp(terpilih.masukBulan) }, { label: "Keluar", nilai: terpilih.keluarBulan, warna: PALET[4], teks: rp(terpilih.keluarBulan) }]
    : kasList.map((k, i) => ({ label: k.nama, nilai: k.masukBulan, warna: PALET[i % PALET.length], teks: rp(k.masukBulan) }));

  const terbaru = ((bayar ?? []) as any[]).filter((x) => !x.batal && (!terpilih || x.kas === terpilih.nama)).slice(0, 8);
  const maks = Math.max(1, ...d.tren.map((x: any) => Math.max(x.masuk, x.keluar)));

  return (
    <Screen tab hero={hero}>
      {menunggu > 0 && (
        <Card onPress={go("/konfirmasi")} s={{ backgroundColor: C.warnSoft, borderColor: "#FCD34D" }}>
          <T b c="#92400E">{menunggu} pembayaran QRIS menunggu konfirmasi</T>
          <T size={13} c="#92400E">Ketuk untuk memeriksa bukti bayar warga.</T>
        </Card>
      )}

      <KartuLayanan />
      <KartuPengumuman />

      <Judul aksi="Laporan" onAksi={go("/laporan")}>Ringkasan bulan ini</Judul>
      <Card s={{ gap: 2 }}>
        <T size={13} c={C.muted}>{terpilih ? `Pemasukan dan pengeluaran ${terpilih.nama}` : "Pemasukan semua kas"}</T>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <T b size={28} s={{ letterSpacing: -0.6 }}>{rp(masukTotal)}</T>
          <T size={13} c={C.muted}>Keluar {rp(keluarTotal)}</T>
        </View>
        {segmen.length > 0 && <BarSegmen data={segmen} />}
      </Card>

      <Judul aksi="Lihat semua" onAksi={nav("/transaksi")}>Transaksi</Judul>
      {!bayar ? <Tunggu /> : terbaru.length === 0 ? <Kosong ikon="receipt-outline" teks="Belum ada pembayaran tercatat." /> : kelompokTgl(terbaru).map((g) => (
        <Kelompok key={g.tanggal} tanggal={g.tanggal} total={`+${rp(g.rows.reduce((a: number, x: any) => a + x.jumlah, 0))}`}>
          <Card s={{ gap: 14 }}>
            {g.rows.map((x: any) => (
              <BarisTrx key={x._id} judul={x.warga?.nama ?? "Warga"} sub={x.kas} nilai={`+${rp(x.jumlah)}`} warnaNilai={C.ok} subKanan={x.warga?.noRumah ? `No. ${x.warga.noRumah}` : undefined} />
            ))}
          </Card>
        </Kelompok>
      ))}

      {kasList.length > 0 && <Judul>Per jenis kas</Judul>}
      {kasList.length > 0 && (
        <Card s={{ gap: 14 }}>
          {kasList.map((k: any, i: number) => (
            <Pressable key={k._id} onPress={() => setPilih(k._id)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <IkonKotak ikon="wallet-outline" warna={PALET[i % PALET.length]} bg={`${PALET[i % PALET.length]}1F`} />
              <View style={{ flex: 1, gap: 1 }}>
                <T b>{k.nama}</T>
                <T size={12} c={k.belumBayar ? C.danger : C.muted}>
                  {k.belumBayar != null ? (k.belumBayar ? `${k.belumBayar} warga belum lunas bulan ini` : "Semua warga lunas bulan ini") : `Masuk ${rp(k.masukBulan)} · keluar ${rp(k.keluarBulan)}`}
                </T>
              </View>
              <T b>{rp(k.saldo)}</T>
            </Pressable>
          ))}
        </Card>
      )}

      <Judul>Tren 6 bulan</Judul>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 120, marginTop: 4 }}>
          {d.tren.map((x: any) => (
            <View key={x.bulan} style={{ alignItems: "center", flex: 1, gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: 96 }}>
                <View style={{ width: 12, height: Math.max(3, (x.masuk / maks) * 96), backgroundColor: PALET[0], borderRadius: 6 }} />
                <View style={{ width: 12, height: Math.max(3, (x.keluar / maks) * 96), backgroundColor: PALET[1], borderRadius: 6 }} />
              </View>
              <T size={11} c={C.muted}>{namaBulan(x.bulan).slice(0, 3)}</T>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: PALET[0] }} /><T size={12} c={C.muted}>Masuk</T></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: PALET[1] }} /><T size={12} c={C.muted}>Keluar</T></View>
        </View>
      </Card>

      {d.acara && (
        <Card onPress={go(`/event/${d.acara._id}`)} s={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IkonKotak ikon="calendar-outline" />
          <View style={{ flex: 1, gap: 1 }}>
            <T size={12} c={C.muted}>Acara berikutnya</T>
            <T b size={16}>{d.acara.judul}</T>
            <T size={13} c={C.muted}>{tglIndo(d.acara.tanggal)}{d.acara.jam ? `, ${d.acara.jam}` : ""} · {d.acara.tempat}</T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.muted} />
        </Card>
      )}
    </Screen>
  );
}
