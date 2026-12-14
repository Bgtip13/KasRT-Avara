import { useMemo, useState } from "react";
import { Alert, Linking, Share, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQ, useM, useSesi, NAMA_ROLE, Role } from "../src/session";
import { api } from "../convex/_generated/api";
import { Screen, T, Card, Btn, Field, Chip, Chips, Badge, Avatar, Tunggu, SearchBar, PilihList, IsianModal, Sheet, SheetItem, Segmen, Kosong, konfirmasi, C, jalankan, pesanError } from "../src/ui";
import { linkWa, normWa } from "../src/util";

type Bagian = "pengurus" | "warga" | "daftar";
type Hasil = { dibuat: any[]; dilewati: any[]; jalan: boolean };

const PENGURUS: Role[] = ["admin", "petugas", "pengawas"];
const SEMUA: Role[] = ["admin", "petugas", "pengawas", "warga"];
const label = (r: Role) => NAMA_ROLE[r].split(" (")[0]; // "Admin", "Petugas kas", "Pengawas", "Warga"
const KET_ROLE: Record<Role, string> = {
  admin: "Pemilik aplikasi: akses penuh.",
  petugas: "Mencatat pembayaran & pengeluaran untuk kas yang ditugaskan.",
  pengawas: "Pengurus RT: melihat semua data dan laporan, tanpa bisa mengubah.",
  warga: "Hanya melihat tunggakan dan riwayat pembayaran rumahnya sendiri.",
};
const HALAMAN = 30;

// PIN awal hanya tampil sekali, jadi hasilnya selalu bisa dibagikan langsung
function usePin() {
  const pg = useQ(api.pengaturan.ambil);
  const rt = pg?.namaRT || "RT";
  const pesanAkun = (nama: string, hp: string, pinAwal: string, isWarga: boolean) =>
    `Akun Kas ${rt}\nNama: ${nama}\nNomor: ${hp}\nPIN awal: ${pinAwal}\n\n${isWarga ? "Dengan akun ini Anda bisa mengecek tunggakan dan riwayat pembayaran kas sendiri.\n\n" : ""}PIN ini wajib diganti saat masuk pertama kali. Jangan dibagikan ke orang lain.`;
  const tampilPin = (judul: string, nama: string, hp: string, pinAwal: string, isWarga: boolean) => {
    const pesan = pesanAkun(nama, hp, pinAwal, isWarga);
    Alert.alert(judul, `${nama}\nPIN awal: ${pinAwal}\n\nPIN hanya ditampilkan sekarang. Berikan ke yang bersangkutan; mereka wajib menggantinya saat masuk pertama.`, [
      { text: "Tutup" },
      { text: "Bagikan", onPress: () => Share.share({ message: pesan }) },
      { text: "Kirim WA", onPress: () => Linking.openURL(linkWa(hp, pesan)) },
    ]);
  };
  return { pesanAkun, tampilPin };
}

export default function Pengguna() {
  const [bagian, setBagian] = useState<Bagian>("pengurus");
  // Hasil pembuatan massal ikut disimpan di sini: berisi PIN yang hanya tampil sekali, jangan hilang saat pindah bagian
  const [hasil, setHasil] = useState<Hasil>({ dibuat: [], dilewati: [], jalan: false });
  return (
    <Screen>
      <Segmen<Bagian> value={bagian} onChange={setBagian} items={[
        { key: "pengurus", label: "Buat akun pengurus", icon: "shield-checkmark-outline" },
        { key: "warga", label: "Buat akun warga", icon: "home-outline" },
        { key: "daftar", label: "Daftar pengguna", icon: "people-outline" },
      ]} />
      {bagian === "pengurus" && <FormPengurus />}
      {bagian === "warga" && <FormWarga hasil={hasil} setHasil={setHasil} />}
      {bagian === "daftar" && <DaftarPengguna />}
    </Screen>
  );
}

/* ------------------------------------------------------------------ 1. Akun pengurus */

