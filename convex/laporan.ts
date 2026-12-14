import { query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { wajibStaf, ringkasKas, hitungTunggakan, hariIni, bulanIni, gagal } from "./lib";

export const dashboard = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await wajibStaf(ctx, token);
    const bulan = bulanIni();
    const kasAktif = (await ctx.db.query("jenisKas").collect()).filter((k) => k.aktif).sort((a, b) => a.urutan - b.urutan);
    const wargaAktif = (await ctx.db.query("warga").collect()).filter((w) => w.aktif).length;
    const tagBulan = await ctx.db.query("tagihan").withIndex("by_periode", (q) => q.eq("periode", bulan)).collect();
    let totalSaldo = 0;
    const kas = [];
    for (const k of kasAktif) {
      const all = await ringkasKas(ctx, k, "0000-00-00", "9999-99-99");
      const bln = await ringkasKas(ctx, k, bulan + "-01", bulan + "-31");
      totalSaldo += all.saldoAkhir;
      const lunas = tagBulan.filter((t) => t.kasId === k._id && t.terbayar >= t.nominal).length;
      kas.push({ _id: k._id, nama: k.nama, periode: k.periode, saldo: all.saldoAkhir, masukBulan: bln.masuk, keluarBulan: bln.keluar, belumBayar: k.periode === "bulanan" ? Math.max(0, wargaAktif - lunas) : null });
    }
    // Tren 6 bulan terakhir
    const bulanList: string[] = [];
    const d = new Date(Date.now() + 7 * 3600e3);
    for (let i = 5; i >= 0; i--) bulanList.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
    const mulai = bulanList[0] + "-01";
    const pm = (await ctx.db.query("pembayaran").withIndex("by_tanggal", (q) => q.gte("tanggal", mulai)).collect()).filter((x) => !x.batal);
    const pk = (await ctx.db.query("pengeluaran").withIndex("by_tanggal", (q) => q.gte("tanggal", mulai)).collect()).filter((x) => !x.batal);
    const tren = bulanList.map((b) => ({
      bulan: b,
      masuk: pm.filter((x) => x.tanggal.startsWith(b)).reduce((s, x) => s + x.jumlah, 0),
      keluar: pk.filter((x) => x.tanggal.startsWith(b)).reduce((s, x) => s + x.jumlah, 0),
    }));
    const acara = await ctx.db.query("event").withIndex("by_tanggal", (q) => q.gte("tanggal", hariIni())).first();
    return { totalSaldo, kas, tren, acara, wargaAktif };
  },
});

export const bulanan = query({
  args: { token: v.string(), bulan: v.string() },
  handler: async (ctx, { token, bulan }) => {
    await wajibStaf(ctx, token);
    const dari = bulan + "-01", sampai = bulan + "-31";
    const kasAktif = (await ctx.db.query("jenisKas").collect()).sort((a, b) => a.urutan - b.urutan);
    const kas = [];
    for (const k of kasAktif) kas.push({ _id: k._id, nama: k.nama, ...(await ringkasKas(ctx, k, dari, sampai)) });
    const nama = new Map(kasAktif.map((k) => [k._id, k.nama] as const));
    const pm = (await ctx.db.query("pembayaran").withIndex("by_tanggal", (q) => q.gte("tanggal", dari).lte("tanggal", sampai)).collect()).filter((x) => !x.batal);
    const pk = (await ctx.db.query("pengeluaran").withIndex("by_tanggal", (q) => q.gte("tanggal", dari).lte("tanggal", sampai)).collect()).filter((x) => !x.batal);
    const pembayaran = await Promise.all(pm.map(async (p) => ({ tanggal: p.tanggal, kas: nama.get(p.kasId) ?? "?", warga: (await ctx.db.get(p.wargaId))?.nama ?? "?", noRumah: (await ctx.db.get(p.wargaId))?.noRumah ?? "", jumlah: p.jumlah })));
    const pengeluaran = pk.map((p) => ({ tanggal: p.tanggal, kas: nama.get(p.kasId) ?? "?", keterangan: p.keterangan, jumlah: p.jumlah }));
    return { kas, pembayaran: pembayaran.sort((a, b) => (a.tanggal < b.tanggal ? -1 : 1)), pengeluaran: pengeluaran.sort((a, b) => (a.tanggal < b.tanggal ? -1 : 1)) };
  },
});

export const tunggakan = query({
  args: { token: v.string(), kasId: v.optional(v.id("jenisKas")) },
  handler: async (ctx, a) => {
    await wajibStaf(ctx, a.token);
    return await hitungTunggakan(ctx, bulanIni(), a.kasId);
  },
});

