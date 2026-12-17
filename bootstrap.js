/* Obsidian TagKit - Zotero addon bootstrap (manifest v2, Zotero 7/8/9/10) */
var TagKit;

function log(msg) { Zotero.debug("[obsidian-tagkit] " + msg); }

function install() { log("installed"); }
function uninstall() { log("uninstalled"); }

async function startup({ id, version, rootURI }) {
  log("starting " + version);
  // 默认偏好（仅首次写入）
  const defaults = {
    "extensions.obsidiantagkit.vaultPath": "",
    "extensions.obsidiantagkit.vaultName": "Obsidian Vault",
    "extensions.obsidiantagkit.sfdiDir": "科研学习/深度贡献函数",
    "extensions.obsidiantagkit.robotDir": "四足机器人/笔记总结",
  };
  for (const [k, v] of Object.entries(defaults)) {
    try {
      const cur = Zotero.Prefs.get(k, true);
      if (cur === undefined) Zotero.Prefs.set(k, v, true);
    } catch (e) { log("pref init error " + k + ": " + e); }
  }

  // 加载核心脚本（var 全局在 Zotero 7+ 共享）
  Services.scriptloader.loadSubScript(rootURI + "content/scripts/tagmap.js");
  Services.scriptloader.loadSubScript(rootURI + "content/scripts/links.js");
  Services.scriptloader.loadSubScript(rootURI + "content/scripts/tags.js");

  // 注册设置面板
  Zotero.PreferencePanes.register({
    pluginID: "obsidian-tagkit@local.plugin",
    src: rootURI + "content/preferences.xhtml",
    label: "Obsidian TagKit",
    image: rootURI + "content/icon.png",
  });

  TagKit = {
    id, version, rootURI,
    addedIDs: [],
    addToWindow(window) {
      const doc = window.document;
      if (!doc || !window.ZoteroPane) return;
      const menu = doc.getElementById("zotero-itemmenu"); // 条目右键菜单
      if (!menu) { log("itemmenu not found"); return; }
      if (doc.getElementById("tagkit-menu-link")) return; // 已添加

      const mk = (elId, label, handler) => {
        const mi = doc.createXULElement("menuitem");
        mi.id = elId;
        mi.setAttribute("label", label);
        mi.addEventListener("command", handler);
        menu.appendChild(mi);
        this.addedIDs.push(elId);
      };
      mk("tagkit-menu-link", "TagKit: 生成 Obsidian 双向链接", () => TagKitLinks.runSelected());
      mk("tagkit-menu-tags", "TagKit: 合并/翻译标签(全库)", () => TagKitTags.runAll());
      log("menus added to window");
    },
    removeFromWindow(window) {
      const doc = window.document;
      for (const id of this.addedIDs) doc.getElementById(id)?.remove();
      this.addedIDs = [];
    },
    addToAllWindows() {
      for (const win of Zotero.getMainWindows()) {
        if (!win.ZoteroPane) continue;
        this.addToWindow(win);
      }
    },
    removeFromAllWindows() {
      for (const win of Zotero.getMainWindows()) {
        if (!win.ZoteroPane) continue;
        this.removeFromWindow(win);
      }
    },
  };
  TagKit.addToAllWindows();
  log("startup done");
}

function onMainWindowLoad({ window }) {
  if (TagKit) TagKit.addToWindow(window);
}
function onMainWindowUnload({ window }) {
  if (TagKit) TagKit.removeFromWindow(window);
}

function shutdown() {
  log("shutting down");
  if (TagKit) TagKit.removeFromAllWindows();
  TagKit = undefined;
}
