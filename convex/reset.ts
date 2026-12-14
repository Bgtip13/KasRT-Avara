import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { wajibRole, hashPin, catat, gagal } from "./lib";

// Reset data oleh admin. Bagian yang saling merujuk ikut terhapus supaya tidak ada data yatim.
const BAGIAN = ["tagihanKosong", "keuangan", "pengeluaran", "acara", "qris", "pengumuman", "polling", "kontak", "layanan", "log", "warga", "kas", "akun"];
const IKUT: Record<string, string[]> = {
  keuangan: ["qris"],
  warga: ["keuangan", "qris", "acara"],
  kas: ["keuangan", "qris", "pengeluaran"],
  akun: ["keuangan", "qris", "pengeluaran", "layanan", "log"],
};

// Jumlah data per bagian, untuk ditampilkan di daftar centang
export const ringkasan = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await wajibRole(ctx, token, ["admin"]);
    const n = async (t: string) => (await ctx.db.query(t as any).collect()).length;
    const tagihan = await ctx.db.query("tagihan").collect();
    return {
      tagihanKosong: tagihan.filter((t) => t.terbayar === 0).length,
      tagihan: tagihan.length,
      pembayaran: await n("pembayaran"), pengeluaran: await n("pengeluaran"), acara: await n("event"), qris: await n("pengajuan"),
      pengumuman: await n("pengumuman"), polling: await n("polling"), kontak: await n("kontak"), layanan: await n("layanan"),
      log: await n("log"), warga: await n("warga"), kas: await n("jenisKas"),
      akun: (await ctx.db.query("users").collect()).filter((u) => u.role !== "admin").length,
    };
  },
});

// Dijalankan berulang dari aplikasi sampai selesai=true (tiap panggilan menghapus paling banyak ~250 data)
export const eksekusi = mutation({
  args: { token: v.string(), pin: v.string(), bagian: v.array(v.string()) },
  handler: async (ctx, { token, pin, bagian }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    if (me.terkunciSampai && me.terkunciSampai > Date.now()) return { ok: false as const, pesan: "Akun terkunci sementara. Coba lagi nanti." };
    if ((await hashPin(pin, me.pinSalt)) !== me.pinHash) {
      const n = (me.gagal ?? 0) + 1;
      await ctx.db.patch(me._id, n >= 5 ? { gagal: 0, terkunciSampai: Date.now() + 15 * 60000 } : { gagal: n });
      return { ok: false as const, pesan: "PIN salah" };
    }
    if (me.gagal) await ctx.db.patch(me._id, { gagal: 0 });

    const pilih = new Set<string>();
    for (const b of bagian) {
      if (!BAGIAN.includes(b)) throw gagal("Bagian tidak dikenal");
      pilih.add(b);
      for (const x of IKUT[b] ?? []) pilih.add(x);
    }
    if (pilih.size === 0) throw gagal("Pilih minimal satu bagian");

    let sisa = 250, jumlah = 0, selesai = true;
    const tahap = async (aktif: boolean, ambil: (n: number) => Promise<any[]>, hapus?: (r: any) => Promise<void>) => {
      if (!aktif || !selesai) return;
      if (sisa <= 0) { selesai = false; return; }
      const n = sisa;
      const rows = await ambil(n);
      for (const r of rows) { if (hapus) await hapus(r); await ctx.db.delete(r._id); }
      sisa -= rows.length; jumlah += rows.length;
      if (rows.length >= n) selesai = false;
    };
    const hapusFile = async (id?: any) => { if (id) { try { await ctx.storage.delete(id); } catch {} } };

    await tahap(pilih.has("qris"), (n) => ctx.db.query("pengajuan").take(n), (r) => hapusFile(r.buktiId));
    await tahap(pilih.has("keuangan"), (n) => ctx.db.query("pembayaran").take(n));
    await tahap(pilih.has("keuangan"), (n) => ctx.db.query("tagihan").take(n));
    await tahap(!pilih.has("keuangan") && pilih.has("tagihanKosong"), (n) => ctx.db.query("tagihan").filter((q) => q.eq(q.field("terbayar"), 0)).take(n));
    await tahap(pilih.has("pengeluaran"), (n) => ctx.db.query("pengeluaran").take(n), (r) => hapusFile(r.fotoId));
    await tahap(pilih.has("acara"), (n) => ctx.db.query("antrean").take(n));
    await tahap(pilih.has("acara"), (n) => ctx.db.query("event").take(n));
    await tahap(pilih.has("pengumuman"), (n) => ctx.db.query("pengumuman").take(n));
    await tahap(pilih.has("kontak"), (n) => ctx.db.query("kontak").take(n));
    await tahap(pilih.has("polling"), (n) => ctx.db.query("suara").take(n));
    await tahap(pilih.has("polling"), (n) => ctx.db.query("polling").take(n));
    await tahap(pilih.has("layanan"), (n) => ctx.db.query("layanan").take(n));
    await tahap(pilih.has("log"), (n) => ctx.db.query("log").take(n));
    await tahap(pilih.has("warga"), (n) => ctx.db.query("warga").take(n), async (w) => {
      for (const u of await ctx.db.query("users").withIndex("by_warga", (q) => q.eq("wargaId", w._id)).collect()) await ctx.db.patch(u._id, { wargaId: undefined });
    });
    await tahap(pilih.has("kas"), (n) => ctx.db.query("jenisKas").take(n), (k) => hapusFile(k.qrisId));
    await tahap(pilih.has("akun"), (n) => ctx.db.query("users").filter((q) => q.neq(q.field("role"), "admin")).take(Math.max(1, Math.floor(n / 4))), async (u) => {
      for (const s of await ctx.db.query("sessions").withIndex("by_user", (q) => q.eq("userId", u._id)).collect()) await ctx.db.delete(s._id);
      for (const d of await ctx.db.query("devices").withIndex("by_user", (q) => q.eq("userId", u._id)).collect()) await ctx.db.delete(d._id);
      for (const sv of await ctx.db.query("suara").collect()) if (sv.userId === u._id) await ctx.db.delete(sv._id);
    });

    if (selesai) {
      // petugas kas yang akunnya sudah dihapus dibuang dari daftar penanggung jawab
      if (pilih.has("akun") && !pilih.has("kas")) {
        const ada = new Set((await ctx.db.query("users").collect()).map((u) => u._id));
        for (const k of await ctx.db.query("jenisKas").collect()) {
          const baru = k.petugasIds.filter((id) => ada.has(id));
          if (baru.length !== k.petugasIds.length) await ctx.db.patch(k._id, { petugasIds: baru });
        }
      }
      await catat(ctx, me, "Reset data", [...pilih].join(", "));
    }
    return { ok: true as const, selesai, dihapus: jumlah };
  },
});
