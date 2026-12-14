import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getUser, wajibRole, catat, gagal } from "./lib";

export const daftar = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await getUser(ctx, token);
    return (await ctx.db.query("kontak").collect()).sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama, "id"));
  },
});

export const simpan = mutation({
  args: { token: v.string(), id: v.optional(v.id("kontak")), nama: v.string(), telepon: v.string(), keterangan: v.optional(v.string()) },
  handler: async (ctx, { token, id, ...a }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    const telepon = a.telepon.replace(/[^\d+]/g, "");
    if (!a.nama.trim()) throw gagal("Nama wajib diisi");
    if (telepon.replace(/\D/g, "").length < 3) throw gagal("Nomor telepon tidak valid");
    const data = { nama: a.nama.trim(), telepon, keterangan: a.keterangan?.trim() || undefined };
    if (id) { await ctx.db.patch(id, data); await catat(ctx, me, "Ubah kontak penting", data.nama); return id; }
    const semua = await ctx.db.query("kontak").collect();
    const nid = await ctx.db.insert("kontak", { ...data, urutan: semua.reduce((m, k) => Math.max(m, k.urutan), 0) + 1 });
    await catat(ctx, me, "Tambah kontak penting", data.nama);
    return nid;
  },
});

export const hapus = mutation({
  args: { token: v.string(), id: v.id("kontak") },
  handler: async (ctx, { token, id }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    const k = await ctx.db.get(id);
    if (!k) return;
    await ctx.db.delete(id);
    await catat(ctx, me, "Hapus kontak penting", k.nama);
  },
});
