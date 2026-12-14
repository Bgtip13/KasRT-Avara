import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getUser, wajibRole, catat, gagal } from "./lib";

// Daftar polling + hasil. Satu akun satu suara; pilihan sendiri ikut dikembalikan sebagai "saya".
export const daftar = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const me = await getUser(ctx, token);
    const rows = await ctx.db.query("polling").order("desc").take(30);
    return await Promise.all(rows.map(async (p) => {
      const suara = await ctx.db.query("suara").withIndex("by_polling", (q) => q.eq("pollingId", p._id)).collect();
      const hitung = p.opsi.map((_, i) => suara.filter((s) => s.pilihan === i).length);
      const saya = suara.find((s) => s.userId === me._id)?.pilihan ?? null;
      return { _id: p._id, pertanyaan: p.pertanyaan, opsi: p.opsi, tutup: p.tutup, pembuat: p.pembuat, dibuat: p._creationTime, hitung, total: suara.length, saya };
    }));
  },
});

export const simpan = mutation({
  args: { token: v.string(), pertanyaan: v.string(), opsi: v.array(v.string()) },
  handler: async (ctx, { token, pertanyaan, opsi }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    const o = opsi.map((x) => x.trim()).filter(Boolean);
    if (!pertanyaan.trim()) throw gagal("Pertanyaan wajib diisi");
    if (o.length < 2) throw gagal("Isi minimal 2 pilihan");
    if (o.length > 6) throw gagal("Maksimal 6 pilihan");
    const id = await ctx.db.insert("polling", { pertanyaan: pertanyaan.trim(), opsi: o, tutup: false, pembuat: me.nama });
    await catat(ctx, me, "Buat polling", pertanyaan.trim());
    return id;
  },
});

export const pilih = mutation({
  args: { token: v.string(), pollingId: v.id("polling"), pilihan: v.number() },
  handler: async (ctx, { token, pollingId, pilihan }) => {
    const me = await getUser(ctx, token);
    const p = await ctx.db.get(pollingId);
    if (!p) throw gagal("Polling tidak ditemukan");
    if (p.tutup) throw gagal("Polling sudah ditutup");
    if (!Number.isInteger(pilihan) || pilihan < 0 || pilihan >= p.opsi.length) throw gagal("Pilihan tidak valid");
    const ada = await ctx.db.query("suara").withIndex("by_polling_user", (q) => q.eq("pollingId", pollingId).eq("userId", me._id)).unique();
    if (ada) await ctx.db.patch(ada._id, { pilihan });
    else await ctx.db.insert("suara", { pollingId, userId: me._id, pilihan });
  },
});

export const tutup = mutation({
  args: { token: v.string(), id: v.id("polling"), nilai: v.boolean() },
  handler: async (ctx, { token, id, nilai }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    const p = await ctx.db.get(id);
    if (!p) return;
    await ctx.db.patch(id, { tutup: nilai });
    await catat(ctx, me, nilai ? "Tutup polling" : "Buka polling", p.pertanyaan);
  },
});

export const hapus = mutation({
  args: { token: v.string(), id: v.id("polling") },
  handler: async (ctx, { token, id }) => {
    const me = await wajibRole(ctx, token, ["admin"]);
    const p = await ctx.db.get(id);
    if (!p) return;
    for (const s of await ctx.db.query("suara").withIndex("by_polling", (q) => q.eq("pollingId", id)).collect()) await ctx.db.delete(s._id);
    await ctx.db.delete(id);
    await catat(ctx, me, "Hapus polling", p.pertanyaan);
  },
});