function FormPengurus() {
  const buat = useM(api.users.buat);
  const { tampilPin } = usePin();
  const [role, setRole] = useState<Role>("petugas");
  const [nama, setNama] = useState(""); const [phone, setPhone] = useState(""); const [pin, setPin] = useState("");
  const bisa = nama.trim() && phone.length >= 9 && (pin.length === 0 || pin.length === 6);
  return (
    <Card s={{ gap: 12 }}>
      <T b size={17}>Akun pengurus</T>
      <T size={13} c={C.muted}>Untuk admin, petugas kas, dan pengawas. Sistem membuat PIN awal acak yang wajib diganti saat masuk pertama.</T>
      <T size={13} c={C.muted} s={{ fontWeight: "600" }}>Peran</T>
      <Chips>{PENGURUS.map((k) => <Chip key={k} label={label(k)} aktif={role === k} onPress={() => setRole(k)} />)}</Chips>
      <T size={12} c={C.muted}>{KET_ROLE[role]}</T>
      <Field label="Nama" value={nama} onChangeText={setNama} />
      <Field label="Nomor WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="PIN awal (kosongkan untuk acak)" value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={6} />
      <Btn label="Buat akun pengurus" disabled={!bisa} onPress={async () => {
        const r = await jalankan(() => buat({ nama, phone, role, pin: pin || undefined }));
        if (r) { tampilPin("Akun dibuat", nama, phone, r.pin, false); setNama(""); setPhone(""); setPin(""); }
      }} />
    </Card>
  );
}

/* ------------------------------------------------------------------ 2. Akun warga */

