"""Android SouNotePackage/InkStore biçimini (Java DataOutputStream, big-endian) bağımsız olarak üretir ve okur.
Kullanım: android_pkg.py make <pdf> <çıktı.sounote> | android_pkg.py check <paket.sounote>"""
import json, struct, sys, zipfile, base64

def utf(s):  # Java writeUTF (BMP için UTF-8 ile aynı)
    b = s.encode("utf-8"); return struct.pack(">H", len(b)) + b

PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==")

def page():
    b = struct.pack(">ii", 0x534E5031, 6)
    pts = [100, 100, .5, 160, 120, .6, 220, 110, .7]
    b += struct.pack(">i", 1) + struct.pack(">bifB", 2, 0xFF1E4BF0 - (1 << 32), 1.5, 1) + struct.pack(">i", len(pts)) + b"".join(struct.pack(">f", f) for f in pts)
    b += utf("rec-1.m4a") + struct.pack(">q", 4200) + struct.pack(">b", 3)
    t = "Selam ş".encode("utf-8")
    b += struct.pack(">i", 1) + struct.pack(">qffffi", 7, 60, 300, 120, 16, 0xFFC62828 - (1 << 32)) + struct.pack(">i", len(t)) + t + struct.pack(">?if", False, 0, 0)
    b += struct.pack(">i", 1) + struct.pack(">qffff", 9, 300, 400, 50, 50) + utf("a.png") + struct.pack(">f", 0)
    return b

def make(pdf, out):
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps({"format": 1, "app": "SouNote", "title": "Arkadaşın notları", "created": 0, "pdfSha256": "x", "sender": "Deniz"}))
        z.write(pdf, "document.pdf")
        z.writestr("ink/0.bin", page())
        z.writestr("ink/img/a.png", PNG)
        z.writestr("ink/layers.json", json.dumps({"layers": [{"id": 0, "name": "Katman 1", "visible": True}, {"id": 3, "name": "Arkadaş", "visible": True}], "active": 3}))
        z.writestr("ink/bookmarks.txt", "1")
        z.writestr("ink/audio/rec-1.m4a", b"")  # Android yazmaz; gelirse yok sayılmalı

def check(path):
    z = zipfile.ZipFile(path); names = z.namelist()
    man = json.loads(z.read("manifest.json")); assert man["format"] == 1 and z.read("document.pdf")[:5] == b"%PDF-"
    total = {"strokes": 0, "texts": 0, "images": 0}
    for n in names:
        if not (n.startswith("ink/") and n.endswith(".bin")): continue
        b = z.read(n); p = 0
        def rd(fmt):
            nonlocal p; v = struct.unpack_from(fmt, b, p); p += struct.calcsize(fmt); return v
        def rutf():
            nonlocal p; (l,) = rd(">H"); s = b[p:p + l].decode("utf-8"); p += l; return s
        magic, ver = rd(">ii"); assert magic == 0x534E5031 and ver == 6
        (ns,) = rd(">i")
        for _ in range(ns):
            tool, color, w, pr = rd(">bif?"); (np_,) = rd(">i"); rd(">%df" % np_); rutf(); rd(">q"); rd(">b"); assert 0 <= tool <= 8 and np_ % 3 == 0
        (nt,) = rd(">i")
        for _ in range(nt):
            rd(">qffffi"); (l,) = rd(">i"); b[p:p + l].decode("utf-8"); p += l; rd(">?if")
        (ni,) = rd(">i")
        for _ in range(ni):
            rd(">qffff"); f = rutf(); rd(">f"); assert "ink/img/" + f in names, f
        assert p == len(b), "artık bayt"
        total["strokes"] += ns; total["texts"] += nt; total["images"] += ni
    print(json.dumps({"names": len(names), "layers": json.loads(z.read("ink/layers.json"))["layers"], **total}))

if __name__ == "__main__":
    make(sys.argv[2], sys.argv[3]) if sys.argv[1] == "make" else check(sys.argv[2])
