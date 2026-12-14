import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useQ, useM, useSesi } from "./session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Badge, Judul, Kosong, Tunggu, AksiBar, Sapaan, UbinAksi, BarisTrx, Kelompok, IkonKotak, kelompokTgl, konfirmasi, jalankan, C, PALET } from "./ui";
import { rp, namaBulan, tglIndo, hariIni } from "./util";
import { cetakBukti } from "./cetak";
import { KartuPengumuman, KartuLayanan } from "./pengumuman-kartu";

function BelumTerhubung() {
  return (
    <Card>
      <T b>Akun belum terhubung dengan data warga</T>
      <T size={13} c={C.muted}>Hubungi pengurus RT agar akun ini dihubungkan dengan data rumah Anda. Setelah itu tunggakan dan riwayat pembayaran Anda muncul di sini.</T>
    </Card>
  );
}

// Beranda untuk warga: cek tunggakan sendiri
export function BerandaWarga() {
  const { user } = useSesi();
  const r = useRouter();
  const d = useQ(api.akun.ringkasan);
  const pg = useQ(api.pengaturan.ambil);
  const go = (p: string) => () => r.push(p as any);
  const nav = (p: string) => () => r.navigate(p as any);
  const sapa = (ket?: string) => <Sapaan nama={user?.nama ?? ""} ket={ket} />;
  if (!d) return <Screen tab hero={sapa()}><Tunggu /></Screen>;
  if (!d.terhubung) return <Screen tab hero={sapa()}><BelumTerhubung /></Screen>;
  const lunas = d.totalTunggakan === 0;
  const ket = `Rumah No. ${d.warga.noRumah}${d.warga.blok ? ` · Blok ${d.warga.blok}` : ""}`;
  const aksi = [
    ...(pg?.qrisAktif !== "0" ? [{ label: "Bayar QRIS", ikon: "qr-code-outline" as const, onPress: go("/bayar-qris") }] : []),
    { label: "Riwayat", ikon: "receipt-outline" as const, onPress: nav("/transaksi") },
    { label: "Acara", ikon: "calendar-outline" as const, onPress: nav("/event") },
    { label: "Akun", ikon: "person-outline" as const, onPress: nav("/lainnya") },
  ];
  const hero = (
    <View style={{ gap: 18 }}>
      {sapa(ket)}
      <View style={{ gap: 6 }}>
        <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 13 }}>{lunas ? "Status iuran" : `Tunggakan sampai ${namaBulan(d.bulan)}`}</Text>
        {lunas ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="checkmark-circle" size={36} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 28, fontWeight: "800", letterSpacing: -0.5 }}>Tidak ada tunggakan</Text>
          </View>
        ) : <Text style={{ color: "#fff", fontSize: 42, fontWeight: "800", letterSpacing: -1 }} numberOfLines={1} adjustsFontSizeToFit>{rp(d.totalTunggakan)}</Text>}
        <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 13 }}>{lunas ? "Terima kasih, iuran Anda sudah lunas." : "Bayar lewat QRIS atau hubungi petugas kas."}</Text>
      </View>
      <UbinAksi items={aksi} />
    </View>
  );
  const terbaru = (d.riwayat as any[]).filter((x) => !x.batal).slice(0, 6);
  return (
    <Screen tab hero={hero}>
      <KartuLayanan />
      <KartuPengumuman />
      {d.kas.length > 0 && <Judul>Rincian per kas</Judul>}
      {d.kas.length > 0 && (
        <Card s={{ gap: 16 }}>
          {d.kas.map((k: any, i: number) => (
            <View key={k.kasId} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <IkonKotak ikon={k.sisa > 0 ? "alert-circle-outline" : "checkmark-circle-outline"} warna={k.sisa > 0 ? C.danger : C.ok} bg={k.sisa > 0 ? C.dangerSoft : C.okSoft} />
              <View style={{ flex: 1, gap: 1 }}>
                <T b size={15}>{k.nama}</T>
                <T size={12} c={k.statusBulanIni === "belum" || k.jumlahTagihan > 0 ? C.danger : C.muted}>
                  {k.jumlahTagihan > 0
                    ? (k.periode === "bulanan" ? `${k.jumlahTagihan} bulan belum dibayar: ${k.daftarPeriode.map((p: string) => namaBulan(p)).join(", ")}` : "Belum dibayar")
                    : k.periode === "bulanan"
                      ? (k.statusBulanIni === "lunas" ? `Bulan ${namaBulan(d.bulan)} sudah lunas` : k.statusBulanIni === "belum" ? `Bulan ${namaBulan(d.bulan)} belum lunas` : `Tagihan ${namaBulan(d.bulan)} belum dibuat`)
                      : k.lunasSampai ? `Lunas sampai ${namaBulan(k.lunasSampai)}` : "Tidak ada tunggakan"}
                </T>
              </View>
              {k.sisa > 0 ? <T b c={C.danger}>{rp(k.sisa)}</T> : <Badge label="Lunas" />}
            </View>
          ))}
        </Card>
      )}

      <Card s={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IkonKotak ikon="trending-up-outline" warna={PALET[3]} bg={`${PALET[3]}1F`} />
        <View style={{ flex: 1 }}>
          <T size={12} c={C.muted}>Dibayar tahun ini</T>
          <T b size={22} s={{ letterSpacing: -0.4 }}>{rp(d.dibayarTahunIni)}</T>
        </View>
      </Card>

      <Judul aksi="Lihat semua" onAksi={nav("/transaksi")}>Pembayaran terbaru</Judul>
      {terbaru.length === 0 ? <Kosong ikon="receipt-outline" teks="Belum ada pembayaran tercatat." /> : kelompokTgl(terbaru).map((g) => (
        <Kelompok key={g.tanggal} tanggal={g.tanggal}>
          <Card s={{ gap: 14 }}>
            {g.rows.map((x: any) => <BarisTrx key={x._id} judul={x.kas} sub={x.metode ?? "Tunai"} nilai={`+${rp(x.jumlah)}`} warnaNilai={C.ok} subKanan={x.noKuitansi} />)}
          </Card>
        </Kelompok>
      ))}
    </Screen>
  );
}