// Status iuran bulanan: siapa sudah/belum/sebagian bayar pada satu bulan, plus jejak 6 bulan terakhir per warga.
export const statusIuran = query({
  args: { token: v.string(), bulan: v.string(), kasId: v.optional(v.id("jenisKas")) },
  handler: async (ctx, { token, bulan, kasId }) => {
    await wajibStaf(ctx, token);
    const kasAll = (await ctx.db.query("jenisKas").collect()).filter((k) => k.aktif && k.periode === "bulanan").sort((a, b) => a.urutan - b.urutan);
    const idKas = new Set<Id<"jenisKas">>(kasAll.filter((k) => !kasId || k._id === kasId).map((k) => k._id));
    const warga = (await ctx.db.query("warga").collect()).filter((w) => w.aktif);
    const [y, m] = bulan.split("-").map(Number);
    const daftarBulan: string[] = [];
    for (let i = 5; i >= 0; i--) daftarBulan.push(new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
    const per = new Map<string, Map<string, { nominal: number; terbayar: number }>>();
    const namaKas = new Map<string, string>(kasAll.map((k) => [k._id, k.nama]));
    const rinci = new Map<string, { kas: string; nominal: number; terbayar: number }[]>();
    for (const b of daftarBulan) {
      const mp = new Map<string, { nominal: number; terbayar: number }>();
      for (const t of await ctx.db.query("tagihan").withIndex("by_periode", (q) => q.eq("periode", b)).collect()) {
        if (!idKas.has(t.kasId)) continue;
        const x = mp.get(t.wargaId) ?? { nominal: 0, terbayar: 0 };
        x.nominal += t.nominal; x.terbayar += Math.min(t.terbayar, t.nominal);
        mp.set(t.wargaId, x);
        if (b === bulan) rinci.set(t.wargaId, [...(rinci.get(t.wargaId) ?? []), { kas: namaKas.get(t.kasId) ?? "Kas", nominal: t.nominal, terbayar: Math.min(t.terbayar, t.nominal) }]);
      }
      per.set(b, mp);
    }
    const st = (x?: { nominal: number; terbayar: number }) => !x ? "none" : x.terbayar >= x.nominal ? "lunas" : x.terbayar > 0 ? "sebagian" : "belum";
    const urut: Record<string, number> = { belum: 0, sebagian: 1, lunas: 2, none: 3 };
    const baris = warga.map((w) => {
      const x = per.get(bulan)?.get(w._id);
      return {
        _id: w._id, nama: w.nama, noRumah: w.noRumah, noWa: w.noWa, status: st(x),
        nominal: x?.nominal ?? 0, terbayar: x?.terbayar ?? 0, kurang: x ? x.nominal - x.terbayar : 0,
        jejak: daftarBulan.map((b) => st(per.get(b)?.get(w._id))),
        rincian: rinci.get(w._id) ?? [],
      };
    }).sort((a, b) => urut[a.status] - urut[b.status] || a.noRumah.localeCompare(b.noRumah, "id", { numeric: true }));
    const hitung = (s: string) => baris.filter((r) => r.status === s).length;
    return {
      kas: kasAll.map((k) => ({ _id: k._id, nama: k.nama })),
      daftarBulan,
      baris,
      ringkas: {
        lunas: hitung("lunas"), sebagian: hitung("sebagian"), belum: hitung("belum"), none: hitung("none"),
        target: baris.reduce((s, r) => s + r.nominal, 0), terkumpul: baris.reduce((s, r) => s + r.terbayar, 0),
      },
    };
  },
});

// Ringkasan iuran satu tahun: per bulan berapa warga lunas / sebagian / belum, plus total terkumpul dan target.
export const statusIuranTahun = query({
  args: { token: v.string(), tahun: v.string(), kasId: v.optional(v.id("jenisKas")) },
  handler: async (ctx, { token, tahun, kasId }) => {
    await wajibStaf(ctx, token);
    if (!/^\d{4}$/.test(tahun)) throw gagal("Tahun tidak valid");
    const kasAll = (await ctx.db.query("jenisKas").collect()).filter((k) => k.aktif && k.periode === "bulanan").sort((a, b) => a.urutan - b.urutan);
    const idKas = new Set<Id<"jenisKas">>(kasAll.filter((k) => !kasId || k._id === kasId).map((k) => k._id));
    const aktif = new Set<string>((await ctx.db.query("warga").collect()).filter((w) => w.aktif).map((w) => w._id));
    const bulan = [];
    for (let m = 1; m <= 12; m++) {
      const b = `${tahun}-${String(m).padStart(2, "0")}`;
      const per = new Map<string, { nominal: number; terbayar: number }>();
      for (const t of await ctx.db.query("tagihan").withIndex("by_periode", (q) => q.eq("periode", b)).collect()) {
        if (!idKas.has(t.kasId) || !aktif.has(t.wargaId)) continue;
        const x = per.get(t.wargaId) ?? { nominal: 0, terbayar: 0 };
        x.nominal += t.nominal; x.terbayar += Math.min(t.terbayar, t.nominal);
        per.set(t.wargaId, x);
      }
      let lunas = 0, sebagian = 0, belum = 0, target = 0, terkumpul = 0;
      for (const x of per.values()) {
        target += x.nominal; terkumpul += x.terbayar;
        if (x.terbayar >= x.nominal) lunas++; else if (x.terbayar > 0) sebagian++; else belum++;
      }
      bulan.push({ bulan: b, lunas, sebagian, belum, target, terkumpul, ada: per.size > 0 });
    }
    return {
      kas: kasAll.map((k) => ({ _id: k._id, nama: k.nama })),
      bulan,
      total: {
        target: bulan.reduce((a, x) => a + x.target, 0), terkumpul: bulan.reduce((a, x) => a + x.terkumpul, 0),
        bulanLunas: bulan.filter((x) => x.ada && x.belum + x.sebagian === 0).length,
        belumLunas: bulan.reduce((a, x) => a + x.belum + x.sebagian, 0),
      },
    };
  },
});
