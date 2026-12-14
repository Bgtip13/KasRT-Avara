import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getUser, wajibRole, catat, gagal } from "./lib";

// Alur status: laporan/bantuan Baru -> Diproses -> Selesai; surat Menunggu -> Disetujui/Ditolak -> Selesai
const STATUS = {
  lapor: ["Baru", "Diproses", "Selesai"],
  bantuan: ["Baru", "Diproses", "Selesai"],
  surat: ["Menunggu", "Disetujui", "Ditolak", "Selesai"],
} as const;
const tipeV = v.union(v.literal("lapor"), v.literal("bantuan"), v.literal("surat"));
const PENGURUS = ["admin", "pengawas"] as const;

// Pengajuan milik akun sendiri
export const saya = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const me = await getUser(ctx, token);
    return await ctx.db.query("layanan").withIndex("by_user", (q) => q.eq("userId", me._id)).order("desc").take(50);
  },
});

// Kotak masuk pengurus: semua pengajuan, yang belum selesai di atas
export const kotakMasuk = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await wajibRole(ctx, token, [...PENGURUS]);
    const rows = await ctx.db.query("layanan").order("desc").take(150);
    const selesai = (s: string) => s === "Selesai" || s === "Ditolak";
    rows.sort((a, b) => Number(selesai(a.status)) - Number(selesai(b.status)) || b._creationTime - a._creationTime);
    return { baru: rows.filter((r) => r.status === "Baru" || r.status === "Menunggu").length, rows };
  },
});

export const buat = mutation({
  args: { token: v.string(), tipe: tipeV, judul: v.string(), kategori: v.optional(v.string()), lokasi: v.optional(v.string()), deskripsi: v.string() },
  handler: async (ctx, { token, ...a }) => {
    const me = await getUser(ctx, token);
    const judul = a.judul.trim(), deskripsi = a.deskripsi.trim();
    if (!judul) throw gagal(a.tipe === "lapor" ? "Judul laporan wajib diisi" : "Jenis wajib dipilih");
    if (!deskripsi) throw gagal(a.tipe === "surat" ? "Keperluan wajib diisi" : "Deskripsi wajib diisi");
    if (judul.length > 120 || deskripsi.length > 1000 || (a.lokasi?.length ?? 0) > 120 || (a.kategori?.length ?? 0) > 60) throw gagal("Isian terlalu panjang");
    const aktif = (await ctx.db.query("layanan").withIndex("by_user", (q) => q.eq("userId", me._id)).collect()).filter((x) => x.status === "Baru" || x.status === "Menunggu");
    if (aktif.length >= 15) throw gagal("Masih ada banyak pengajuan yang belum ditanggapi. Tunggu pengurus menanggapi dulu.");
    const w = me.wargaId ? await ctx.db.get(me.wargaId) : null;
    const id = await ctx.db.insert("layanan", {
      tipe: a.tipe, judul, kategori: a.kategori?.trim() || undefined, lokasi: a.lokasi?.trim() || undefined, deskripsi,
      status: a.tipe === "surat" ? "Menunggu" : "Baru", userId: me._id, pemohon: me.nama, noRumah: w?.noRumah, catatan: [],
    });
    return id;
  },
});

// Pengurus: ubah status dan/atau beri tanggapan
export const tanggapi = mutation({
  args: { token: v.string(), id: v.id("layanan"), status: v.optional(v.string()), catatan: v.optional(v.string()) },
  handler: async (ctx, { token, id, status, catatan }) => {
    const me = await wajibRole(ctx, token, [...PENGURUS]);
    const r = await ctx.db.get(id);
    if (!r) throw gagal("Pengajuan tidak ditemukan");
    if (status && !(STATUS[r.tipe] as readonly string[]).includes(status)) throw gagal("Status tidak valid");
    const teks = catatan?.trim();
    if (teks && teks.length > 500) throw gagal("Tanggapan terlalu panjang (maks. 500 huruf)");
    if (!status && !teks) throw gagal("Isi tanggapan atau pilih status");
    await ctx.db.patch(id, {
      ...(status ? { status } : {}),
      catatan: teks ? [...r.catatan, { oleh: me.nama, teks, waktu: Date.now() }] : r.catatan,
    });
    await catat(ctx, me, "Tanggapi pengajuan", `${r.judul} (${r.pemohon})${status ? " → " + status : ""}`);
  },
});

// Pemohon boleh membatalkan selama belum ditanggapi
export const batalkan = mutation({
  args: { token: v.string(), id: v.id("layanan") },
  handler: async (ctx, { token, id }) => {
    const me = await getUser(ctx, token);
    const r = await ctx.db.get(id);
    if (!r || r.userId !== me._id) throw gagal("Pengajuan tidak ditemukan");
    if (r.status !== "Baru" && r.status !== "Menunggu") throw gagal("Pengajuan sudah ditanggapi dan tidak bisa dibatalkan");
    await ctx.db.delete(id);
  },
});
