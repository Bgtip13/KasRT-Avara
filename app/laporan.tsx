import { Fragment, useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useQ } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Chip, Badge, Judul, Tunggu, Kosong, SearchBar, C, jalankan } from "../src/ui";
import { rp, bulanIni, geserBulan, namaBulan, tglIndo, isiTemplate, linkWa, TPL_TAGIHAN } from "../src/util";
import { cetakLaporan, cetakTunggakan } from "../src/cetak";

export default function Laporan() {
  const [tab, setTab] = useState<"status" | "bulanan" | "tunggakan">("status");
  const [bulan, setBulan] = useState(bulanIni());
  const [cari, setCari] = useState("");
  const d = useQ(api.laporan.bulanan, { bulan });
  const tg = useQ(api.laporan.tunggakan);
  const pg = useQ(api.pengaturan.ambil);

  const ingatkan = (t: any) => Linking.openURL(linkWa(t.warga.noWa, isiTemplate(pg?.tpl_tagihan || TPL_TAGIHAN, { nama: t.warga.nama, no_rumah: t.warga.noRumah, rt: pg?.namaRT || "RT", rincian: t.rincian, total: rp(t.total) })));

  return (
    <Screen>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label="Status iuran" aktif={tab === "status"} onPress={() => setTab("status")} />
        <Chip label="Rekap bulanan" aktif={tab === "bulanan"} onPress={() => setTab("bulanan")} />
        <Chip label="Tunggakan" aktif={tab === "tunggakan"} onPress={() => setTab("tunggakan")} />
      </View>
      {tab === "status" && <StatusIuran bulan={bulan} setBulan={setBulan} pg={pg} />}
      {tab === "bulanan" && (<>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Btn kind="ghost" label="‹" onPress={() => setBulan(geserBulan(bulan, -1))} />
          <T b size={17}>{namaBulan(bulan)}</T>
          <Btn kind="ghost" label="›" onPress={() => setBulan(geserBulan(bulan, 1))} />
        </View>
        {!d || !pg ? <Tunggu /> : (<>
          {d.kas.map((k: any) => (
            <Card key={k._id}>
              <T b>{k.nama}</T>
              <T size={13} c={C.muted}>Saldo awal {rp(k.saldoAwal)}</T>
              <T size={13} c={C.primary}>Masuk {rp(k.masuk)}</T>
              <T size={13} c={C.danger}>Keluar {rp(k.keluar)}</T>
              <T b>Saldo akhir {rp(k.saldoAkhir)}</T>
            </Card>
          ))}
          <Card>
            <T b>Pengeluaran bulan ini</T>
            {d.pengeluaran.length === 0 ? <T size={13} c={C.muted}>Tidak ada.</T> : d.pengeluaran.map((x: any, i: number) => <T key={i} size={13}>{tglIndo(x.tanggal)} · {x.kas} · {x.keterangan} · {rp(x.jumlah)}</T>)}
          </Card>
          <T size={13} c={C.muted}>{d.pembayaran.length} transaksi pembayaran bulan ini.</T>
          <Btn label="Bagikan laporan (PDF)" onPress={() => jalankan(() => cetakLaporan(bulan, d, pg))} />
        </>)}
      </>)}
      {tab === "tunggakan" && (!tg ? <Tunggu /> : tg.length === 0 ? <Kosong ikon="checkmark-circle-outline" teks="Tidak ada tunggakan sampai bulan ini." /> : (() => {
        const q = cari.trim().toLowerCase();
        const hasil = tg.filter((t: any) => !q || (t.warga.nama + " " + t.warga.noRumah).toLowerCase().includes(q));
        return (<>
          <SearchBar value={cari} onChangeText={setCari} placeholder="Cari nama atau nomor rumah" />
          <Btn icon="print-outline" kind="soft" label="Cetak daftar tunggakan" onPress={() => jalankan(() => cetakTunggakan(hasil, pg ?? {}))} />
          {hasil.length === 0 ? <Kosong teks="Tidak ada yang cocok." /> : hasil.map((t: any) => (
            <Card key={t.warga._id}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}><T b>{t.warga.nama} ({t.warga.noRumah})</T><T b c={C.danger}>{rp(t.total)}</T></View>
              <T size={13} c={C.muted}>{t.rincian}</T>
              <Btn kind="ghost" icon="logo-whatsapp" label="Ingatkan lewat WA" onPress={() => ingatkan(t)} s={{ marginTop: 6 }} small />
            </Card>
          ))}
        </>);
      })())}
    </Screen>
  );
}

