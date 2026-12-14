import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getUser, wajibRole, catat, gagal } from "./lib";

export const KATEGORI = ["Info", "Kegiatan", "Penting", "Keuangan"];

// Semua pengguna (termasuk warga) boleh membaca; yang disematkan tampil paling atas
export const daftar = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await getUser(ctx, token);
    const rows = await ctx.db.query("pengumuman").order("desc").take(60);
    return rows.sort((a, b) => Number(b.sematkan) - Number(a.sematkan) || b._creationTime - a._creationTime);
  },
});

export const simpan = mutation({
  args: { token: v.string(), id: v.optional(v.id("pengumuman")), judul: v.string(), isi: v.string(), kategori: v.string(), sematkan: v.boolean() },
  handler: async (ctx, { token, id, ...a }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    if (!a.judul.trim() || !a.isi.trim()) throw gagal("Judul dan isi wajib diisi");
    if (!KATEGORI.includes(a.kategori)) throw gagal("Kategori tidak dikenal");
    const data = { ...a, judul: a.judul.trim(), isi: a.isi.trim() };
    if (id) { await ctx.db.patch(id, data); await catat(ctx, me, "Ubah pengumuman", data.judul); return id; }
    const nid = await ctx.db.insert("pengumuman", { ...data, pembuat: me.nama });
    await catat(ctx, me, "Buat pengumuman", data.judul);
    return nid;
  },
});

export const sematkan = mutation({
  args: { token: v.string(), id: v.id("pengumuman"), nilai: v.boolean() },
  handler: async (ctx, { token, id, nilai }) => {
    await wajibRole(ctx, token, ["admin"]);
    await ctx.db.patch(id, { sematkan: nilai });
  },
});

export const hapus = mutation({
  args: { token: v.string(), id: v.id("pengumuman") },
  handler: async (ctx, { token, id }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    const p = await ctx.db.get(id);
    if (!p) return;
    await ctx.db.delete(id);
    await catat(ctx, me, "Hapus pengumuman", p.judul);
  },
});