function FormWarga({ hasil, setHasil }: { hasil: Hasil; setHasil: (h: Hasil) => void }) {
  const us = useQ(api.users.daftar);
  const warga = useQ(api.warga.daftar);
  const buat = useM(api.users.buat);
  const massal = useM(api.users.buatMassalWarga);
  const { pesanAkun, tampilPin } = usePin();
  const [cari, setCari] = useState(""); const [pilih, setPilih] = useState<any>(null);
  const [nama, setNama] = useState(""); const [phone, setPhone] = useState(""); const [pin, setPin] = useState("");

  const wargaPunyaAkun = useMemo(() => new Set((us ?? []).filter((u: any) => u.wargaId).map((u: any) => u.wargaId)), [us]);
  const belumPunya = useMemo(() => (warga ?? []).filter((w: any) => w.aktif && !wargaPunyaAkun.has(w._id)), [warga, wargaPunyaAkun]);
  const saran = useMemo(() => (cari.length < 1 ? [] : belumPunya.filter((w: any) => (w.nama + " " + w.noRumah).toLowerCase().includes(cari.toLowerCase())).slice(0, 5)), [cari, belumPunya]);
  const bisa = !!pilih && nama.trim() && phone.length >= 9 && (pin.length === 0 || pin.length === 6);

  const pilihWarga = (w: any) => { setPilih(w); setNama(w.nama); setPhone(w.noWa); setCari(""); };
  const lepas = () => { setPilih(null); setNama(""); setPhone(""); setPin(""); };

  const buatSemua = () => Alert.alert(
    "Buat akun untuk semua warga?",
    `${belumPunya.length} warga aktif belum punya akun. Setiap warga mendapat PIN awal acak yang wajib diganti saat masuk pertama. Nomor WA yang tidak valid atau dobel dilewati.`,
    [{ text: "Batal" }, { text: "Buat", onPress: async () => {
      setHasil({ dibuat: [], dilewati: [], jalan: true });
      const semua: any[] = []; let lewat: any[] = [];
      try {
        for (let i = 0; i < 100; i++) {
          const r = await massal({ batas: 5 });
          semua.push(...r.dibuat); lewat = r.dilewati;
          setHasil({ dibuat: [...semua], dilewati: lewat, jalan: true });
          if (r.sisa <= 0 || r.dibuat.length === 0) break;
        }
      } catch (e) { Alert.alert("Gagal", pesanError(e)); }
      setHasil({ dibuat: semua, dilewati: lewat, jalan: false });
    } }],
  );

  return (<>
    <Card s={{ gap: 12 }}>
      <T b size={17}>Akun warga</T>
      <T size={13} c={C.muted}>Akun warga terhubung ke satu data warga. Mereka hanya bisa melihat tunggakan dan riwayat pembayaran rumahnya sendiri.</T>
      {pilih ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.primarySoft, borderRadius: 14, padding: 12 }}>
          <Avatar nama={pilih.nama} size={38} />
          <View style={{ flex: 1 }}><T b>{pilih.nama}</T><T size={13} c={C.muted}>Rumah No. {pilih.noRumah}</T></View>
          <Btn kind="ghost" label="Ganti" onPress={lepas} s={{ paddingVertical: 8 }} />
        </View>
      ) : (<>
        <SearchBar value={cari} onChangeText={setCari} placeholder="Cari warga (nama / nomor rumah)" />
        {cari.length > 0 && <PilihList items={saran.map((w: any) => ({ key: w._id, judul: w.nama, sub: `No. ${w.noRumah}` }))} onPick={(key) => pilihWarga(saran.find((w: any) => w._id === key))} kosong="Tidak ada warga yang cocok, atau warga itu sudah punya akun." />}
      </>)}
      <Field label="Nama" value={nama} onChangeText={setNama} />
      <Field label="Nomor WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="PIN awal (kosongkan untuk acak)" value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={6} />
      <Btn label="Buat akun warga" disabled={!bisa} onPress={async () => {
        const r = await jalankan(() => buat({ nama, phone, role: "warga", pin: pin || undefined, wargaId: pilih?._id }));
        if (r) { tampilPin("Akun dibuat", nama, phone, r.pin, true); lepas(); }
      }} />
    </Card>

    <Card s={{ gap: 8 }}>
      <T b size={17}>Buat akun semua warga sekaligus</T>
      <T size={13} c={C.muted}>{us && warga ? `${belumPunya.length} warga aktif belum punya akun.` : "Memuat…"}</T>
      <Btn label={hasil.jalan ? `Membuat akun… (${hasil.dibuat.length})` : "Buat akun semua warga"} loading={hasil.jalan} disabled={!belumPunya.length} onPress={buatSemua} />
    </Card>

    {(hasil.dibuat.length > 0 || hasil.dilewati.length > 0) && (
      <Card s={{ gap: 10 }}>
        <T b size={17}>Hasil: {hasil.dibuat.length} akun dibuat</T>
        <T size={13} c={C.danger}>PIN hanya ditampilkan di sini. Kirim ke masing-masing warga sebelum menutup layar ini. Kalau terlewat, gunakan Reset PIN di Daftar pengguna.</T>
        {hasil.dibuat.map((d: any) => (
          <View key={d.phone} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1 }}><T b>{d.nama}</T><T size={12} c={C.muted}>No. {d.noRumah} · PIN {d.pin}</T></View>
            <Btn kind="ghost" label="Kirim WA" onPress={() => Linking.openURL(linkWa(d.phone, pesanAkun(d.nama, d.phone, d.pin, true)))} s={{ paddingVertical: 8, paddingHorizontal: 12 }} />
          </View>
        ))}
        {hasil.dilewati.length > 0 && <>
          <T b size={13} s={{ marginTop: 6 }}>Dilewati ({hasil.dilewati.length})</T>
          {hasil.dilewati.map((d: any, i: number) => <T key={i} size={12} c={C.muted}>{d.nama} (No. {d.noRumah}): {d.alasan}</T>)}
        </>}
      </Card>
    )}
  </>);
}

/* ------------------------------------------------------------------ 3. Daftar pengguna */