const STATUS: Record<string, [string, string, string]> = {
  lunas: [C.ok, C.okSoft, "Lunas"],
  sebagian: [C.warn, C.warnSoft, "Sebagian"],
  belum: [C.danger, C.dangerSoft, "Belum bayar"],
  none: [C.muted, C.line, "Tanpa tagihan"],
};

const BAGIAN: Record<string, string> = { belum: "Belum bayar", sebagian: "Bayar sebagian", lunas: "Sudah lunas" };

// Status iuran: per bulan (rincian siapa sudah/belum bayar) atau per tahun (ringkasan 12 bulan)
function StatusIuran({ bulan, setBulan, pg }: { bulan: string; setBulan: (b: string) => void; pg: any }) {
  const [mode, setMode] = useState<"bulan" | "tahun">("bulan");
  const [kas, setKas] = useState("semua");
  const [saring, setSaring] = useState<"semua" | "belum" | "sebagian" | "lunas">("belum");
  const [cari, setCari] = useState("");
  const kasId = kas === "semua" ? undefined : (kas as any);
  const tahun = bulan.slice(0, 4);
  const d = useQ(api.laporan.statusIuran, mode === "bulan" ? { bulan, kasId } : "skip");
  const th = useQ(api.laporan.statusIuranTahun, mode === "tahun" ? { tahun, kasId } : "skip");
  const ingatkan = (r: any) => Linking.openURL(linkWa(r.noWa, isiTemplate(pg?.tpl_tagihan || TPL_TAGIHAN, {
    nama: r.nama, no_rumah: r.noRumah, rt: pg?.namaRT || "RT", rincian: `Iuran ${namaBulan(bulan)}: kurang ${rp(r.kurang)}`, total: rp(r.kurang),
  })));
  const q = cari.trim().toLowerCase();
  const baris: any[] = (d?.baris ?? []).filter((r: any) =>
    (saring === "semua" ? r.status !== "none" : r.status === saring) && (!q || (r.nama + " " + r.noRumah).toLowerCase().includes(q)));
  const rk = d?.ringkas;
  const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);
  const f = (k: typeof saring, label: string, n?: number) => <Chip key={k} label={n != null ? `${label} (${n})` : label} aktif={saring === k} onPress={() => setSaring(k)} />;
  const daftarKas = (mode === "bulan" ? d : th)?.kas ?? [];
  const Bar = ({ nilai }: { nilai: number }) => (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line, overflow: "hidden", marginVertical: 6 }}>
      <View style={{ width: `${nilai}%`, height: 8, backgroundColor: C.ok }} />
    </View>
  );

  return (<>
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Chip label="Per bulan" aktif={mode === "bulan"} onPress={() => setMode("bulan")} />
      <Chip label="Per tahun" aktif={mode === "tahun"} onPress={() => setMode("tahun")} />
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Btn kind="ghost" label="‹" onPress={() => setBulan(geserBulan(bulan, mode === "bulan" ? -1 : -12))} />
      <T b size={17}>{mode === "bulan" ? namaBulan(bulan) : `Tahun ${tahun}`}</T>
      <Btn kind="ghost" label="›" onPress={() => setBulan(geserBulan(bulan, mode === "bulan" ? 1 : 12))} />
    </View>
    {daftarKas.length > 1 && (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="Semua kas" aktif={kas === "semua"} onPress={() => setKas("semua")} />
        {daftarKas.map((k: any) => <Chip key={k._id} label={k.nama} aktif={kas === k._id} onPress={() => setKas(k._id)} />)}
      </ScrollView>
    )}

    {mode === "tahun" && (!th ? <Tunggu /> : (<>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <T b size={22}>{rp(th.total.terkumpul)}</T>
          <T size={13} c={C.muted}>dari {rp(th.total.target)}</T>
        </View>
        <Bar nilai={pct(th.total.terkumpul, th.total.target)} />
        <T size={13} c={C.muted}>{th.total.bulanLunas} bulan lunas penuh · {th.total.belumLunas} tagihan warga belum lunas</T>
      </Card>
      {th.bulan.map((m: any) => {
        const sisa = m.belum + m.sebagian;
        return (
          <Card key={m.bulan} onPress={() => { setBulan(m.bulan); setMode("bulan"); setSaring(sisa > 0 ? "belum" : "lunas"); }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <T b size={16}>{namaBulan(m.bulan).replace(/\s*\d{4}$/, "")}</T>
              <Badge tone={!m.ada ? "muted" : sisa === 0 ? "info" : "danger"} label={!m.ada ? "Belum ada tagihan" : sisa === 0 ? "Lunas semua" : `${sisa} belum lunas`} />
            </View>
            {m.ada && (<>
              <Bar nilai={pct(m.terkumpul, m.target)} />
              <T size={13} c={C.muted}>{rp(m.terkumpul)} dari {rp(m.target)}</T>
              <T size={13}>{m.lunas} lunas · {m.sebagian} sebagian · {m.belum} belum bayar</T>
            </>)}
          </Card>
        );
      })}
    </>))}

    {mode === "bulan" && (!d ? <Tunggu /> : (<>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <T b size={22}>{rp(rk.terkumpul)}</T>
          <T size={13} c={C.muted}>dari {rp(rk.target)}</T>
        </View>
        <Bar nilai={pct(rk.terkumpul, rk.target)} />
        <T size={13} c={C.muted}>{rk.lunas} lunas · {rk.sebagian} sebagian · {rk.belum} belum bayar</T>
      </Card>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {f("belum", "Belum bayar", rk.belum)}{f("sebagian", "Sebagian", rk.sebagian)}{f("lunas", "Lunas", rk.lunas)}{f("semua", "Semua")}
      </ScrollView>
      <SearchBar value={cari} onChangeText={setCari} placeholder="Cari nama atau nomor rumah" />
      {baris.length === 0 ? (
        <Kosong ikon="checkmark-circle-outline" teks={saring === "belum" && !q ? "Semua warga sudah bayar bulan ini." : "Tidak ada data yang cocok."} />
      ) : baris.map((r: any, i: number) => {
        const [warna, lembut, label] = STATUS[r.status];
        return (
          <Fragment key={r._id}>
            {saring === "semua" && (i === 0 || baris[i - 1].status !== r.status) && <Judul>{BAGIAN[r.status]} ({rk[r.status]})</Judul>}
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}><T b>{r.nama}</T><T size={12} c={C.muted}>No. {r.noRumah}</T></View>
                <View style={{ backgroundColor: lembut, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 }}><T b size={12} c={warna}>{label}</T></View>
              </View>
              {r.status !== "none" && <T size={13} c={r.kurang > 0 ? C.danger : C.muted}>{r.kurang > 0 ? `Kurang ${rp(r.kurang)} dari ${rp(r.nominal)}` : `Terbayar ${rp(r.terbayar)}`}</T>}
              {r.rincian.length > 0 && (
                <View style={{ gap: 2, marginTop: 2 }}>
                  {r.rincian.map((x: any, k: number) => (
                    <View key={k} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <T size={12} c={C.muted}>{x.kas}</T>
                      <T size={12} c={x.terbayar >= x.nominal ? C.ok : C.danger}>{x.terbayar >= x.nominal ? `Lunas ${rp(x.nominal)}` : `${rp(x.terbayar)} / ${rp(x.nominal)}`}</T>
                    </View>
                  ))}
                </View>
              )}
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
                {d.daftarBulan.map((b: string, k: number) => {
                  const [wj] = STATUS[r.jejak[k]];
                  return (
                    <Pressable key={b} onPress={() => setBulan(b)} accessibilityLabel={`${namaBulan(b)}: ${STATUS[r.jejak[k]][2]}`} style={{ alignItems: "center", gap: 3, flex: 1 }}>
                      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: wj, opacity: r.jejak[k] === "none" ? 0.35 : 1, borderWidth: b === bulan ? 2 : 0, borderColor: C.ink }} />
                      <T size={10} c={b === bulan ? C.ink : C.muted} b={b === bulan}>{namaBulan(b).slice(0, 3)}</T>
                    </Pressable>
                  );
                })}
              </View>
              {(r.status === "belum" || r.status === "sebagian") && <Btn kind="ghost" icon="logo-whatsapp" label="Ingatkan lewat WA" onPress={() => ingatkan(r)} s={{ marginTop: 6 }} small />}
            </Card>
          </Fragment>
        );
      })}
    </>))}
  </>);
}
