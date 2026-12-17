# Obsidian TagKit (Zotero 插件)

为 Zotero + Obsidian 文献管理工作流设计的插件，提供两个功能：

1. **Obsidian 双向链接**：为选中的 Zotero 条目，在其对应的 markdown 笔记头部写入「打开 Zotero PDF / 条目」的 deeplink，同时在条目的 Extra 字段写入 `obsidian://` 打开链接。实现 Zotero PDF ↔ Obsidian md 互相跳转。
2. **标签合并与翻译**：一键对全库标签做同义合并 + 英文标签译为中文（内置 286 条已验证映射表），执行前自动备份标签清单。

## 兼容性

- Zotero 7 / 8 / 9 / 10
- 需要 Obsidian 已安装且 `zotero://`、`obsidian://` 协议已注册（正常安装会自动注册）

## 安装

1. 从 Releases 下载 `obsidian-tagkit.xpi`（不要解压）。
2. Zotero → 工具 → 插件 → 齿轮菜单 → 「从文件安装插件…」→ 选中 `.xpi`。
3. 重启 Zotero。

## 配置

工具 → 插件 → Obsidian TagKit → 设置：

| 项 | 说明 | 示例 |
|---|---|---|
| Obsidian Vault 路径 | 库根目录绝对路径 | `C:\Path\To\Obsidian Vault` |
| Vault 名称 | Obsidian 中显示的库名 | `Obsidian Vault` |
| 深度贡献函数 md 目录 | 相对 Vault 根，用 `/` | `科研学习/深度贡献函数` |
| 四足机器人 md 目录 | 相对 Vault 根 | `四足机器人/笔记总结` |

## 使用

**双向链接**：选中一个或多个文献条目（需有 PDF 附件）→ 右键 → `TagKit: 生成 Obsidian 双向链接`。

插件会在两个 md 目录（含其子目录）里按「作者姓+年份」或「中文标题」匹配 md 文件，匹配到后：
- md 头部写入：
  ```markdown
  <!-- ZOTERO_LINK_START -->
  > [打开 Zotero PDF](zotero://open-pdf/library/items/<附件key>)
  > [打开 Zotero 条目](zotero://select/library/items/<条目key>)
  <!-- ZOTERO_LINK_END -->
  ```
- 条目 Extra 追加：`[Obsidian] 文件名.md: obsidian://open?vault=...&file=...`

**标签规范化**：任意条目右键 → `TagKit: 合并/翻译标签(全库)` → 确认。会遍历全库普通条目，按映射表合并/翻译标签，并把标签清单备份到 Zotero 配置目录。

## 构建

```bash
python build.py
```

生成 `obsidian-tagkit.xpi`（标准 zip，不含顶层文件夹）。

## 注意事项

- 标签规范化是全库操作且会修改所有条目，建议操作前备份 Zotero 数据库。
- 双向链接依赖 md 文件名与文献「作者姓+年份 / 中文标题」可匹配；匹配不到时会提示，不会误写。
- 映射表见 `content/scripts/tagmap.js`，可按自己领域增补。

## License

AGPL-3.0

