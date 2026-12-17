/* Obsidian TagKit - 标签合并与翻译模块
 * 依据 TAG_MAP（见 tagmap.js）把所有条目标签合并同义、译为中文。
 * 全库操作；写入前自动备份标签快照到 Zotero 数据目录。
 */
var TagKitTags = (function () {
  "use strict";
  const PREFIX = "[obsidian-tagkit] ";
  function log(m) { Zotero.debug(PREFIX + m); }

  // TAG_MAP 来自 tagmap.js（286 条已验证映射）
  function normalizeTag(name) {
    if (typeof TAG_MAP === "undefined") return name;
    return TAG_MAP[name] !== undefined ? TAG_MAP[name] : name;
  }

  async function backupTags() {
    try {
      const all = Zotero.Tags.getAll();
      const dataDir = Zotero.DataDirectory.directories?.zotero
        || Zotero.Prefs.get("extensions.zotero.dataDir", true) || "";
      const lines = all.map(t => t.name || t);
      const path = dataDir.replace(/\\/g, "/").replace(/\/$/, "")
        + "/obsidian-tagkit-tag-backup-" + Date.now() + ".txt";
      await Zotero.File.putContentsAsync(path, lines.join("\n"));
      log("标签备份: " + path);
      return path;
    } catch (e) { log("备份失败(继续): " + e); return null; }
  }

  async function runAll() {
    const ok = Zotero.alert(null, "Obsidian TagKit - 标签规范化",
      "即将对全库标签执行：同义合并 + 英文译中文。\n\n" +
      "会先备份标签清单。此操作修改所有条目的标签，建议先关闭同步或做好库备份。\n\n确定继续？");
    if (!ok) return;

    await backupTags();

    const ids = await Zotero.Items.getAll();
    const stat = { items: 0, tagsChanged: 0, added: 0, removed: 0 };
    for (const id of ids) {
      const item = Zotero.Items.get(id);
      if (!item || !item.isRegularItem()) continue;
      const oldTags = item.getTags().map(t => ({ tag: t.tag, type: t.type }));
      const seen = new Set();
      const newTags = [];
      for (const t of oldTags) {
        const nt = normalizeTag(t.tag);
        const key = nt;
        if (seen.has(key)) { stat.removed++; continue; }
        seen.add(key);
        if (nt !== t.tag) stat.tagsChanged++;
        newTags.push({ tag: nt, type: t.type });
      }
      if (JSON.stringify(oldTags) !== JSON.stringify(newTags)) {
        item.setTags(newTags);
        await item.saveTx();
        stat.items++;
      }
    }
    Zotero.alert(null, "Obsidian TagKit - 完成",
      `处理条目 ${stat.items} 个，标签改名 ${stat.tagsChanged} 处，去重 ${stat.removed} 处。\n` +
      `重启 Zotero 后可在标签面板看到合并结果。`);
    log("done " + JSON.stringify(stat));
  }

  return { runAll, normalizeTag };
})();
