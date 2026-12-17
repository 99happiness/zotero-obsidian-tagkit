# -*- coding: utf-8 -*-
"""打包 Zotero 插件为 .xpi (zip)。"""
import os, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "obsidian-tagkit.xpi")

# xpi 内不含顶层目录；包含 manifest/bootstrap/content/locale/chrome
INCLUDE = ["manifest.json", "bootstrap.js", "content", "locale", "chrome", "README.md"]

if os.path.exists(OUT):
    os.remove(OUT)

with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
    for item in INCLUDE:
        p = os.path.join(HERE, item)
        if os.path.isfile(p):
            z.write(p, item)
        elif os.path.isdir(p):
            for dp, dn, fn in os.walk(p):
                for f in fn:
                    full = os.path.join(dp, f)
                    rel = os.path.relpath(full, HERE).replace("\\", "/")
                    z.write(full, rel)

print("已生成:", OUT, os.path.getsize(OUT), "字节")
with zipfile.ZipFile(OUT) as z:
    print("文件列表:")
    for n in z.namelist():
        print("  ", n)
