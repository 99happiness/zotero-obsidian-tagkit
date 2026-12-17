/* Obsidian TagKit - 双向链接模块
 * 右键条目 -> 生成/更新 Obsidian 双向链接
 *  - md 头部写 Zotero PDF/条目 deeplink
 *  - 条目 Extra 写 obsidian:// 打开 md
 */
var TagKitLinks = (function () {
  "use strict";

  const ZMARK = "<!-- ZOTERO_LINK_START -->";
  const ZEND = "<!-- ZOTERO_LINK_END -->";
  const EXTRA_TAG = "[Obsidian]";
  const PREFIX = "[obsidian-tagkit] ";

  function log(msg) { Zotero.debug(PREFIX + msg); }

  function prefs() {
    return {
      vault: Zotero.Prefs.get("extensions.obsidiantagkit.vaultPath", true) || "",
      vaultName: Zotero.Prefs.get("extensions.obsidiantagkit.vaultName", true) || "Obsidian Vault",
      sfdiDir: Zotero.Prefs.get("extensions.obsidiantagkit.sfdiDir", true) || "科研学习/深度贡献函数",
      robotDir: Zotero.Prefs.get("extensions.obsidiantagkit.robotDir", true) || "四足机器人/笔记总结",
    };
  }

  function obsidianURI(relPath) {
    const vaultName = encodeURIComponent(prefs().vaultName);
    const file = relPath.split(/[\\/]/).map(encodeURIComponent).join("/");
    return `obsidian://open?vault=${vaultName}&file=${file}`;
  }

  function zoteroPdfLink(attKey) {
    return `zotero://open-pdf/library/items/${attKey}`;
  }
  function zoteroItemLink(key) {
    return `zotero://select/library/items/${key}`;
  }

  function buildBlock(item, attKey, mdName) {
    return [
      ZMARK,
      `> [打开 Zotero PDF](${zoteroPdfLink(attKey)})`,
      `> [打开 Zotero 条目](${zoteroItemLink(item.key)})`,
      `> [Obsidian 笔记]: ${mdName}`,
      ZEND,
    ].join("\n");
  }

  // 用 Zotero.File 官方 API 读写（Zotero 7+）
  async function readFile(path) {
    return await Zotero.File.getContentsAsync(path);
  }
  async function writeFile(path, text) {
    await Zotero.File.putContentsAsync(path, text);
  }

  function insertBlock(text, block) {
    if (text.includes(ZMARK) && text.includes(ZEND)) {
      const re = new RegExp(escapeRE(ZMARK) + "[\\s\\S]*?" + escapeRE(ZEND));
      return text.replace(re, block);
    }
    // 保留 frontmatter
    if (text.startsWith("---")) {
      const m = text.match(/^---\n[\s\S]*?\n---\n/);
      if (m) return m[0] + block + "\n\n" + text.slice(m[0].length);
    }
    return block + "\n\n" + text;
  }
  function escapeRE(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // 在 Vault 里查找与条目匹配的 md（按文件名包含：作者姓+年份 或 中文标题）
  async function findMd(item) {
    const p = prefs();
    if (!p.vault) return null;
    const title = item.getField("title") || "";
    const creators = item.getCreators().map(c => (c.lastName || "")).join(" ");
    const year = (item.getField("date") || "").match(/\d{4}/)?.[0] || "";
    const isCN = /[\u4e00-\u9fff]/.test(title);

    const candidates = []; // {path, name}
    const dirs = [p.sfdiDir, p.robotDir].filter(Boolean);
    const leaf = (s) => s.replace(/\\/g, "/").split("/").pop();
    for (const d of dirs) {
      const root = p.vault + "/" + d;
      let entries = [];
      try { entries = await IOUtils.getChildren(root); } catch (e) { continue; }
      for (const ent of entries) {
        // IOUtils.getChildren 在 Zotero 中返回路径字符串
        const child = typeof ent === "string" ? ent : ent.path;
        let stat;
        try { stat = await IOUtils.stat(child); } catch (e) { continue; }
        if (stat.isDirectory || stat.directory) {
          let sub = [];
          try { sub = await IOUtils.getChildren(child); } catch (e) { continue; }
          for (const s of sub) {
            const sp = typeof s === "string" ? s : s.path;
            if (sp.endsWith(".md")) candidates.push({ path: sp, name: leaf(sp) });
          }
        } else if (child.endsWith(".md")) {
          candidates.push({ path: child, name: leaf(child) });
        }
      }
    }

    let best = null, bestScore = 0;
    for (const f of candidates) {
      const name = f.name.replace(/\.md$/, "");
      let score = 0;
      if (isCN) {
        const core = name.replace(/^\d+_/, "");
        const t = title.slice(0, 12);
        if (core.slice(0, 12) === t || core.includes(t)) score = 10;
      } else {
        const parts = name.split("_");
        const sur = (parts[1] || "").toLowerCase();
        if (sur && sur.slice(0, 5) && creators.toLowerCase().includes(sur.slice(0, 5))) score += 4;
        if (year && name.includes(year)) score += 3;
        const tw = (title.toLowerCase().match(/[a-z]{4,}/g) || []).slice(0, 6);
        const hit = tw.filter(w => name.toLowerCase().includes(w.slice(0, 5))).length;
        score += Math.min(hit, 4) * 1.5;
      }
      if (score > bestScore) { bestScore = score; best = f; }
    }
    return bestScore >= 3 ? best : null;
  }

  async function processItem(item) {
    if (item.isRegularItem && !item.isRegularItem()) return { ok: false, msg: "非普通条目" };
    const atts = item.getAttachments();
    const pdfAtts = atts.map(id => Zotero.Items.get(id)).filter(a => a && a.attachmentContentType === "application/pdf");
    if (!pdfAtts.length) return { ok: false, msg: "无 PDF 附件" };
    const attKey = pdfAtts[0].key;

    const md = await findMd(item);
    if (!md) return { ok: false, msg: "未找到匹配 md（检查 Vault 路径/目录设置）" };

    // md 头部写链接
    const mdName = md.name;
    const old = await readFile(md.path);
    const block = buildBlock(item, attKey, mdName);
    const updated = insertBlock(old, block);
    if (updated !== old) await writeFile(md.path, updated);

    // 条目 Extra 写 obsidian 链接（相对 Vault 路径）
    const p = prefs();
    let rel = md.path.replace(/\\/g, "/");
    const vr = p.vault.replace(/\\/g, "/").replace(/\/$/, "");
    if (rel.startsWith(vr + "/")) rel = rel.slice(vr.length + 1);
    const link = `${EXTRA_TAG} ${mdName}: ${obsidianURI(rel)}`;
    let extra = item.getField("extra") || "";
    if (!extra.includes(EXTRA_TAG) || !extra.includes(mdName)) {
      item.setField("extra", extra.trim() + (extra.trim() ? "\n" : "") + link);
      await item.saveTx();
    }
    return { ok: true, msg: `已链接: ${mdName} (PDF ${attKey})` };
  }

  async function runSelected() {
    const pane = Zotero.getActiveZoteroPane();
    const items = pane.getSelectedItems();
    if (!items.length) { Zotero.alert(null, "Obsidian TagKit", "请先选中至少一个文献条目。"); return; }
    let ok = 0, fail = 0, msgs = [];
    for (const it of items) {
      try {
        const r = await processItem(it);
        if (r.ok) ok++; else { fail++; msgs.push((it.getField("title") || "").slice(0, 30) + ": " + r.msg); }
      } catch (e) { fail++; msgs.push("错误: " + e.message); log("processItem error: " + e); }
    }
    Zotero.alert(null, "Obsidian TagKit - 双向链接", `完成 ${ok} 条，失败 ${fail} 条。\n` + msgs.slice(0, 8).join("\n"));
  }

  return { runSelected, prefs };
})();