// Riwayat pembayaran milik warga sendiri
export function RiwayatWarga() {
  const d = useQ(api.akun.ringkasan);
  const pg = useQ(api.pengaturan.ambil);
  const aju = useQ(api.pengajuan.milikSaya);
  const batalSaya = useM(api.pengajuan.batalSaya);
  const proses = (aju ?? []).filter((x: any) => x.status !== "disetujui");
  return (
    <Screen tab title="Riwayat" sub="Pembayaran kas atas nama rumah Anda">
      {proses.length > 0 && <Judul>Konfirmasi pembayaran QRIS</Judul>}
      {proses.map((x: any) => (
        <Card key={x._id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IkonKotak ikon="qr-code-outline" warna={x.status === "menunggu" ? C.warn : C.danger} bg={x.status === "menunggu" ? C.warnSoft : C.dangerSoft} />
            <View style={{ flex: 1, gap: 1 }}><T b>{x.kas}</T><T size={12} c={C.muted}>{tglIndo(x.tanggal)}</T></View>
            <T b>{rp(x.jumlah)}</T>
          </View>
          <View style={{ marginTop: 6 }}>
            <Badge tone={x.status === "menunggu" ? "warn" : "danger"} label={x.status === "menunggu" ? "Menunggu pengecekan petugas" : `Ditolak${x.alasanTolak ? `: ${x.alasanTolak}` : ""}`} />
          </View>
          {x.status === "menunggu" && <AksiBar items={[{ label: "Batalkan pengajuan", icon: "close-circle-outline", tone: "danger", onPress: () => konfirmasi("Batalkan pengajuan?", "Bukti yang sudah dikirim ikut dihapus.", "Batalkan", () => jalankan(() => batalSaya({ id: x._id }))) }]} />}
        </Card>
      ))}
      {proses.length > 0 && <Judul>Pembayaran tercatat</Judul>}
      {!d ? <Tunggu /> : !d.terhubung ? <BelumTerhubung /> : d.riwayat.length === 0 ? <Kosong ikon="receipt-outline" teks="Belum ada pembayaran tercatat." /> : kelompokTgl(d.riwayat as any[]).map((g) => (
        <Kelompok key={g.tanggal} tanggal={g.tanggal} total={`+${rp(g.rows.filter((x: any) => !x.batal).reduce((a: number, x: any) => a + x.jumlah, 0))}`}>
          <Card s={{ gap: 14 }}>
            {g.rows.map((x: any) => (
              <View key={x._id} style={{ gap: 6 }}>
                <BarisTrx judul={x.kas} sub={`${x.metode ?? "Tunai"} · ${x.noKuitansi}`} nilai={x.batal ? "Batal" : `+${rp(x.jumlah)}`} warnaNilai={x.batal ? C.muted : C.ok} subKanan={`dicatat ${x.petugas}`} redup={!!x.batal} />
                {x.batal && <Badge tone="danger" label={`Dibatalkan${x.alasanBatal ? `: ${x.alasanBatal}` : ""}`} />}
                {!x.batal && d.terhubung && (
                  <Pressable onPress={() => jalankan(() => cetakBukti({ judul: "KUITANSI", nomor: x.noKuitansi, tanggal: tglIndo(x.tanggal), baris: [["Telah terima dari", d.warga.nama], ["Rumah No", d.warga.noRumah], ["Untuk pembayaran", x.kas], ...(x.metode ? [["Metode", x.metode] as [string, string]] : [])], jumlah: x.jumlah, ttd: [["Penyetor", d.warga.nama], ["Petugas kas", x.petugas]] }, pg ?? {}))}
                    style={({ pressed }) => ({ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: pressed ? C.primarySoft : "#F1F5FF", marginLeft: 56 })}>
                    <Ionicons name="print-outline" size={14} color={C.primaryDark} />
                    <Text style={{ color: C.primaryDark, fontWeight: "700", fontSize: 12 }}>Cetak kuitansi</Text>
                  </Pressable>
                )}
              </View>
            ))}
          </Card>
        </Kelompok>
      ))}
    </Screen>
  );
}

// Daftar acara (hanya lihat) untuk warga
export function AcaraWarga() {
  const ev = useQ(api.event.untukWarga);
  return (
    <Screen tab title="Acara" sub="Kumpulan dan kegiatan warga">
      {!ev ? <Tunggu /> : ev.length === 0 ? <Kosong teks="Belum ada acara." /> : ev.map((e: any) => {
        const depan = e.tanggal >= hariIni();
        return (
          <Card key={e._id} s={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <IkonKotak ikon="calendar-outline" warna={depan ? C.primaryDark : C.muted} bg={depan ? C.primarySoft : C.line} />
            <View style={{ flex: 1, gap: 2 }}>
              <T b size={16}>{e.judul}</T>
              <T size={13}>{tglIndo(e.tanggal)}{e.jam ? `, ${e.jam}` : ""}</T>
              <T size={13} c={C.muted}>{e.tempat}</T>
              {!!e.deskripsi && <T size={13} c={C.muted}>{e.deskripsi}</T>}
              {depan && <View style={{ marginTop: 6 }}><Badge label="Akan datang" /></View>}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
