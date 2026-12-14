import { Fragment, useState } from "react";
import { View, Image } from "react-native";
import { useRouter } from "expo-router";
import { useSesi, useQ, useM } from "../../src/session";
import { api } from "../../convex/_generated/api";
import { Screen, T, Card, Btn, Chip, Chips, SearchBar, AksiBar, Sheet, Kosong, Tunggu, AlasanModal, Badge, BarisTrx, Kelompok, kelompokTgl, KelompokBulan, kelompokBulan, konfirmasi, C, jalankan } from "../../src/ui";
import { rp, tglIndo } from "../../src/util";
import { RiwayatWarga } from "../../src/warga-views";
import { MenuCetak, ItemCetak, itemBayar, itemKeluar } from "../../src/menu-cetak";

export default function Transaksi() {
  const { user } = useSesi();
  return user?.role === "warga" ? <RiwayatWarga /> : <TransaksiStaf />;
}

function TransaksiStaf() {
  const { user } = useSesi();
  const r = useRouter();
  const [tab, setTab] = useState<"masuk" | "keluar">("masuk");
  const [kasId, setKasId] = useState<string | undefined>();
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState<"hari" | "bulan">("bulan");
  const [batal, setBatal] = useState<any>(null);
  const [hapusPilih, setHapusPilih] = useState<any>(null);
  const [cetak, setCetak] = useState<ItemCetak | null>(null);
  const kas = useQ(api.kas.daftar);
  const pm = useQ(api.transaksi.daftarBayar, { kasId });
  const pk = useQ(api.transaksi.daftarKeluar, { kasId });
  const pg = useQ(api.pengaturan.ambil);
  const batalBayar = useM(api.transaksi.batalBayar);
  const batalKeluar = useM(api.transaksi.batalKeluar);
  const hapusBayar = useM(api.transaksi.hapusBayar);
  const hapusKeluar = useM(api.transaksi.hapusKeluar);
  const admin = user?.role === "admin";
  const bisa = admin || user?.role === "petugas";
  const q = cari.trim().toLowerCase();
  const data = ((tab === "masuk" ? pm : pk) as any[] | undefined)?.filter((x) => !q || (tab === "masuk"
    ? [x.warga?.nama, x.warga?.noRumah, x.noKuitansi, x.kas, x.metode ?? ""]
    : [x.keterangan, x.kas, x.petugas]).join(" ").toLowerCase().includes(q));

  const hapusPermanen = (x: any) => konfirmasi("Hapus permanen?", "Catatan dihapus dari database dan tidak bisa dikembalikan. Saldo dan tagihan dihitung ulang. Untuk koreksi yang tetap meninggalkan jejak, pilih “Batalkan”.", "Hapus", () => jalankan(() => (tab === "masuk" ? hapusBayar : hapusKeluar)({ id: x._id })));

  const jumlahTotal = (rows: any[]) => `${tab === "masuk" ? "+" : "−"}${rp(rows.filter((x: any) => !x.batal).reduce((a: number, x: any) => a + x.jumlah, 0))}`;
  const kartu = (x: any) => (
    <Card key={x._id} s={{ gap: 8 }}>
              <BarisTrx
                ikon={tab === "masuk" ? "arrow-down" : "arrow-up"}
                warna={tab === "masuk" ? C.ok : C.danger} bg={tab === "masuk" ? C.okSoft : C.dangerSoft}
                judul={tab === "masuk" ? x.warga?.nama : x.keterangan}
                sub={`${x.kas}${tab === "masuk" && x.metode ? ` · ${x.metode}` : ""}`}
                nilai={`${tab === "masuk" ? "+" : "−"}${rp(x.jumlah)}`} warnaNilai={tab === "masuk" ? C.ok : C.danger}
                subKanan={tab === "masuk" ? `No. ${x.warga?.noRumah}` : undefined} redup={!!x.batal} />
              <T size={12} c={C.muted} s={{ opacity: x.batal ? 0.55 : 1 }}>{urut === "bulan" ? `${tglIndo(x.tanggal)} · ` : ""}{tab === "masuk" ? `${x.noKuitansi} · ` : ""}Dicatat {x.petugas}</T>
              {x.fotoUrl && !x.batal && <Image source={{ uri: x.fotoUrl }} style={{ height: 120, borderRadius: 16 }} resizeMode="cover" />}
              {x.batal && <Badge tone="danger" label={`Dibatalkan: ${x.alasanBatal}`} />}
              <AksiBar items={[
                { label: "Edit", icon: "create-outline", hide: !bisa || x.batal, onPress: () => r.push({ pathname: tab === "masuk" ? "/bayar" : "/pengeluaran-form", params: { id: x._id } }) },
                { label: "Cetak", icon: "print-outline", hide: x.batal, onPress: () => setCetak(tab === "masuk" ? itemBayar(x, pg) : itemKeluar(x, pg)) },
                { label: "Hapus", icon: "trash-outline", tone: "danger", hide: !bisa || (x.batal && !admin), onPress: () => setHapusPilih(x) },
              ]} />
    </Card>
  );

  return (
    <Screen tab title="Transaksi">
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label="Pembayaran" aktif={tab === "masuk"} onPress={() => setTab("masuk")} />
        <Chip label="Pengeluaran" aktif={tab === "keluar"} onPress={() => setTab("keluar")} />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label="Per bulan" aktif={urut === "bulan"} onPress={() => setUrut("bulan")} />
        <Chip label="Per hari" aktif={urut === "hari"} onPress={() => setUrut("hari")} />
      </View>
      {bisa && <Btn icon="add" label={tab === "masuk" ? "Catat pembayaran" : "Catat pengeluaran"} onPress={() => r.push(tab === "masuk" ? "/bayar" : "/pengeluaran-form")} />}
      <SearchBar value={cari} onChangeText={setCari} placeholder={tab === "masuk" ? "Cari nama, no. rumah, atau no. kuitansi" : "Cari keterangan atau kas"} />
      <Chips>
        <Chip label="Semua kas" aktif={!kasId} onPress={() => setKasId(undefined)} />
        {(kas ?? []).map((k: any) => <Chip key={k._id} label={k.nama} aktif={kasId === k._id} onPress={() => setKasId(k._id)} />)}
      </Chips>
      {!data ? <Tunggu /> : data.length === 0 ? <Kosong ikon="receipt-outline" teks={q ? "Tidak ada catatan yang cocok." : "Belum ada catatan."} /> : (urut === "hari" ? kelompokTgl(data as any[]).map((g) => (
        <Kelompok key={g.tanggal} tanggal={g.tanggal} total={jumlahTotal(g.rows)}>
          {g.rows.map(kartu)}
        </Kelompok>
      )) : kelompokBulan(data as any[]).map((g, gi, arr) => (
        <Fragment key={g.bulan}>
          {(gi === 0 || arr[gi - 1].bulan.slice(0, 4) !== g.bulan.slice(0, 4)) && <T b size={22} s={{ marginTop: gi === 0 ? 0 : 8 }}>{g.bulan.slice(0, 4)}</T>}
          <KelompokBulan bulan={g.bulan} jumlah={g.rows.length} total={jumlahTotal(g.rows)}>
            {g.rows.map(kartu)}
          </KelompokBulan>
        </Fragment>
      )))}
      <Sheet tampil={!!hapusPilih} judul="Hapus catatan ini?" sub={hapusPilih ? (tab === "masuk" ? hapusPilih.noKuitansi : hapusPilih.keterangan) : undefined} onTutup={() => setHapusPilih(null)}
        items={hapusPilih ? [
          ...(!hapusPilih.batal ? [{ label: "Batalkan (arsip)", ket: "Tetap tercatat di riwayat dengan alasan, tidak dihitung di saldo", icon: "close-circle-outline" as const, onPress: () => setBatal(hapusPilih) }] : []),
          ...(admin ? [{ label: "Hapus permanen", ket: "Dihapus dari database, tidak bisa dikembalikan", icon: "trash-outline" as const, tone: "danger" as const, onPress: () => hapusPermanen(hapusPilih) }] : []),
        ] : []} />
      <AlasanModal tampil={!!batal} judul="Batalkan catatan ini?" onBatal={() => setBatal(null)}
        onOk={(alasan) => { const x = batal; setBatal(null); jalankan(() => (tab === "masuk" ? batalBayar : batalKeluar)({ id: x._id, alasan })); }} />
      <MenuCetak item={cetak} pg={pg} onTutup={() => setCetak(null)} />
    </Screen>
  );
}
