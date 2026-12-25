#!/usr/bin/env python3
"""Copy the Cocos web-mobile build into docs/ for GitHub Pages.

Binary files (effect.bin, default textures) are stored as .b64 text and
decoded in the browser before the engine boots, because this repo is pushed
through a text-only snapshot tool. The patched index.html rewrites
fetch/XHR/Image requests for those paths to blob URLs.
"""
import base64
import json
import pathlib
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
BUILD = ROOT / "build" / "web-mobile"
DOCS = ROOT / "docs"

BOOT_PATCH = """
<script>
    // Decode .b64 binary assets (see scripts/publish_docs.py) before boot.
    var bootMsg = document.createElement('div');
    bootMsg.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#cfe8ff;background:#070b1e;font:600 20px system-ui;text-align:center;padding:24px;z-index:99';
    bootMsg.innerHTML = '<div>🧱 Loading Letter Breaker 3D…</div>' +
        '<div style="width:min(72vw,340px);height:16px;margin:22px auto 10px;border:2px solid rgba(0,229,255,.65);border-radius:999px;background:rgba(10,18,52,.85);overflow:hidden">' +
        '<div id="bootBarFill" style="height:100%;width:4%;border-radius:999px;background:linear-gradient(90deg,#00c2ff,#7b2fff,#ff2ea6);transition:width .35s ease"></div></div>' +
        '<div id="bootPct" style="font-size:15px;color:#9fd8ff">4%</div>';
    document.body.appendChild(bootMsg);
    var bootProgress = 4;
    var bootBarTimer = setInterval(function () {
        // Ease toward 92% while the engine downloads/initializes; the
        // ready check below snaps it to 100% when the game starts.
        bootProgress += Math.max(0.4, (92 - bootProgress) * 0.045);
        var fill = document.getElementById('bootBarFill');
        var pct = document.getElementById('bootPct');
        if (fill) fill.style.width = bootProgress.toFixed(0) + '%';
        if (pct) pct.textContent = bootProgress.toFixed(0) + '%';
    }, 300);
    function showBootError(err) {
        bootMsg.textContent = '⚠️ Failed to load: ' + (err && err.message ? err.message : err) + ' — please screenshot this and send it to Muse.';
        bootMsg.style.color = '#ff8fab';
    }
    window.addEventListener('error', function (e) { if (bootMsg.parentNode) showBootError(e.message || e.error); });
    var bootErrors = [];
    var origConsoleError = console.error.bind(console);
    console.error = function () {
        try { bootErrors.push(Array.prototype.map.call(arguments, String).join(' ').slice(0, 300)); } catch (e) {}
        origConsoleError.apply(null, arguments);
    };
    var bootStart = Date.now();
    var bootCheck = setInterval(function () {
        if (window.__letterBreakerReady) {
            clearInterval(bootCheck);
            clearInterval(bootBarTimer);
            var fill = document.getElementById('bootBarFill');
            var pct = document.getElementById('bootPct');
            if (fill) fill.style.width = '100%';
            if (pct) pct.textContent = '100%';
            setTimeout(function () { if (bootMsg.parentNode) bootMsg.remove(); }, 350);
            return;
        }
        if (Date.now() - bootStart > 20000) {
            clearInterval(bootCheck);
            var gl2 = false;
            try { gl2 = !!document.createElement('canvas').getContext('webgl2'); } catch (e) {}
            bootMsg.textContent = '⚠️ Game did not start. WebGL2: ' + (gl2 ? 'yes' : 'NO') +
                ' · Errors: ' + (bootErrors.length ? bootErrors.slice(-3).join(' | ') : 'none captured') +
                ' — please screenshot this and send it to Muse.';
            bootMsg.style.color = '#ff8fab';
            bootMsg.style.fontSize = '15px';
        }
    }, 500);
    (async function () {
      try {
        var binaries = __BINARIES__;
        var map = {};
        await Promise.all(binaries.map(async function (path) {
            var res = await fetch(path + '.b64');
            var text = await res.text();
            var bin = atob(text.replace(/\\s/g, ''));
            var bytes = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            var type = path.endsWith('.png') ? 'image/png' : 'application/octet-stream';
            map[path] = URL.createObjectURL(new Blob([bytes], { type: type }));
        }));
        function rewrite(url) {
            if (typeof url !== 'string') return url;
            for (var path in map) {
                if (url.indexOf(path) !== -1) return map[path];
            }
            return url;
        }
        var origFetch = window.fetch.bind(window);
        window.fetch = function (input, init) {
            if (typeof input === 'string') input = rewrite(input);
            else if (input && input.url) input = new Request(rewrite(input.url), input);
            return origFetch(input, init);
        };
        var origOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (method, url) {
            arguments[1] = rewrite(url);
            return origOpen.apply(this, arguments);
        };
        try {
            var imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
            Object.defineProperty(HTMLImageElement.prototype, 'src', {
                get: function () { return imgDesc.get.call(this); },
                set: function (v) { imgDesc.set.call(this, rewrite(v)); },
                configurable: true,
            });
        } catch (e) { /* Safari may refuse; textures then load via fetch/XHR rewrite */ }
        System.import('./index.js').catch(function (err) { showBootError(err); });
      } catch (err) { showBootError(err); }
    })();
</script>
"""


def main() -> None:
    if not BUILD.exists():
        raise SystemExit("build/web-mobile missing — build first")
    # Preserve docs/game-agent (local agent docs, not part of the site).
    for child in list(DOCS.iterdir()) if DOCS.exists() else []:
        if child.name == "game-agent":
            continue
        if child.is_dir():
            shutil.rmtree(child)
        else:
            child.unlink()
    DOCS.mkdir(exist_ok=True)
    binaries = []
    for src in sorted(BUILD.rglob("*")):
        if src.is_dir():
            continue
        rel = src.relative_to(BUILD)
        dst = DOCS / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        data = src.read_bytes()
        try:
            data.decode("utf-8")
            dst.write_bytes(data)
        except UnicodeDecodeError:
            encoded = base64.encodebytes(data).decode("ascii")
            pathlib.Path(str(dst) + ".b64").write_text(encoded)
            binaries.append(rel.as_posix())
    index = DOCS / "index.html"
    html = index.read_text()
    html = html.replace("<title>Cocos Creator | arknoid-3d</title>", "<title>Letter Breaker 3D</title>")
    html = html.replace(
        "<script>\n    System.import('./index.js').catch(function(err) { console.error(err); })\n</script>",
        BOOT_PATCH.replace("__BINARIES__", json.dumps(binaries)),
    )
    assert "System.import('./index.js')" in html and ".b64" in html, "index.html patch failed"
    index.write_text(html)
    (DOCS / '.nojekyll').write_text('')  # Jekyll would drop _virtual_cc-*.js
    print(f"docs/ ready: {sum(1 for _ in DOCS.rglob('*') if _.is_file())} files, binaries: {binaries}")


if __name__ == "__main__":
    main()