function DaftarPengguna() {
  const { user } = useSesi();
  const us = useQ(api.users.daftar);
  const ubah = useM(api.users.ubah);
  const reset = useM(api.users.resetPin);
  const hapus = useM(api.users.hapus);
  const hapusMassal = useM(api.users.hapusMassal);
  const { tampilPin } = usePin();
  const [pilih, setPilih] = useState<Set<string> | null>(null); // null = bukan mode pilih
  const [proses, setProses] = useState(false);
  const [cari, setCari] = useState("");
  const [saring, setSaring] = useState<"semua" | Role>("semua");
  const [banyak, setBanyak] = useState(HALAMAN);
  const [buka, setBuka] = useState<any>(null);      // pengguna yang menunya terbuka
  const [editNama, setEditNama] = useState<any>(null);

  const saya = normWa(user?.phone ?? "");
  const jumlah = useMemo(() => {
    const n: Record<string, number> = { semua: (us ?? []).length };
    for (const u of us ?? []) n[u.role] = (n[u.role] ?? 0) + 1;
    return n;
  }, [us]);
  const q = cari.trim().toLowerCase();
  const tampil = useMemo(() => (us ?? []).filter((u: any) =>
    (saring === "semua" || u.role === saring) && (!q || [u.nama, u.phone, u.noRumah ?? ""].join(" ").toLowerCase().includes(q))
  ), [us, saring, q]);

  // Hanya yang sedang tampil di pencarian/filter yang ikut terhapus; akun sendiri tidak bisa dipilih
  const bisaDipilih = tampil.filter((u: any) => u.phone !== saya);
  const terpilih = bisaDipilih.filter((u: any) => pilih?.has(u._id));
  const semuaTerpilih = bisaDipilih.length > 0 && terpilih.length === bisaDipilih.length;
  const centang = (id: string) => setPilih((lama) => {
    const baru = new Set(lama);
    if (!baru.delete(id)) baru.add(id);
    return baru;
  });

  const hapusTerpilih = () => {
    const ids = terpilih.map((u: any) => u._id);
    const nama = terpilih.slice(0, 5).map((u: any) => u.nama).join(", ") + (ids.length > 5 ? `, dan ${ids.length - 5} lainnya` : "");
    konfirmasi(`Hapus ${ids.length} akun?`, `${nama}.\n\nAkun dan perangkat loginnya dihapus permanen. Akun yang pernah mencatat transaksi dilewati.`, "Hapus", async () => {
      setProses(true);
      let jumlah = 0; const dilewati: any[] = [];
      try {
        for (let i = 0; i < ids.length; i += 50) {
          const r = await hapusMassal({ ids: ids.slice(i, i + 50) });
          jumlah += r.jumlah; dilewati.push(...r.dilewati);
        }
        setPilih(null);
        const rincian = dilewati.slice(0, 8).map((d) => `${d.nama}: ${d.alasan}`).join("\n");
        Alert.alert(`${jumlah} akun dihapus`, dilewati.length ? `${dilewati.length} dilewati.\n${rincian}` : undefined);
      } catch (e) {
        Alert.alert("Gagal", `${jumlah} akun sudah terhapus. ${pesanError(e)}`);
      }
      setProses(false);
    });
  };

  const menu = (u: any): SheetItem[] => {
    const diri = u.phone === saya;
    const isWarga = u.role === "warga";
    const ganti = (r: Role) => jalankan(() => ubah({ id: u._id, nama: u.nama, role: r, aktif: u.aktif }));
    return [
      { label: "Ubah nama", icon: "create-outline", onPress: () => setEditNama(u) },
      { label: "Reset PIN", ket: "Keluar dari semua perangkat dan dapat PIN awal baru", icon: "key-outline", onPress: () => konfirmasi("Reset PIN?", `${u.nama} akan keluar dari semua perangkat dan mendapat PIN awal baru yang wajib diganti.`, "Reset", async () => {
        const r = await jalankan(() => reset({ id: u._id }));
        if (r) tampilPin("PIN direset", u.nama, u.phone, r.pin, isWarga);
      }, false) },
      ...(diri ? [] : [{ label: u.aktif ? "Nonaktifkan" : "Aktifkan", ket: u.aktif ? "Tidak bisa masuk, riwayat tetap utuh" : undefined, icon: "power-outline" as const, onPress: () => { jalankan(() => ubah({ id: u._id, nama: u.nama, role: u.role, aktif: !u.aktif })); } }]),
      ...(isWarga || diri ? [] : PENGURUS.filter((k) => k !== u.role).map((k) => ({ label: `Jadikan ${label(k)}`, ket: KET_ROLE[k], icon: "swap-horizontal-outline" as const, onPress: () => { ganti(k); } }))),
      ...(diri ? [] : [{ label: "Hapus akun", icon: "trash-outline" as const, tone: "danger" as const, onPress: () => konfirmasi(`Hapus akun ${u.nama}?`, "Akun dan perangkat loginnya dihapus. Akun yang pernah mencatat transaksi tidak bisa dihapus (nonaktifkan saja).", "Hapus", () => { jalankan(() => hapus({ id: u._id })); }) }]),
    ];
  };

  return (<>
    <SearchBar value={cari} onChangeText={(t) => { setCari(t); setBanyak(HALAMAN); }} placeholder="Cari nama, nomor, atau rumah" />
    <Chips>
      <Chip label={`Semua (${jumlah.semua ?? 0})`} aktif={saring === "semua"} onPress={() => { setSaring("semua"); setBanyak(HALAMAN); }} />
      {SEMUA.map((k) => <Chip key={k} label={`${label(k)} (${jumlah[k] ?? 0})`} aktif={saring === k} onPress={() => { setSaring(k); setBanyak(HALAMAN); }} />)}
    </Chips>
    {!us ? <Tunggu /> : tampil.length === 0 ? <Kosong ikon="people-outline" teks="Tidak ada pengguna yang cocok." /> : (<>
      {pilih ? (
        <Card s={{ gap: 10 }}>
          <T b>{terpilih.length} akun dipilih</T>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Btn small kind="soft" label={semuaTerpilih ? "Kosongkan" : `Pilih semua (${bisaDipilih.length})`} disabled={proses} onPress={() => setPilih(new Set(semuaTerpilih ? [] : bisaDipilih.map((u: any) => u._id)))} s={{ flex: 1 }} />
            <Btn small kind="ghost" label="Batal" disabled={proses} onPress={() => setPilih(null)} />
          </View>
          <Btn small kind="danger" icon="trash-outline" label={`Hapus (${terpilih.length})`} loading={proses} disabled={!terpilih.length} onPress={hapusTerpilih} />
        </Card>
      ) : (<>
        <Btn small kind="ghost" icon="checkbox-outline" label="Pilih banyak" onPress={() => setPilih(new Set())} />
        <T size={12} c={C.muted} s={{ marginLeft: 4 }}>{tampil.length} pengguna. Ketuk untuk membuka menu.</T>
      </>)}
      {tampil.slice(0, banyak).map((u: any) => {
        const isWarga = u.role === "warga";
        return (
          <Card key={u._id} onPress={() => { if (!pilih) setBuka(u); else if (!proses && u.phone !== saya) centang(u._id); }}
            s={{ opacity: u.aktif ? 1 : 0.55, ...(pilih?.has(u._id) ? { borderColor: C.primary, backgroundColor: C.primarySoft } : null) }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {pilih && <Ionicons name={u.phone === saya ? "lock-closed-outline" : pilih.has(u._id) ? "checkbox" : "square-outline"} size={22} color={u.phone === saya ? C.muted : C.primaryDark} />}
              <Avatar nama={u.nama} />
              <View style={{ flex: 1, gap: 2 }}>
                <T b>{u.nama}{u.phone === saya ? " (Anda)" : ""}</T>
                <T size={13} c={C.muted}>{u.phone}{isWarga && u.noRumah ? ` · Rumah ${u.noRumah}` : ""}</T>
                {(!u.aktif || u.wajibGanti) && <T size={12} c={u.aktif ? C.warn : C.muted}>{!u.aktif ? "Dinonaktifkan" : "Belum mengganti PIN awal"}</T>}
              </View>
              <Badge label={label(u.role as Role)} tone={isWarga ? "muted" : "info"} />
            </View>
          </Card>
        );
      })}
      {tampil.length > banyak && <Btn kind="ghost" label={`Tampilkan lebih banyak (${tampil.length - banyak})`} onPress={() => setBanyak((n) => n + HALAMAN)} />}
    </>)}
    <Sheet tampil={!!buka} judul={buka?.nama} sub={buka ? `${label(buka.role as Role)} · ${buka.phone}` : undefined} items={buka ? menu(buka) : []} onTutup={() => setBuka(null)} />
    <IsianModal tampil={!!editNama} judul="Ubah nama pengguna" label="Nama" awal={editNama?.nama ?? ""} onBatal={() => setEditNama(null)}
      onOk={(n) => { const u = editNama; setEditNama(null); jalankan(() => ubah({ id: u._id, nama: n, role: u.role, aktif: u.aktif })); }} />
  </>);
}
