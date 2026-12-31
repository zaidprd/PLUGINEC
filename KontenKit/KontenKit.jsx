// KontenKit 1.7 - Interface motion, Library and SFX for EffectCraft
// Install via File > Scripts > Install ScriptUI Panel..., then open from Window.
(function (thisObj) {
    var TITIK = "Zoom Target", KAMERA = "Zoom Rig", AREA = "Highlight Area";
    var LEGACY = { "Zoom Target": "Titik Zoom", "Zoom Rig": "Kamera Zoom", "Highlight Area": "Area Sorot" };

    function namaCocok(nama, baru) { return nama === baru || nama === LEGACY[baru]; }
    function layerJudul(nama) { return /^(Title|Judul) \d+ /.test(nama); }

    function compAktif() {
        var c = app.project.activeItem;
        if (!(c instanceof CompItem)) throw new Error("Open a composition first.");
        return c;
    }
    function cariTitik(c) { return cari(c, TITIK); }
    function cari(c, nama) {
        for (var i = 1; i <= c.numLayers; i++)
            if (namaCocok(c.layer(i).name, nama)) return c.layer(i);
        return null;
    }
    // "Kamera Zoom" = null yang membawa semua layer, jadi seluruh layar ikut ter-zoom
    function kamera(c) {
        var k = cari(c, KAMERA);
        if (!k) {
            k = c.layers.addNull(c.duration);
            k.name = KAMERA;
            var t = k.property("ADBE Transform Group");
            t.property("ADBE Anchor Point").setValue([c.width / 2, c.height / 2]);
            t.property("ADBE Position").setValue([c.width / 2, c.height / 2]);
            k.enabled = false;
        }
        for (var i = 1; i <= c.numLayers; i++) {
            var l = c.layer(i);
            if (l === k || namaCocok(l.name, KAMERA) || layerJudul(l.name) || l.parent || l.locked) continue;
            if (l instanceof CameraLayer || l instanceof LightLayer) continue;
            l.parent = k;
        }
        return k;
    }

    function buatTitik() {
        var c = compAktif();
        var ada = cariTitik(c);
        if (ada) { ada.enabled = true; ada.selected = true; return; } // tampilkan lagi untuk digeser
        app.beginUndoGroup("Mark Zoom Target");
        var n = c.layers.addNull(c.duration);
        n.name = TITIK;
        if (cari(c, KAMERA)) n.parent = cari(c, KAMERA);
        var t = n.property("ADBE Transform Group");
        t.property("ADBE Anchor Point").setValue([50, 50]);
        t.property("ADBE Position").setValue([c.width / 2, c.height / 2]);
        app.endUndoGroup();
    }

    function keadaanNormal(layer, waktu) {
        var t = layer.property("ADBE Transform Group");
        var p = t.property("ADBE Position"), s = t.property("ADBE Scale");
        return {
            p: p, s: s,
            pos: p.numKeys ? p.keyValue(1) : p.valueAtTime(waktu, false),
            skala: s.numKeys ? s.keyValue(1) : s.valueAtTime(waktu, false)
        };
    }
    function haluskan(prop, waktu) {
        var i = prop.nearestKeyIndex(waktu);
        var nilai = prop.keyValue(i);
        var dim = prop.propertyValueType === PropertyValueType.TwoD_SPATIAL ||
                  prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL ||
                  typeof nilai === "number" ? 1 : nilai.length;
        var e = [];
        for (var d = 0; d < dim; d++) e.push(new KeyframeEase(0, 75));
        prop.setTemporalEaseAtKey(i, e, e);
    }
    function gerak(prop, t0, t1, tujuan) {
        var awal = prop.valueAtTime(t0, false);
        prop.setValueAtTime(t0, awal);
        prop.setValueAtTime(t1, tujuan);
        haluskan(prop, t0);
        haluskan(prop, t1);
    }
    // jaga supaya tepi video tidak masuk ke dalam layar
    function batasi(x, anchor, ukuran, skala, layar) {
        var min = layar - (ukuran - anchor) * skala, max = anchor * skala;
        if (min > max) return x;
        return Math.min(max, Math.max(min, x));
    }

    function zoom(persen, durasi, tahan) {
        var c = compAktif(), titik = cariTitik(c);
        if (!titik) throw new Error("Mark a zoom target first.");
        app.beginUndoGroup("Apply Zoom");
        var v = kamera(c);
        titik.enabled = false; // supaya kotaknya tidak ikut ter-render
        var t0 = c.time, t1 = t0 + durasi;
        var n = keadaanNormal(v, t0);
        var P = titik.property("ADBE Transform Group").property("ADBE Position").value;
        var k = persen / 100;
        var a = v.property("ADBE Transform Group").property("ADBE Anchor Point").value;
        var sx = n.skala[0] / 100 * k, sy = n.skala[1] / 100 * k;
        var x = c.width / 2 - (P[0] - n.pos[0]) * k;
        var y = c.height / 2 - (P[1] - n.pos[1]) * k;
        x = batasi(x, a[0], c.width, sx, c.width);
        y = batasi(y, a[1], c.height, sy, c.height);
        var skalaBaru = [n.skala[0] * k, n.skala[1] * k];
        var posBaru = [x, y];
        if (n.skala.length > 2) skalaBaru.push(n.skala[2]);
        if (n.pos.length > 2) posBaru.push(n.pos[2]);
        gerak(n.s, t0, t1, skalaBaru);
        gerak(n.p, t0, t1, posBaru);
        if (tahan > 0) {
            gerak(n.s, t1 + tahan, t1 + tahan + durasi, n.skala);
            gerak(n.p, t1 + tahan, t1 + tahan + durasi, n.pos);
        }
        app.endUndoGroup();
    }

    function normal(durasi) {
        var c = compAktif(), v = cari(c, KAMERA);
        if (!v) return false;
        var n = keadaanNormal(v, c.time);
        if (!n.s.numKeys) return false;
        app.beginUndoGroup("Return to Normal");
        gerak(n.s, c.time, c.time + durasi, n.skala);
        gerak(n.p, c.time, c.time + durasi, n.pos);
        app.endUndoGroup();
    }

    function hapusSemua() {
        var c = compAktif(), k = cari(c, KAMERA), t = cari(c, TITIK);
        if (!k && !t) return false;
        app.beginUndoGroup("Clear All Zooms");
        if (k) {
            var tr = k.property("ADBE Transform Group");
            var p = tr.property("ADBE Position"), s = tr.property("ADBE Scale");
            while (p.numKeys) p.removeKey(1);
            while (s.numKeys) s.removeKey(1);
            p.setValue(tr.property("ADBE Anchor Point").value);
            s.setValue([100, 100]);
            for (var i = 1; i <= c.numLayers; i++)
                if (c.layer(i).parent && namaCocok(c.layer(i).parent.name, KAMERA) && !c.layer(i).locked) c.layer(i).parent = null;
            k.remove();
        }
        t = cari(c, TITIK);
        if (t) t.remove();
        app.endUndoGroup();
        return true;
    }


    // ---------------- alat bantu ----------------
    function namaBaru(c, dasar) {
        var n = 1;
        while (cari(c, dasar + " " + n)) n++;
        return dasar + " " + n;
    }
    function tf(l, nama) { return l.property("ADBE Transform Group").property(nama); }
    function bentukBaru(c, nama) {
        var l = c.layers.addShape();
        l.name = nama;
        tf(l, "ADBE Position").setValue([c.width / 2, c.height / 2]);
        return l;
    }
    function isiGrup(l) {
        return l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
    }
    function garis(isi, warna, tebal) {
        var st = isi.addProperty("ADBE Vector Graphic - Stroke");
        st.property("ADBE Vector Stroke Color").setValue(warna);
        st.property("ADBE Vector Stroke Width").setValue(tebal);
    }
    function isiWarna(isi, warna, tembus) {
        var f = isi.addProperty("ADBE Vector Graphic - Fill");
        f.property("ADBE Vector Fill Color").setValue(warna);
        f.property("ADBE Vector Fill Opacity").setValue(tembus);
    }
    // muncul halus di awal, hilang halus di akhir
    function muncul(l, mulai, lama) {
        var o = tf(l, "ADBE Opacity");
        l.inPoint = mulai;
        l.outPoint = mulai + lama;
        o.setValueAtTime(mulai, 0);
        o.setValueAtTime(mulai + 0.3, 100);
        o.setValueAtTime(mulai + lama - 0.3, 100);
        o.setValueAtTime(mulai + lama, 0);
    }

    // ---------------- JUDUL ----------------
    function teksBaru(c, nama, isi, ukuran, warna, tengah) {
        var t = c.layers.addText(isi);
        t.name = nama;
        var src = t.property("ADBE Text Properties").property("ADBE Text Document");
        var d = src.value;
        d.fontSize = ukuran;
        d.applyFill = true;
        d.fillColor = warna;
        d.justification = tengah ? ParagraphJustification.CENTER_JUSTIFY : ParagraphJustification.LEFT_JUSTIFY;
        src.setValue(d);
        return t;
    }
    function naik(l, x, y, mulai, jarak) {
        var p = tf(l, "ADBE Position");
        p.setValueAtTime(mulai, [x, y + jarak]);
        p.setValueAtTime(mulai + 0.5, [x, y]);
        haluskan(p, mulai);
        haluskan(p, mulai + 0.5);
    }
    function pasLebar(l, lebar, tengah) {
        // Align to the rendered glyphs, then shrink only when they exceed the available width.
        var ukur = 'var r = thisLayer.sourceRectAtTime(time, false);\n';
        tf(l, "ADBE Anchor Point").expression = ukur + '[r.left' + (tengah ? ' + r.width / 2' : '') + ', 0]';
        tf(l, "ADBE Scale").expression = ukur +
            'var s = 100 * Math.min(1, ' + lebar + ' / Math.max(1, r.width));\n[s, s]';
    }
    // warna: [kotak, teks]
    function judul(utama, kecil, bawah, warna, lama) {
        var c = compAktif(), mulai = c.time;
        if (!utama || !/\S/.test(utama)) throw new Error("Enter a title first.");
        app.beginUndoGroup("Create Title");
        try {
            var no = 1;
            while (cari(c, "Title " + no + " Text") || cari(c, "Title " + no + " Subtitle") ||
                   cari(c, "Title " + no + " Background") || cari(c, "Judul " + no + " teks")) no++;
            var dasar = "Title " + no;
            var vertikal = c.height > c.width;
            var u = vertikal ? Math.min(c.width / 1080, c.height / 1920)
                             : Math.min(c.width / 1920, c.height / 1080);
            // Keep space at the sides and above common mobile player controls.
            var sisi = vertikal ? c.width * 0.10 : 100 * u;
            var bawahAman = vertikal ? c.height * 0.20 : 0;
            var padding = 40 * u;
            var lebar = c.width - 2 * (sisi + padding);
            var kotakBg = bentukBaru(c, dasar + " Background");
            var t1 = teksBaru(c, dasar + " Text", utama, (bawah ? 64 : 96) * u, warna[1], !bawah);
            var t2 = kecil && /\S/.test(kecil) ?
                teksBaru(c, dasar + " Subtitle", kecil, (bawah ? 36 : 48) * u, warna[1], !bawah) : null;
            var x = bawah ? sisi + padding : c.width / 2;
            var y = bawah ? c.height - bawahAman - (t2 ? 180 : 130) * u
                          : c.height / 2 - (t2 ? 20 : -30) * u;
            pasLebar(t1, lebar, !bawah);
            naik(t1, x, y, mulai, 60 * u);
            muncul(t1, mulai, lama);
            if (t2) {
                pasLebar(t2, lebar, !bawah);
                naik(t2, x, y + (bawah ? 64 : 90) * u, mulai + 0.12, 60 * u);
                muncul(t2, mulai + 0.12, lama - 0.12);
            }
            // Fit the background to the scaled glyphs as the text animates or is edited.
            var daftar = '["' + t1.name + '"' + (t2 ? ', "' + t2.name + '"' : '') + ']';
            var hitung = 'var n = ' + daftar + ', x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;\n' +
                'for (var i = 0; i < n.length; i++) { var t = thisComp.layer(n[i]); var r = t.sourceRectAtTime(time, false);\n' +
                'var p = t.transform.position, a = t.transform.anchorPoint, s = t.transform.scale;\n' +
                'var x = p[0] + (r.left - a[0]) * s[0] / 100, y = p[1] + (r.top - a[1]) * s[1] / 100;\n' +
                'x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + r.width * s[0] / 100); y1 = Math.max(y1, y + r.height * s[1] / 100); }\n';
            var isi = isiGrup(kotakBg);
            var r = isi.addProperty("ADBE Vector Shape - Rect");
            r.property("ADBE Vector Rect Roundness").setValue(24 * u);
            r.property("ADBE Vector Rect Size").expression = hitung + '[x1 - x0 + ' + (2 * padding) + ', y1 - y0 + ' + (56 * u) + ']';
            isiWarna(isi, warna[0], 92);
            tf(kotakBg, "ADBE Position").expression = hitung + '[(x0 + x1) / 2, (y0 + y1) / 2]';
            muncul(kotakBg, mulai, lama);
        } finally {
            app.endUndoGroup();
        }
    }

    // ---------------- SOROT ----------------
    // urutan: judul paling atas, lalu kotak/panah, baru lapisan gelap
    function rapikan(c) {
        function naikkan(cocok) {
            var daftar = [];
            for (var i = 1; i <= c.numLayers; i++)
                if (cocok(c.layer(i).name)) daftar.push(c.layer(i));
            for (var j = daftar.length - 1; j >= 0; j--) daftar[j].moveToBeginning();
        }
        naikkan(function (nama) { return /^(Highlight Box|Sorot Kotak) \d+$/.test(nama); });
        naikkan(function (nama) { return /^(Highlight Arrow|Sorot Panah) \d+$/.test(nama); });
        naikkan(layerJudul);
    }
    function tandaiArea() {
        var c = compAktif(), a = cari(c, AREA);
        app.beginUndoGroup("Mark Highlight Area");
        if (!a) {
            a = bentukBaru(c, AREA);
            if (cari(c, KAMERA)) {
                a.parent = cari(c, KAMERA);
                tf(a, "ADBE Position").setValue([c.width / 2, c.height / 2]);
                tf(a, "ADBE Scale").setValue([100, 100]);
            }
            var isi = isiGrup(a);
            isi.addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([400, 250]);
            garis(isi, [1, 0.2, 0.2], 4);
            isiWarna(isi, [1, 0.2, 0.2], 15);
        }
        a.enabled = true;
        a.moveToBeginning();
        a.selected = true;
        app.endUndoGroup();
    }
    function sorot(jenis, lama) {
        var c = compAktif(), a = cari(c, AREA), mulai = c.time;
        if (!a) throw new Error("Mark a highlight area first.");
        var p = tf(a, "ADBE Position").value, s = tf(a, "ADBE Scale").value;
        var w = 400 * Math.abs(s[0]) / 100, h = 250 * Math.abs(s[1]) / 100;
        app.beginUndoGroup("Add Highlight");
        a.enabled = false;
        var gaya = jenis === "Kotak" ? "Box" : jenis === "Gelap" ? "Dim Outside" : "Arrow";
        var l = bentukBaru(c, namaBaru(c, "Highlight " + gaya));
        var kam = cari(c, KAMERA);
        if (kam) l.parent = kam; // ikut ter-zoom bersama videonya
        tf(l, "ADBE Scale").setValue([100, 100]);
        tf(l, "ADBE Position").setValue([p[0], p[1]]);
        var isi = isiGrup(l);
        if (jenis === "Kotak") {
            var r = isi.addProperty("ADBE Vector Shape - Rect");
            r.property("ADBE Vector Rect Size").setValue([w, h]);
            r.property("ADBE Vector Rect Roundness").setValue(20);
            garis(isi, [1, 0.8, 0], 10);
            var sk = tf(l, "ADBE Scale");
            sk.setValueAtTime(mulai, [125, 125]);
            sk.setValueAtTime(mulai + 0.35, [100, 100]);
            haluskan(sk, mulai + 0.35);
        } else if (jenis === "Gelap") {
            var T = 2 * (c.width + c.height); // garis sangat tebal = semua di luar area jadi gelap
            var g = isi.addProperty("ADBE Vector Shape - Rect");
            g.property("ADBE Vector Rect Size").setValue([w + T, h + T]);
            var st = isi.addProperty("ADBE Vector Graphic - Stroke");
            st.property("ADBE Vector Stroke Color").setValue([0, 0, 0]);
            st.property("ADBE Vector Stroke Width").setValue(T);
            st.property("ADBE Vector Stroke Opacity").setValue(65);
        } else {
            // panah menunjuk ke area; arahnya dipilih supaya tetap di dalam layar
            var dx = p[0] > c.width / 2 ? -1 : 1, dy = p[1] > c.height / 2 ? -1 : 1;
            var ux = dx * 0.7071, uy = dy * 0.7071;
            var ujung = [dx * (w / 2 + 10), dy * (h / 2 + 10)];
            function titik(maju, samping) { return [ujung[0] + ux * maju - uy * samping, ujung[1] + uy * maju + ux * samping]; }
            var bentuk = new Shape();
            bentuk.vertices = [titik(0, 0), titik(70, 50), titik(70, 18), titik(220, 18), titik(220, -18), titik(70, -18), titik(70, -50)];
            bentuk.closed = true;
            isi.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(bentuk);
            isiWarna(isi, [1, 0.8, 0], 100);
            var pos = tf(l, "ADBE Position");
            for (var k = 0; k * 0.4 <= lama; k++)
                pos.setValueAtTime(mulai + k * 0.4, [p[0] + (k % 2) * ux * 25, p[1] + (k % 2) * uy * 25]);
        }
        muncul(l, mulai, lama);
        rapikan(c);
        app.endUndoGroup();
    }

    // Select an explicit stack of ordinary 2D layers, ordered top to bottom.
    function motionLayers(c) {
        var selected = c.selectedLayers, layers = [];
        for (var i = 0; i < selected.length; i++) {
            var l = selected[i];
            if (!(l instanceof AVLayer) || l.threeDLayer || l.locked || l.nullLayer)
                throw new Error("Select unlocked 2D artwork, text, or footage.");
            layers.push(l);
        }
        if (!layers.length) throw new Error("Select at least one layer first.");
        layers.sort(function (a, b) { return a.index - b.index; });
        return layers;
    }

    function motionFrames(value, label, min) {
        var text = String(value);
        if (!/^\s*\d+\s*$/.test(text) || !isFinite(Number(text)) || Number(text) < min)
            throw new Error(label + " must be a whole number of at least " + min + ".");
        return Number(text);
    }

    function motionRange(layer, start, end) {
        var eps = 0.000001;
        if (start < layer.inPoint - eps || end > layer.outPoint + eps)
            throw new Error('Not enough layer time: "' + layer.name + '". Move the playhead or shorten the move.');
    }

    function motionWritable(layer, matchName, label) {
        var prop = tf(layer, matchName);
        if (prop.numKeys || prop.expressionEnabled || prop.dimensionsSeparated)
            throw new Error('Existing or separated ' + label + ' on "' + layer.name + '". No keys were changed.');
        return prop;
    }

    function motionKeys(prop, keys) {
        for (var i = 0; i < keys.length; i++) prop.setValueAtTime(keys[i][0], keys[i][1]);
        for (var j = 0; j < keys.length; j++) haluskan(prop, keys[j][0]);
    }

    function motionReveal(style, duration, gap) {
        if (style !== "slide" && style !== "pop") throw new Error("Unknown reveal style.");
        var c = compAktif(), layers = motionLayers(c), frame = c.frameDuration, time = c.time;
        var length = motionFrames(duration, "Duration", 1) * frame;
        var step = motionFrames(gap, "Gap", 0) * frame;
        var slide = style === "slide", jobs = [];
        for (var i = 0; i < layers.length; i++) {
            var l = layers[i], start = time + i * step, end = start + length;
            motionRange(l, start, end);
            if (end > c.duration + 0.000001) throw new Error("The reveal runs past the end of the composition.");
            var transform = motionWritable(l, slide ? "ADBE Position" : "ADBE Scale", slide ? "Position" : "Scale");
            var opacity = motionWritable(l, "ADBE Opacity", "Opacity");
            var original = transform.value, offset = original.slice(0);
            if (slide) offset[1] += c.height * 0.05;
            else { offset[0] *= 0.75; offset[1] *= 0.75; }
            var fk = [], ok = [];
            // Keep the earlier look if the layer was already on screen, then hide it at the playhead.
            if (time - frame >= l.inPoint - 0.000001) {
                fk.push([time - frame, original]);
                ok.push([time - frame, opacity.value]);
            }
            if (start > time && time >= l.inPoint) {
                fk.push([time, offset]);
                ok.push([time, 0]);
            }
            fk.push([start, offset], [end, original]);
            ok.push([start, 0], [end, opacity.value]);
            jobs.push([transform, fk, opacity, ok]);
        }
        app.beginUndoGroup(slide ? "Konten Kit: Slide + Fade" : "Konten Kit: Pop In");
        try {
            for (var j = 0; j < jobs.length; j++) {
                var job = jobs[j];
                motionKeys(job[0], job[1]);
                motionKeys(job[2], job[3]);
            }
        } finally {
            app.endUndoGroup();
        }
    }

    function motionFocus(duration, hold, amount) {
        var c = compAktif(), layers = motionLayers(c), frame = c.frameDuration, start = c.time;
        var length = motionFrames(duration, "Duration", 1) * frame;
        var pause = motionFrames(hold, "Hold", 0) * frame;
        var scale = motionFrames(amount, "Zoom", 101), factor = scale / 100;
        if (scale > 400) throw new Error("Zoom must be between 101% and 400%.");
        var peak = start + length, release = peak + pause, end = release + length;
        if (end > c.duration + 0.000001) throw new Error("The zoom runs past the end of the composition.");
        for (var i = 0; i < layers.length; i++) {
            var l = layers[i];
            if (l.parent) throw new Error('Focus Zoom needs unparented layers: "' + l.name + '".');
            motionRange(l, start, end);
        }
        var ids = {};
        for (var j = 0; j < layers.length; j++) ids[layers[j].index] = true;
        for (var k = 1; k <= c.numLayers; k++) {
            var child = c.layer(k);
            if (child.parent && ids[child.parent.index])
                throw new Error('Focus Zoom would also move child layer "' + child.name + '". Select a group without parent links.');
        }
        // Aim at the top layer's anchor at the end of the push-in, not at other overlays.
        var anchor = tf(layers[0], "ADBE Position").valueAtTime(peak, false);
        var zoomed = [c.width / 2 - anchor[0] * factor, c.height / 2 - anchor[1] * factor];
        app.beginUndoGroup("Konten Kit: Focus Zoom");
        try {
            var rig = c.layers.addNull(c.duration);
            rig.name = namaBaru(c, "Focus Zoom");
            tf(rig, "ADBE Anchor Point").setValue([0, 0]);
            var pos = tf(rig, "ADBE Position"), size = tf(rig, "ADBE Scale");
            pos.setValue([0, 0]);
            rig.enabled = false;
            // Parent at the identity transform so existing layer animation remains local.
            for (var n = 0; n < layers.length; n++) layers[n].parent = rig;
            var pk = [[start, [0, 0]], [peak, zoomed]], sk = [[start, [100, 100]], [peak, [scale, scale]]];
            if (pause > 0) {
                pk.push([release, zoomed]);
                sk.push([release, [scale, scale]]);
            }
            pk.push([end, [0, 0]]);
            sk.push([end, [100, 100]]);
            motionKeys(pos, pk);
            motionKeys(size, sk);
        } finally {
            app.endUndoGroup();
        }
    }

    // Rows: fraction of move, offset in comp units, relative scale, rotation offset.
    // Keep the artist's placement as the landing pose (or starting pose for the exit).
    var productMoves = {
        toss: [[0, -.52, .92, .48, -72], [.55, .055, -.065, 1.08, 9],
               [.78, -.012, .015, .985, -2], [1, 0, 0, 1, 0]],
        sweep: [[0, -.19, .10, 1.23, -8], [1, .19, -.10, 1.06, 6]],
        lift: [[0, 0, 0, 1, 0], [.27, -.025, .045, .95, -6], [1, .52, -1.05, 1.24, 54]]
    };
    function productMove(style, duration) {
        var c = compAktif(), layers = motionLayers(c), rows = productMoves[style];
        if (!rows || !rows.length || layers.length !== 1) throw new Error("Select one 2D product layer.");
        var l = layers[0], t = c.time, frames = motionFrames(duration, "Move", 8);
        if (l.parent) throw new Error("Use an unparented product layer.");
        var end = t + frames * c.frameDuration;
        if (end > c.duration + 0.000001) throw new Error("Move exceeds composition duration.");
        motionRange(l, t, end);
        var pos = motionWritable(l, "ADBE Position", "Position");
        var scale = motionWritable(l, "ADBE Scale", "Scale");
        var angle = motionWritable(l, "ADBE Rotate Z", "Rotation");
        var p = pos.value, s = scale.value, r = angle.value;
        var pk = [], sk = [], rk = [];
        for (var i = 0; i < rows.length; i++) {
            var a = rows[i], at = t + Math.round(a[0] * frames) * c.frameDuration;
            pk.push([at, [p[0] + a[1] * c.width, p[1] + a[2] * c.height]]);
            sk.push([at, [s[0] * a[3], s[1] * a[3]]]);
            rk.push([at, r + a[4]]);
        }
        app.beginUndoGroup("Konten Kit: Product " + style);
        try {
            motionKeys(pos, pk);
            motionKeys(scale, sk);
            motionKeys(angle, rk);
        } finally { app.endUndoGroup(); }
    }

    // Studio generators use standard EC layers. No external visual effects required.
    function studioDuration(c, frames) {
        var seconds = motionFrames(frames, "Length", 8) * c.frameDuration;
        if (c.time + seconds > c.duration + 0.000001)
            throw new Error("Not enough time after the playhead. Shorten Length.");
        return seconds;
    }
    function span(l, t, duration) {
        l.inPoint = t;
        l.outPoint = t + duration;
        return l;
    }
    var palettes = {
        ocean: [[.015,.035,.17],[.07,.53,1],[.42,.13,.97],[.02,.94,.79]],
        sunset: [[.16,.015,.26],[.97,.18,.4],[.43,.11,.85],[1,.67,.21]],
        pearl: [[.99,.99,1],[.56,.77,1],[.78,.65,1],[.71,1,.95]]
    };
    function studioBackground(theme, frames) {
        var c = compAktif(), t = c.time, d = studioDuration(c, frames), colors = palettes[theme];
        if (!colors || colors.length !== 4) throw new Error("Choose a background palette.");
        app.beginUndoGroup("Konten Kit: Aurora");
        try {
            var l = c.layers.addSolid([0,0,0], namaBaru(c,"Aurora"), c.width,c.height,1,c.duration);
            span(l,t,d).moveToEnd();
            var points = l.property("ADBE Effect Parade").addProperty("ADBE 4ColorGradient").property(1);
            for (var i=0; i<4; i++) {
                var x = i%2 ? .91 : .09, y = i<2 ? .1 : .9;
                var start = [c.width*x, c.height*y];
                var mid = [c.width*(i<2 ? x*.64 : .36+x*.64), c.height*(i%2 ? y*.55 : .45+y*.55)];
                points.property(2*i+2).setValue(colors[i].concat([1]));
                motionKeys(points.property(2*i+1), [[t,start],[t+d/2,mid],[t+d,start]]);
            }
            return l;
        } finally { app.endUndoGroup(); }
    }
    function glassPath(w,h,r) {
        var x=w/2, y=h/2, k=.55228475*r, z=[0,0], path = new Shape();
        path.vertices=[[-x+r,-y],[x-r,-y],[x,-y+r],[x,y-r],[x-r,y],[-x+r,y],[-x,y-r],[-x,-y+r]];
        path.inTangents=[[-k,0],z,[0,-k],z,[k,0],z,[0,k],z];
        path.outTangents=[z,[k,0],z,[0,k],z,[-k,0],z,[0,-k]];
        path.closed=true;
        return path;
    }
    function glassCard(kind, frames, blur) {
        var c=compAktif(), t=c.time, d=studioDuration(c,frames);
        var frost=motionFrames(blur,"Frost",0);
        if (frost>80) throw new Error("Frost must be 0 to 80.");
        var u=Math.min(c.width,c.height)/1080, w=810*u, h=kind==="pill"?156*u:472*u;
        var radius=kind==="pill"?h/2:84*u;
        // An inset adjustment layer samples the actual composite below the glass.
        app.beginUndoGroup("Konten Kit: Liquid Glass");
        try {
            var frame=span(bentukBaru(c,namaBaru(c,"Glass Frame")),t,d);
            var lens=span(c.layers.addSolid([1,1,1],frame.name+" / Lens",c.width,c.height,1,c.duration),t,d);
            lens.adjustmentLayer=true;
            var mask=lens.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            var path=glassPath(w,h,radius), pts=path.vertices;
            for(var i=0;i<pts.length;i++) pts[i]=[pts[i][0]+c.width/2,pts[i][1]+c.height/2];
            path.vertices=pts;
            mask.property("ADBE Mask Shape").setValue(path);
            var effects=lens.property("ADBE Effect Parade");
            var bend=effects.addProperty("ADBE Geometry2");
            bend.property(4).setValue(108);
            if(frost) effects.addProperty("ADBE Gaussian Blur 2").property(1).setValue(frost*u);
            frame.moveToBeginning();
            lens.parent=frame;
            // Layered translucent rims, bright top reflection and dark lower rim.
            function rim(inset,dy,color,opacity,width) {
                var group=isiGrup(frame), rect=group.addProperty("ADBE Vector Shape - Rect");
                rect.property("ADBE Vector Rect Size").setValue([w-2*inset*u,h-2*inset*u]);
                rect.property("ADBE Vector Rect Roundness").setValue(radius-inset*u);
                rect.property("ADBE Vector Rect Position").setValue([0,dy*u]);
                if (!width) { isiWarna(group,color,opacity); return; }
                var stroke=group.addProperty("ADBE Vector Graphic - Stroke");
                stroke.property("ADBE Vector Stroke Color").setValue(color);
                stroke.property("ADBE Vector Stroke Width").setValue(width*u);
                stroke.property("ADBE Vector Stroke Opacity").setValue(opacity);
            }
            rim(0,0,[1,1,1],15,0);
            rim(5,3,[.02,.06,.25],21,9);
            rim(8,-4,[.82,.97,1],28,7);
            rim(1,0,[1,1,1],85,2.5);
            var sweep=frame.property("ADBE Effect Parade").addProperty("ec.generate.cclightsweep");
            motionKeys(sweep.property(1),[[t,[c.width/2-w*.75,c.height/2]],[t+d,[c.width/2+w*.75,c.height/2]]]);
            return frame;
        } finally { app.endUndoGroup(); }
    }
    function orbit(frames) {
        var c=compAktif(), t=c.time, d=studioDuration(c,frames), layers=motionLayers(c);
        var props=[], r=Math.min(c.width,c.height)*.32;
        for(var i=0;i<layers.length;i++) {
            if(layers[i].parent) throw new Error("Orbit needs unparented artwork.");
            props.push(motionWritable(layers[i],"ADBE Position","Position"));
        }
        app.beginUndoGroup("Konten Kit: Orbit");
        try {
            var steps=Math.min(48,Math.round(d/c.frameDuration));
            for(var j=0;j<props.length;j++) {
                for(var k=0;k<=steps;k++) {
                    var a=2*Math.PI*(j/props.length+k/steps)-Math.PI/2;
                    props[j].setValueAtTime(t+d*k/steps,[c.width/2+r*Math.cos(a),c.height/2+r*Math.sin(a)]);
                }
            }
        } finally { app.endUndoGroup(); }
    }
    function portal(frames) {
        var c=compAktif(),t=c.time,d=studioDuration(c,frames);
        app.beginUndoGroup("Konten Kit: Iris transition");
        try {
            var l=span(bentukBaru(c,namaBaru(c,"Iris Wipe")),t,d);
            var g=isiGrup(l), diameter=Math.sqrt(c.width*c.width+c.height*c.height)*1.04;
            var disk=g.addProperty("ADBE Vector Shape - Ellipse");
            disk.property("ADBE Vector Ellipse Size").setValue([diameter,diameter]);
            isiWarna(g,[.035,.06,.19],100);
            motionKeys(tf(l,"ADBE Scale"),[[t,[0,0]],[t+d/2,[100,100]],[t+d,[0,0]]]);
            return l;
        } finally { app.endUndoGroup(); }
    }

    // Native animated water. Refraction effects sample the composite underneath;
    // particles have their own source color and lighting.
    function water(style,frames,strength) {
        var c=compAktif(), t=c.time, d=studioDuration(c,frames);
        var u=Math.min(c.width,c.height)/1080, amount=motionFrames(strength,"Intensity",1)/100;
        if(amount>2) throw new Error("Intensity must be between 1 and 200.");
        var types={ripples:"ec.sim.ccdrizzle", bubbles:"ec.sim.ccbubbles", splash:"ec.sim.ccmrmercury"};
        if(!types[style]) throw new Error("Choose a water effect.");
        app.beginUndoGroup("Konten Kit: Water / "+style);
        try {
            var l=c.layers.addSolid([.37,.8,1],namaBaru(c,"Water "+style),c.width,c.height,1,c.duration);
            l.startTime=t;
            span(l,t,d);
            l.adjustmentLayer=style!=="splash";
            var fx=l.property("ADBE Effect Parade").addProperty(types[style]);
            if(style==="ripples"){
                fx.property(1).setValue(4*amount);
                fx.property(2).setValue(1.4);
                fx.property(4).setValue(9*u*amount);
                fx.property(5).setValue(32*amount);
                fx.property(8).property(3).setValue(48);
            } else if(style==="bubbles"){
                fx.property(1).setValue(Math.round(46*amount));
                fx.property(2).setValue(.72);
                fx.property(3).setValue(12*u);
                fx.property(5).setValue(1.35*u);
            } else {
                fx.property(1).setValue(c.width*.24);
                fx.property(2).setValue(c.height*.035);
                fx.property(3).setValue([c.width*.5,c.height*.68]);
                fx.property(5).setValue(1.65);
                motionKeys(fx.property(6),[[t,4*amount],[t+d*.22,2*amount],[t+d*.42,0]]);
                fx.property(7).setValue(Math.min(2.5,d));
                fx.property(8).setValue(.85);
                fx.property(14).setValue(.35*u);
                fx.property(15).setValue(.08*u);
                var shade=fx.property(17);
                shade.property(3).setValue(95);
                shade.property(5).setValue(8);
                shade.property(6).setValue(68);
            }
            var fade=Math.min(d*.2,.3);
            motionKeys(tf(l,"ADBE Opacity"),[[t,0],[t+fade,100],[t+d-fade,100],[t+d,0]]);
            return l;
        } finally { app.endUndoGroup(); }
    }

    // One text animator per cue; edit the original copy without rebuilding its timing.
    var typeStyles=[
        ["Soft Focus","focus"], ["Word Lift","lift"], ["Letter Drift","drift"],
        ["Tracking Reveal","track"], ["Line Rise","lines"]
    ];
    function typeCue(style,frames,exit,gapFrames) {
        var c=compAktif(),t=c.time,d=studioDuration(c,frames),layers=c.selectedLayers;
        if(!layers.length) throw new Error("Select one or more text layers.");
        var gap=motionFrames(gapFrames===undefined?0:gapFrames,"Gap",0)*c.frameDuration;
        if(t+d+gap*(layers.length-1)>c.duration+.000001) throw new Error("Shorten the length or gap.");
        layers.sort(function(a,b){ return a.index-b.index; });
        var title="";
        for(var n=0;n<typeStyles.length;n++) if(typeStyles[n][1]===style) title=typeStyles[n][0];
        if(!title) throw new Error("Choose a text preset.");
        title="KK "+title+(exit?" Out":" In");
        var groups=[];
        for(var i=0;i<layers.length;i++) {
            var l=layers[i];
            if(!(l instanceof TextLayer) || l.locked) throw new Error("Select only unlocked text layers.");
            motionRange(l,t+i*gap,t+i*gap+d);
            var group=l.property("ADBE Text Properties").property("ADBE Text Animators");
            for(var k=1;k<=group.numProperties;k++){
                if(group.property(k).name===title) throw new Error(title+" already exists. Edit its Range Selector.");
            }
            groups.push(group);
        }
        app.beginUndoGroup("Konten Kit: "+title);
        try {
            for(var j=0;j<groups.length;j++){
                var a=groups[j].addProperty("ADBE Text Animator");
                a.name=title;
                var props=a.property("ADBE Text Animator Properties");
                props.addProperty("ADBE Text Opacity").setValue(0);
                var em=layers[j].property("ADBE Text Properties").property("ADBE Text Document").value.fontSize;
                if(style==="focus" || style==="drift")
                    props.addProperty("ADBE Text Blur").setValue([em*.22,em*.22]);
                if(style==="track")
                    props.addProperty("ADBE Text Tracking Amount").setValue(115);
                else {
                    var shift=style==="focus" ? .18 : (style==="lines" ? .95 : .5);
                    props.addProperty("ADBE Text Position 3D").setValue([0,(exit?-1:1)*em*shift,0]);
                }
                var s=a.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
                var adv=s.property("advanced");
                adv.property("basedOn").setValue(style==="lines"?4:style==="lift"?3:1);
                adv.property("shape").setValue(2); // Ramp up: Offset -100 to 100 reveals the text.
                adv.property("easeHigh").setValue(65);
                adv.property("easeLow").setValue(35);
                var from=exit?100:-100;
                var start=t+j*gap;
                motionKeys(s.property("ADBE Text Percent Offset"),[[start,from],[start+d,-from]]);
            }
        } finally { app.endUndoGroup(); }
    }

    // EC can import media even when sandboxed File.exists reports false.
    var bundledPack=new File($.fileName).parent.fsName+"/KontenKit-SFX";
    var packPath=bundledPack;
    var sounds=["Tap","Pop","Sweep","Glass","Land"];
    if(app.settings.haveSetting("KontenKit","soundFolder"))
        packPath=app.settings.getSetting("KontenKit","soundFolder");
    function choosePack() {
        var folder=Folder.selectDialog("Choose the KontenKit-SFX folder");
        if(!folder) throw new Error("Folder selection cancelled.");
        packPath=folder.fsName;
        app.settings.saveSetting("KontenKit","soundFolder",packPath);
    }
    function soundSource(name) {
        var file=new File(packPath+"/"+name+".wav");
        // EC may restore Windows separators after reopening a saved project.
        var path=file.fsName.replace(/\\/g,"/").toLowerCase();
        var reusable=null, suffix=("/KontenKit-SFX/"+name+".wav").toLowerCase();
        for(var n=1;n<=app.project.numItems;n++){
            var src=app.project.item(n);
            if(!(src instanceof FootageItem) || !src.file || src.footageMissing) continue;
            var sourcePath=src.file.fsName.replace(/\\/g,"/").toLowerCase();
            if(sourcePath===path) return src;
            if(sourcePath.slice(-suffix.length)===suffix) reusable=src;
        }
        try { return app.project.importFile(new ImportOptions(file)); }
        catch(err){
            if(packPath!==bundledPack){
                packPath=bundledPack;
                return soundSource(name);
            }
            if(reusable) return reusable;
            throw new Error("Cannot import "+name+".wav. In SFX, choose the KontenKit-SFX folder.");
        }
    }
    function placeSound(c,item,name,db,time) {
        var l=c.layers.add(item);
        l.name=namaBaru(c,"SFX "+name);
        l.startTime=time;
        span(l,time,Math.min(item.duration,c.duration-time));
        l.property("ADBE Audio Group").property("ADBE Audio Levels").setValue([db,db]);
        l.moveToEnd();
        return l;
    }
    function addSound(name,db,atLayers) {
        var c=compAktif(), times=[], selected=c.selectedLayers;
        if(atLayers) {
            for(var i=0;i<selected.length;i++){
                var time=selected[i].inPoint;
                if(time<0 || time>=c.duration) throw new Error("A layer starts outside the composition.");
                var unique=true;
                for(var j=0;j<times.length;j++) if(Math.abs(times[j]-time)<c.frameDuration/2) unique=false;
                if(unique) times.push(time);
            }
            if(!times.length) throw new Error("Select layers to sync first.");
        } else times.push(c.time);
        app.beginUndoGroup("Konten Kit: SFX "+name);
        try {
            var item=soundSource(name);
            for(var k=0;k<times.length;k++) placeSound(c,item,name,db,times[k]);
        } finally { app.endUndoGroup(); }
    }
    // One cue per significant move, not per key. For a sweep align the peak, not the beginning.
    function autoSound(db,selectedOnly) {
        var c=compAktif(), candidates=[], occupied=[], layers=[], i;
        if(selectedOnly && !c.selectedLayers.length) throw new Error("Select animated layers first.");
        for(i=1;i<=c.numLayers;i++){
            var l=c.layer(i);
            if(l.hasAudio && /^SFX /.test(l.name)) occupied.push(l.inPoint);
            else if(!selectedOnly || l.selected) layers.push(l);
        }
        function cue(name,time,priority) {
            if(time>=0 && time<c.duration) candidates.push({name:name,time:time,priority:priority});
        }
        function scan(layer){
            if(!(layer instanceof AVLayer) || !layer.enabled || layer.adjustmentLayer || !layer.hasVideo) return;
            var name=layer.name, t=layer.inPoint;
            if(name==="Morph / control"){
                // Use this card's actual size keys, including after a timeline shift.
                var groups=layer.property("ADBE Root Vectors Group");
                if(!groups || !groups.numProperties) return;
                var g=groups.property(1).property("ADBE Vectors Group");
                if(!g || !g.numProperties) return;
                var size=g.property(1).property("ADBE Vector Rect Size");
                if(!size || size.numKeys<15) return;
                cue("Tap",size.keyTime(2),4);
                cue("Sweep",size.keyTime(6)-.28,4);
                cue("Glass",size.keyTime(10),4);
                cue("Sweep",size.keyTime(15)-.28,4);
                return;
            }
            if(name==="Incoming" || name==="Reply") { cue("Pop",t,4); return; }
            if(name==="Rest"){ cue("Glass",t,4); return; }
            if(name==="Graph / Light"){ cue("Tap",t,4); return; }
            if(/^KK UI \/ /.test(name)){
                cue(/Answer/.test(name)?"Glass":/Clock|Button/.test(name)?"Tap":"Pop",t,4);
                return;
            }
            if(layer.parent || name==="Pointer" || name==="Moon" || name==="Moon well") return;
            if(layer instanceof TextLayer){
                var group=layer.property("ADBE Text Properties").property("ADBE Text Animators");
                for(var j=1;j<=group.numProperties;j++){
                    var a=group.property(j);
                    if(!/^KK .* In$/.test(a.name)) continue;
                    var selectors=a.property("ADBE Text Selectors");
                    if(!selectors.numProperties) continue;
                    var offset=selectors.property(1).property("ADBE Text Percent Offset");
                    if(offset && offset.numKeys) cue("Tap",offset.keyTime(1),2);
                }
            }
            var p=tf(layer,"ADBE Position"),s=tf(layer,"ADBE Scale");
            if(s.numKeys>=2 && s.keyTime(1)>=t && s.keyTime(2)<layer.outPoint){
                var delta=s.keyValue(2)[0]-s.keyValue(1)[0];
                if(delta>10 && s.numKeys===4 && s.keyValue(2)[0]>s.keyValue(4)[0]){
                    cue("Land",s.keyTime(2),3); return;
                }
                if(delta>10){cue("Pop",s.keyTime(1),2); return;}
            }
            if(p.numKeys>=2 && p.keyTime(1)>=t && p.keyTime(2)<layer.outPoint){
                var from=p.keyValue(1),to=p.keyValue(2);
                var travel=Math.abs(from[0]-to[0])+Math.abs(from[1]-to[1]);
                if(travel>=Math.min(c.width,c.height)*.12)
                    cue("Sweep",Math.max(t,(p.keyTime(1)+p.keyTime(2))/2-.28),1);
            }
        }
        for(i=0;i<layers.length;i++) scan(layers[i]);
        candidates.sort(function(a,b){return b.priority-a.priority || a.time-b.time;});
        var plan=[];
        for(i=0;i<candidates.length;i++){
            var event=candidates[i], clear=true;
            for(var j=0;j<occupied.length;j++) if(Math.abs(occupied[j]-event.time)<.32) clear=false;
            if(clear){plan.push(event);occupied.push(event.time);}
        }
        if(!plan.length) return 0;
        app.beginUndoGroup("Konten Kit: Auto SFX");
        try {
            var sources={};
            for(i=0;i<plan.length;i++) sources[plan[i].name]=soundSource(plan[i].name);
            for(i=0;i<plan.length;i++){
                var e=plan[i];
                placeSound(c,sources[e.name],e.name,db,e.time);
            }
        } finally { app.endUndoGroup(); }
        return plan.length;
    }
    // This recipe intentionally uses the same actions as the panel. Only static
    // artwork, copy placement, layer selection and cue times are specific to the demo.
    function waterDemo(withSound) {
        app.beginUndoGroup("Konten Kit: Water demo");
        try {
            if(withSound) for(var s=0;s<sounds.length;s++) soundSource(sounds[s]);
            var c=app.project.items.addComp("NARA / Air",1080,1920,1,12,30);
            c.openInViewer();
            var white=[1,1,1], ink=[.025,.055,.17], mint=[.66,1,.92];
            function select(list){
                var old=c.selectedLayers;
                for(var i=0;i<old.length;i++) old[i].selected=false;
                for(var j=0;j<list.length;j++) list[j].selected=true;
            }
            function at(f){ c.time=f/30; }
            function copy(text,start,end,y,width,style,color){
                at(start);
                var l=span(teksBaru(c,text,text,140,color,true),c.time,(end-start)/30);
                var box=l.sourceRectAtTime(c.time,false), scale=100*width/box.width;
                tf(l,"ADBE Anchor Point").setValue([box.left+box.width/2,box.top+box.height/2]);
                tf(l,"ADBE Position").setValue([540,y]);
                tf(l,"ADBE Scale").setValue([scale,scale]);
                select([l]);
                typeCue(style,18,false);
                if(end<360) { at(end-12); typeCue(style,12,true); }
                return l;
            }
            function round(l,x,y,w,h,r,color,opacity,border) {
                var g=isiGrup(l), rect=g.addProperty("ADBE Vector Shape - Rect");
                rect.property("ADBE Vector Rect Position").setValue([x,y]);
                rect.property("ADBE Vector Rect Size").setValue([w,h]);
                rect.property("ADBE Vector Rect Roundness").setValue(r);
                isiWarna(g,color,opacity);
                if(border) garis(g,white,border);
            }
            function bottle(start,end,y,scale,style,rotation){
                at(start);
                var l=span(bentukBaru(c,"NARA / "+style),c.time,(end-start)/30);
                tf(l,"ADBE Position").setValue([540,y]);
                tf(l,"ADBE Scale").setValue([scale,scale]);
                tf(l,"ADBE Rotate Z").setValue(rotation);
                round(l,0,-360,178,140,35,mint,75,4);
                round(l,0,-443,218,96,24,ink,100,4);
                round(l,0,35,366,790,120,white,24,6);
                round(l,0,92,339,645,104,[.09,.53,.98],78,2);
                round(l,-137,32,15,564,7,white,64,0);
                round(l,0,50,354,220,24,ink,100,0);
                round(l,0,50,103,103,52,mint,100,0);
                round(l,0,50,48,48,24,ink,100,0);
                select([l]);
                productMove(style,style==="sweep"?end-start:28);
            }
            function sound(name,frame){
                if(withSound){ at(frame); addSound(name,-6,false); }
            }

            at(0);
            studioBackground("ocean",360);
            water("ripples",90,84);
            glassCard("card",90,18);
            copy("Satu tetes.",2,82,911,638,"focus",white);
            copy("Satu awal baru.",19,83,1054,448,"lift",mint);
            sound("Pop",2);
            sound("Glass",19);

            at(90);
            water("bubbles",96,82);
            var beads=[];
            for(var n=0;n<6;n++){
                var bead=span(bentukBaru(c,"Water bead "+(n+1)),3,3.2);
                var diameter=38+14*(n%3);
                round(bead,0,0,diameter,diameter,diameter/2,mint,34,2);
                round(bead,-8,-8,8,8,4,white,94,0);
                beads.push(bead);
            }
            select(beads);
            orbit(96);
            bottle(90,186,960,84,"toss",-8);
            copy("N A R A",97,185,332,594,"track",white);
            copy("Segar setiap saat.",118,184,1555,718,"drift",white);
            sound("Land",105);
            sound("Pop",118);

            bottle(186,260,920,173,"sweep",63);
            at(186);
            water("ripples",74,52);
            copy("600 ml",190,259,1484,620,"focus",white);
            sound("Sweep",177);

            at(260);
            water("splash",90,72);
            bottle(260,360,821,93,"toss",0);
            copy("N A R A",262,360,251,522,"track",white);
            copy("Rp89.000",281,360,1370,550,"lift",white);
            at(297);
            var button=glassCard("pill",63,10);
            tf(button,"ADBE Position").setValue([540,1575]);
            copy("Lihat produk",299,360,1575,445,"focus",white);
            sound("Land",275);
            sound("Tap",299);
            at(80); portal(20);
            at(250); portal(20);
            sound("Sweep",81);
            sound("Sweep",251);
            select([]);
            at(0);
            return c;
        } finally { app.endUndoGroup(); }
    }
    function waterScene(parent,at,percent,count,withSound,circleEnd) {
        var length=5.8;
        count=motionFrames(count,"Rings",1);
        if (count>4) throw new Error("Choose 1 to 4 rings.");
        percent=Number(percent);
        if (!(percent>=10 && percent<=150)) throw new Error("Size must be 10 to 150 percent.");
        if (at+length>parent.duration+.00001) throw new Error("Leave 5.8 seconds after the playhead.");
        var impact, waves;
        if (withSound) {
            impact=soundSource("water_drop");
            waves=soundSource("water_ripple");
        }
        var name=namaBaru(parent,"KK / Drop and Ripples");
        var blue=[.10,.32,.95], white=[1,1,1], c, instance;
        app.beginUndoGroup("KontenKit / Drop and Ripples");
        try {
            c=app.project.items.addComp(name,1080,1920,1,length,30);
            function move(l,key,rows) { motionKeys(tf(l,"ADBE "+key),rows); }
            function show(l,a,b,x,y) {
                span(l,a,b-a);
                tf(l,"ADBE Position").setValue([x,y]);
                return l;
            }
            var hit=2.2, surface=1190;
            function bead(name,start,end,r) {
                var l=show(bentukBaru(c,name),start,end,540,surface);
                function disc(dx,dy,w,h,col) {
                    var g=isiGrup(l), oval=g.addProperty("ADBE Vector Shape - Ellipse");
                    oval.property("ADBE Vector Ellipse Size").setValue([w,h]);
                    oval.property("ADBE Vector Ellipse Position").setValue([dx,dy]);
                    isiWarna(g,col,100);
                }
                disc(-.31*r,-.38*r,.46*r,.31*r,white);
                disc(0,-.1*r,1.91*r,1.78*r,[.1,.46,1]);
                disc(0,0,2*r,2*r,blue);
                return l;
            }
            function oval(l,x,y,w,h,col,alpha) {
                var g=isiGrup(l), el=g.addProperty("ADBE Vector Shape - Ellipse");
                el.property("ADBE Vector Ellipse Position").setValue([x,y]);
                el.property("ADBE Vector Ellipse Size").setValue([w,h]);
                isiWarna(g,col,alpha);
            }
            function contour(l,v,ins,outs,col,alpha) {
                var g=isiGrup(l), path=new Shape();
                path.closed=true; path.vertices=v; path.inTangents=ins; path.outTangents=outs;
                g.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(path);
                isiWarna(g,col,alpha);
            }
            var deep=[.045,.29,.78], aqua=[.14,.68,1], ice=[.67,.95,1], z=[0,0];
            var pool=show(bentukBaru(c,"04 Water / surface"),0,length,540,surface);
            // Broad, low contrast reflection. Leave the card visible through the surface.
            for(var band=0;band<12;band++)
                oval(pool,0,band-6,320+band*46,43+band*12,band<5?white:deep,band<5?6:3);
            contour(pool,[[-378,8],[185,58],[368,7],[179,65]],
                [z,[-234,27],[-28,26],[112,-12]],[[88,59],[112,-12],[-28,34],[-218,24]],white,86);
            contour(pool,[[-340,-20],[0,-65],[320,-20],[0,-60]],
                [z,[-195,0],[-64,-23],[170,0]],[[76,-31],[170,0],[-83,-24],[-188,0]],white,73);
            move(pool,"Scale",[[0,[0,0]],[.72,[57,54]],[hit,[58,55]],[2.34,[71,86]],[2.56,[78,71]],[3.65,[100,100]],[5.3,[113,112]]]);
            move(pool,"Opacity",[[0,0],[.55,80],[hit,85],[2.37,100],[4.25,67],[5.25,0]]);
            var reflection=show(bentukBaru(c,"04 Water / reflection"),0,2.36,540,surface);
            oval(reflection,0,0,127,32,deep,48);
            oval(reflection,0,0,178,42,aqua,32);
            move(reflection,"Scale",[[0,[0,0]],[.65,[40,30]],[1.6,[46,34]],[hit,[100,100]],[2.35,[180,150]]]);
            move(reflection,"Opacity",[[0,0],[1.6,34],[hit,100],[2.35,0]]);
            var drop=show(bentukBaru(c,"01 Drop / contact"),0,2.32,540,890);
            // A rounded meniscus, reflected horizon and a narrow white catchlight.
            contour(drop,[[-63,18],[-24,-58],[-47,5],[-59,29]],
                [z,[-10,18],[1,-19],[4,-1]],[[0,-26],[-3,16],[-1,17],[-6,1]],white,94);
            oval(drop,-53,40,7,8,white,96);
            contour(drop,[[-39,59],[61,15],[25,69]],
                [z,[-8,36],[24,-10]],[[38,17],[-2,28],[-26,10]],white,90);
            contour(drop,[[-60,27],[65,2],[13,64]],
                [z,[-45,42],[23,-2]],[[23,28],[-5,40],[-32,3]],ice,66);
            for(var band=0;band<18;band++){
                var f=band/17, r=53+21*f, x=-8*(1-f), y=5+10*f, tip=-76-35*f;
                contour(drop,[[x,tip],[x-r,y],[x,y+r],[x+r,y]],
                    [[11,0],[0,-r*.62],[-r*.55,0],[0,r*.56]],
                    [[-11,0],[0,r*.56],[r*.55,0],[0,-r*.62]],
                    band<5?white:band<11?[.22,.74,1]:[.10,.24,.75],band<5?10:band<11?6:12);
            }
            contour(drop,[[0,-115],[-78,15],[0,93],[78,15]],
                [[12,0],[0,-49],[-43,0],[0,43]],[[-12,0],[0,43],[43,0],[0,-49]],white,83);
            move(drop,"Scale",[[0,[0,0]],[.62,[114,114]],[1.45,[100,100]],[hit,[72,115]],[2.27,[118,14]],[2.32,[0,0]]]);
            move(drop,"Position",[[0,[540,973]],[.7,[540,893]],[1.5,[540,875]]]);
            for(var k=1;k<=21;k++) tf(drop,"ADBE Position").setValueAtTime(1.5+k/30,[540,875+208*k*k/441]);
            tf(drop,"ADBE Position").setValueAtTime(2.27,[540,surface]);
            var dip=show(bentukBaru(c,"04 Water / impact hollow"),hit,2.53,540,surface);
            oval(dip,0,-5,180,39,deep,77);
            oval(dip,0,0,198,55,ice,95);
            move(dip,"Scale",[[hit,[5,8]],[2.30,[100,120]],[2.52,[135,4]]]);
            move(dip,"Opacity",[[2.30,100],[2.52,0]]);
            var crown=show(bentukBaru(c,"02 Splash / rising lip"),hit,2.95,540,surface);
            contour(crown,[[-160,0],[-118,-115],[0,-24],[118,-115],[160,0],[0,32]],
                [[35,0],[38,70],[-68,0],[-45,30],[-90,0],[86,0]],
                [[90,0],[45,30],[68,0],[-38,70],[-35,0],[-86,0]],[.37,.78,1],73);
            move(crown,"Scale",[[hit,[25,0]],[2.36,[83,100]],[2.59,[110,21]],[2.93,[150,0]]]);
            move(crown,"Opacity",[[2.4,100],[2.84,0]]);
            var jet=show(bentukBaru(c,"02 Splash / rebound"),2.3,3.18,540,surface);
            contour(jet,[[-102,0],[0,-135],[102,0],[0,18]],[[38,0],[-41,0],[-94,0],[43,0]],[[94,0],[41,0],[-38,0],[-43,0]],[.37,.78,1],77);
            oval(jet,-8,-111,9,19,white,90);
            move(jet,"Scale",[[2.3,[100,0]],[2.54,[76,96]],[2.87,[120,0]],[3,[60,18]],[3.18,[90,0]]]);
            // A short ballistic arc for each secondary drop, sampled at the comp rate.
            for(var j=0;j<6;j++) {
                var side=j%2?1:-1, tier=Math.floor(j/2);
                var launch=hit+tier/30, frames=19+6*tier+(j%2)*2;
                var beadLayer=bead( "02 Splash / "+(j+1),launch,launch+frames/30,16-3*tier);
                var pos=tf(beadLayer,"ADBE Position");
                for(var m=0;m<=frames;m++){
                    var u=m/frames;
                    pos.setValueAtTime(launch+m/30,[540+side*(18+19*tier+(105+69*tier)*u),
                        surface-4*(85+66*tier+18*(j%2))*u*(1-u)+u*(tier-1)*41]);
                }
                move(beadLayer,"Scale",[[launch,[20,20]],[launch+.12,[82,126]],
                    [launch+frames/60,[92,92]],[launch+frames/30,[0,0]]]);
                move(beadLayer,"Rotate Z",[[launch,side*32],[launch+frames/30,-side*48]]);
            }
            for(var i=0;i<count;i++){
                var t=hit+i*.33, w=848-i*30;
                var ring=show(bentukBaru(c,"03 Ripple / "+(i+1)),t,length,540,surface);
                for(var h=0;h<2;h++){
                    var group=isiGrup(ring), ellipse=group.addProperty("ADBE Vector Shape - Ellipse");
                    ellipse.property("ADBE Vector Ellipse Position").setValue([0,h?5:0]);
                    var diameter=ellipse.property("ADBE Vector Ellipse Size");
                    for(var f=0;f<=18;f++){
                        var radius=55+(w-55)*(1-Math.pow(1-f/18,2));
                        diameter.setValueAtTime(t+f/10,[radius,.207*radius]);
                    }
                    garis(group,h?deep:white,8);
                    group.property(2).property("ADBE Vector Stroke Opacity").setValue(h?36:94);
                    motionKeys(group.property(2).property("ADBE Vector Stroke Width"),[[t,10],[t+.67,5],[t+1.8,2]]);
                }
                ring.moveAfter(jet);
                if(circleEnd && i===count-1){
                    move(ring,"Position",[[4.45,[540,surface]],[5.61,[540,920]]]);
                    move(ring,"Scale",[[4.45,[100,100]],[5.61,[88,420]]]);
                    move(ring,"Opacity",[[t,0],[t+.1,85],[4.45,66],[5.18,52],[5.63,0]]);
                } else move(ring,"Opacity",[[t,0],[t+.10,93],[t+.72,70],[t+1.8,0]]);
            }
            if (withSound) {
                placeSound(c,impact,"Drop",1,hit-.03);
                placeSound(c,waves,"Waves",-2,hit+.15);
                placeSound(c,waves,"Tail",-6,hit+1.1);
            }
            instance=parent.layers.add(c);
            instance.name=name;
            instance.startTime=at;
            span(instance,at,length);
            var scale=Math.min(parent.width,parent.height)*percent/1080;
            tf(instance,"ADBE Scale").setValue([scale,scale]);
            tf(instance,"ADBE Position").setValue([parent.width/2,parent.height/2]);
            var selected=parent.selectedLayers;
            for(var q=0;q<selected.length;q++) selected[q].selected=false;
            instance.selected=true;
            return instance;
        } catch(err) {
            if(instance) instance.remove();
            if(c) c.remove();
            throw err;
        } finally { app.endUndoGroup(); }
    }

    function insertRipples(percent,count,withSound,circleEnd) {
        var parent=compAktif();
        return waterScene(parent,parent.time,percent,count,withSound===true,circleEnd===true);
    }

    // Standalone R3 slider. Geometry and reflections remain editable shape groups.
    // Front-to-back translucent vector groups, shared by Intro and Slider.
    function liquidThumb(l,rgb,intro){
        var white=[1,1,1],ink=[.14,.17,.34];
        function disc(x,y,w,h,col,alpha){
            var g=isiGrup(l),e=g.addProperty("ADBE Vector Shape - Ellipse");
            e.property("ADBE Vector Ellipse Size").setValue([w,h]);
            e.property("ADBE Vector Ellipse Position").setValue([x,y]);
            isiWarna(g,col,alpha);
        }
        if(intro){
            for(var i=-1;i<=1;i+=2){
                var g=isiGrup(l),r=g.addProperty("ADBE Vector Shape - Rect");
                r.property("ADBE Vector Rect Size").setValue([15,53]);
                r.property("ADBE Vector Rect Position").setValue([i*15,0]);
                r.property("ADBE Vector Rect Roundness").setValue(7);
                isiWarna(g,ink,100);
                motionKeys(g.property(2).property("ADBE Vector Fill Opacity"),[[2.96,100],[3.13,0]]);
            }
            var play=isiGrup(l),shape=new Shape();
            shape.vertices=[[-17,-29],[32,0],[-17,29]];
            shape.inTangents=[[-6,4],[0,-6],[6,4]];
            shape.outTangents=[[6,-4],[0,6],[-6,-4]];
            shape.closed=true;
            play.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(shape);
            isiWarna(play,[.19,.21,.77],100);
            motionKeys(play.property(2).property("ADBE Vector Fill Opacity"),[[3.11,0],[3.28,100],[6,100],[6.36,0]]);
        }
        disc(-24,-61,56,9,white,88);
        disc(39,55,23,6,white,80);
        for(var n=0;n<14;n++){
            var v=n/13,d=93+73*v;
            disc(-12*(1-v),-26*(1-v),d,d,white,12-6*v);
        }
        var body=isiGrup(l),oval=body.addProperty("ADBE Vector Shape - Ellipse");
        oval.property("ADBE Vector Ellipse Size").setValue([170,170]);
        isiWarna(body,rgb,48);
        if(intro){
            motionKeys(body.property(2).property("ADBE Vector Fill Opacity"),[[6,8],[6.8,48]]);
        }
        garis(body,white,6);
        disc(0,0,178,178,white,83);
    }
    function sliderSettings(layer) {
        var src=layer && layer.source;
        if(!(src instanceof CompItem) || String(src.comment).indexOf("KKSlider1|")!==0)
            throw new Error("Pilih satu layer Slider Air dari KontenKit.");
        return src.comment.split("|");
    }
    function selectedSlider(){
        var sel=compAktif().selectedLayers;
        if(sel.length!==1) throw new Error("Pilih satu layer Slider Air.");
        sliderSettings(sel[0]);
        return sel[0];
    }
    function bubbleSlider(hex,seconds,direction,edit){
        var parent=compAktif(), layer=edit?selectedSlider():null;
        var start=edit?layer.inPoint:parent.time, fps=parent.frameRate;
        var len=Math.round(Number(String(seconds).replace(",","."))*fps)/fps;
        hex=String(hex).replace(/^#?/,"").toUpperCase();
        if(!/^[0-9A-F]{6}$/.test(hex)) throw new Error("Gunakan 6 digit HEX, misalnya #1952F2.");
        if(!(len>=.3 && isFinite(len))) throw new Error("Durasi minimal 0,3 detik.");
        if(start+len>parent.duration+.00001) throw new Error("Sisa waktu kurang. Kurangi durasi.");
        if(direction!=="right" && direction!=="left" && direction!=="both") throw new Error("Pilih arah geser.");
        if(edit && (layer.locked || layer.stretch!==100 || Math.abs(layer.startTime-start)>.001))
            throw new Error("Buka kunci dan gunakan slider utuh tanpa trim atau stretch.");
        var rgb=[],tint=[], white=[1,1,1], name=namaBaru(parent,"KK / Slider Air"), scene;
        for(var i=0;i<3;i++){
            rgb[i]=parseInt(hex.substr(i*2,2),16)/255;
            tint[i]=.57+.43*rgb[i];
        }
        app.beginUndoGroup("KontenKit / Slider Air");
        try{
            scene=app.project.items.addComp(edit?layer.name:name,1080,300,1,len,fps);
            scene.comment=["KKSlider1",hex,len,direction].join("|");
            function bar(title,color){
                var l=bentukBaru(scene,title),g=isiGrup(l),r=g.addProperty("ADBE Vector Shape - Rect");
                r.property("ADBE Vector Rect Roundness").setValue(18);
                isiWarna(g,color,100);
                return [l,r.property("ADBE Vector Rect Size")];
            }
            var rail=bar("01 Jalur putih",white);
            rail[1].setValue([768,36]);
            var fill=bar("02 Progres",rgb), bubble=bentukBaru(scene,"03 Gelembung");
            liquidThumb(bubble,rgb,false);
            function shadow(l,depth){
                var fx=l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
                fx.property(1).setValue([.04,.09,.21,1]);fx.property(2).setValue(23);
                fx.property(3).setValue(180);fx.property(4).setValue(depth);fx.property(5).setValue(depth*3);
            }
            shadow(rail[0],7);shadow(bubble,14);
            var end=len-1/fps, turns=direction==="both"?2:1;
            var centers=[],sizes=[],mids=[],stretch=[];
            for(var k=0;k<=turns;k++){
                var t=end*k/turns,x=(k%2===1)!==(direction==="left")?906:174;
                centers.push([t,[x,150]]);
                sizes.push([t,[x-156,36]]);
                mids.push([t,[(x+156)/2,150]]);
                stretch.push([t,k===1&&turns===2?[54,61]:[57,57]]);
                if(k<turns) stretch.push([t+end/(2*turns),[65,52]]);
            }
            motionKeys(tf(bubble,"ADBE Position"),centers);
            motionKeys(tf(bubble,"ADBE Scale"),stretch);
            motionKeys(tf(fill[0],"ADBE Position"),mids);
            motionKeys(fill[1],sizes);
            if(edit){
                var old=layer.source,keepName=layer.name;
                layer.replaceSource(scene,false);
                layer.name=keepName;
                layer.outPoint=start+len;
                if(old.usedIn.length===0) old.remove();
            }else{
                layer=parent.layers.add(scene);
                layer.name=name;
                layer.startTime=start;
                span(layer,start,len);
                var scale=Math.min(parent.width/1080,parent.height/300)*100;
                tf(layer,"ADBE Scale").setValue([scale,scale]);
                var sel=parent.selectedLayers;
                for(var q=0;q<sel.length;q++) sel[q].selected=false;
            }
            layer.selected=true;
            return layer;
        }catch(err){
            if(scene && scene.usedIn.length===0) scene.remove();
            throw err;
        }finally{app.endUndoGroup();}
    }
    function introSignature(c) {
        var mark=app.project.items.addComp("ZAID - Keyframe Z",240,240,1,30,30);
        var ink=[.035,.075,.21], mint=[.15,1,.78];
        function block(name,w,h,r,color,x,y,angle) {
            var layer=bentukBaru(mark,name), group=isiGrup(layer);
            var rect=group.addProperty("ADBE Vector Shape - Rect");
            rect.property("ADBE Vector Rect Size").setValue([w,h]);
            rect.property("ADBE Vector Rect Roundness").setValue(r);
            isiWarna(group,color,100);
            tf(layer,"ADBE Position").setValue([x,y]);
            tf(layer,"ADBE Rotate Z").setValue(angle);
            return layer;
        }
        var base=block("Ink",216,216,62,ink,120,120,0);
        motionKeys(tf(base,"ADBE Scale"),[[0,[0,0]],[.38,[100,100]]]);
        function bar(name,x,y,w,angle,t) {
            var l=block(name,w,25,12.5,[1,1,1],x,y,angle);
            motionKeys(tf(l,"ADBE Scale"),[[t,[0,0]],[t+.25,[100,100]]]);
        }
        bar("Z - top",117,68,126,0,.12);
        bar("Z - diagonal",118,120,168,-45,.25);
        bar("Z - lower",101,172,95,0,.4);
        var diamond=block("Mint keyframe",37,37,6,mint,179,172,45);
        motionKeys(tf(diamond,"ADBE Position"),[[.1,[63,68]],[.35,[170,68]],[.55,[66,172]],[.84,[179,172]]]);
        motionKeys(tf(diamond,"ADBE Scale"),[[0,[0,0]],[.2,[80,80]],[.84,[116,116]],[1,[100,100]]]);
        function stamp(name,t,len,x,y,size) {
            var layer=c.layers.add(mark);
            layer.name=name;
            layer.startTime=t;
            span(layer,t,len);
            tf(layer,"ADBE Position").setValue([x,y]);
            tf(layer,"ADBE Scale").setValue([size,size]);
            return layer;
        }
        var header=stamp("Brand / Keyframe Z",0,25.75,383,235,30);
        motionKeys(tf(header,"ADBE Opacity"),[[25.4,100],[25.75,0]]);
        stamp("Brand / closing signature",25.8,4.2,540,536,90);
    }

    // Times in seconds. Each sound is kept on its own editable layer.
    function zaidIntro(withAudio,displayName,tagline) {
        displayName=String(displayName||"").replace(/^\s+|\s+$/g,"") || "Zaid";
        tagline=String(tagline||"").replace(/^\s+|\s+$/g,"") || "Motion with Purpose";
        var cues=[
            ["ambience_breeze",0,-5],["whoosh_soft",.02,-6],["tap_soft",.56,-3],
            ["click",2.99,0],["whoosh_soft",5.8,-6],["tap_soft",6.5,-4],
            ["slide",6.8,2],["slide",8.35,0],["whoosh_soft",9.45,-8],
            ["whoosh_long",14.1,-8],["page_turn",14.85,0],["page_turn",15.55,-5],
            ["whoosh_long",17.95,-5],["tap_low",18.75,-2],["tap_soft",18.95,-5],
            ["whoosh_soft",21.55,-6],["tap_soft",22.4,-4],["tap_soft",22.75,-5],
            ["click",23.68,0],["whoosh_soft",23.78,-7],["tap_low",24.36,-4],
            ["leaf_rustle",24.4,1],["whoosh_long",25.6,-5],["tap_soft",26.63,-2]
        ];
        var samples={};
        if(withAudio===true) for(var n=0;n<cues.length;n++) {
            var key=cues[n][0];
            if(!samples[key]) samples[key]=soundSource(key);
        }
        app.beginUndoGroup("KontenKit / ZAID PRD intro");
        try {
            var c=app.project.items.addComp("ZAID PRD - Motion with Purpose",1080,1920,1,30,30);
            c.openInViewer();
            var ink=[.045,.09,.21], blue=[.10,.32,.95], white=[1,1,1], muted=[.27,.36,.54];
            function move(l,key,rows) { motionKeys(tf(l,"ADBE "+key),rows); }
            function show(l,a,b,x,y) {
                span(l,a,b-a);
                tf(l,"ADBE Position").setValue([x,y]);
                return l;
            }
            function fade(l,a,b) { move(l,"Opacity",[[a,0],[a+.28,100],[b-.28,100],[b,0]]); }
            function plate(name,a,b,x,y,w,h,r,col) {
                var l=show(bentukBaru(c,name),a,b,x,y);
                var g=isiGrup(l), rect=g.addProperty("ADBE Vector Shape - Rect");
                rect.property("ADBE Vector Rect Size").setValue([w,h]);
                rect.property("ADBE Vector Rect Roundness").setValue(r);
                isiWarna(g,col,100);
                return l;
            }
            function lift(l) {
                var fx=l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
                fx.property(1).setValue(ink.concat([1]));
                fx.property(2).setValue(20); fx.property(3).setValue(180);
                fx.property(4).setValue(22); fx.property(5).setValue(65);
                return l;
            }
            function art(name,a,b,x,y,size,angle) {
                var l=insertVector(name,"",Math.round(30*(b-a)),size);
                l.outPoint=b;
                show(l,a,b,x,y);
                if(angle) tf(l,"ADBE Rotate Z").setValue(angle);
                fade(l,a,b);
                return l;
            }
            function pointer(a,b,x,y) {
                var l=art("Pointer",a,b,x,y,11);
                move(l,"Position",[[a,[905,y+285]],[a+.68,[x,y]],[a+.79,[x+7,y+8]],[a+.94,[x,y]],[b,[x+140,y+95]]]);
                return l;
            }
            var W = 1080, H = 1920, NAVY = [0.045, 0.075, 0.19], BLUE = [0.12, 0.30, 0.93];
            var p=app.project, list=[];


            function ease(prop, inf) {
              inf = inf || 80;
              for (var k = 1; k <= prop.numKeys; k++) {
                var n = 1, v = prop.keyValue(k);
                var t = prop.propertyValueType;
                if (t === PropertyValueType.TwoD) n = 2;
                if (t === PropertyValueType.ThreeD) n = 3;
                var a = []; for (var j = 0; j < n; j++) a.push(new KeyframeEase(0, inf));
                try { prop.setTemporalEaseAtKey(k, a, a); } catch (e) { try { prop.setTemporalEaseAtKey(k, [a[0]], [a[0]]); } catch (e2) {} }
              }
            }
            function keys(prop, arr, inf) { for (var k = 0; k < arr.length; k++) prop.setValueAtTime(arr[k][0], arr[k][1]); ease(prop, inf); }
            function fx(layer, name) { return layer.property("ADBE Effect Parade").addProperty(name); }
            function blurKeys(layer, arr, inf) { var b = fx(layer, "ADBE Gaussian Blur 2"); b.property(3).setValue(false); keys(b.property(1), arr, inf); }
            function tr(layer, name) { return layer.property("ADBE Transform Group").property(name); }

            /* ---------- 1. latar "liquid" di comp sendiri ---------- */
            var bg = p.items.addComp("Liquid Background", W / 4, H / 4, 1, c.duration, 30);
            bg.layers.addSolid([0.925, 0.935, 0.985], "Base", W / 4, H / 4, 1);
            function orb(comp, name, color, size, op, blur, path) {
              var s = comp.layers.addShape(); s.name = name;
              var g = s.property("ADBE Root Vectors Group");
              var el = g.addProperty("ADBE Vector Shape - Ellipse"); el.property("ADBE Vector Ellipse Size").setValue([size / 4, size / 4]);
              var f = g.addProperty("ADBE Vector Graphic - Fill"); f.property("ADBE Vector Fill Color").setValue(color);
              tr(s, "ADBE Opacity").setValue(op);
              var q = []; for (var k = 0; k < path.length; k++) q.push([path[k][0], [path[k][1][0] / 4, path[k][1][1] / 4]]);
              keys(tr(s, "ADBE Position"), q, 45);
              var b = fx(s, "ADBE Gaussian Blur 2"); b.property(1).setValue(blur / 4); b.property(3).setValue(false);
              return s;
            }
            orb(bg, "Azure", [0.30, 0.58, 1.0], 900, 80, 230, [[0, [80, 420]], [8, [420, 620]], [16, [140, 1000]], [23, [330, 420]], [30, [160, 620]]]);
            orb(bg, "Violet", [0.62, 0.45, 1.0], 820, 66, 220, [[0, [1040, 700]], [9, [760, 420]], [17, [1000, 1180]], [24, [820, 760]], [30, [980, 500]]]);
            orb(bg, "Rose", [1.0, 0.56, 0.74], 720, 62, 220, [[0, [860, 1600]], [7, [620, 1420]], [15, [280, 1640]], [22, [900, 1500]], [30, [720, 1640]]]);
            orb(bg, "Aqua", [0.36, 0.88, 0.94], 620, 62, 200, [[0, [120, 1500]], [8, [260, 1760]], [16, [920, 1720]], [23, [180, 1340]], [30, [300, 1560]]]);
            orb(bg, "Peach", [1.0, 0.76, 0.56], 420, 55, 160, [[0, [760, 180]], [10, [220, 200]], [20, [860, 240]], [30, [500, 120]]]);
            // butiran cair kecil yang terlihat tajam, supaya kaca punya sesuatu untuk dibiaskan
            orb(bg, "Bead 1", [0.34, 0.50, 1.0], 190, 75, 6, [[0, [120, 1180]], [10, [190, 920]], [20, [110, 1240]], [30, [180, 1020]]]);
            orb(bg, "Bead 2", [0.86, 0.50, 0.96], 130, 72, 5, [[0, [960, 420]], [10, [900, 640]], [20, [980, 380]], [30, [920, 560]]]);
            orb(bg, "Bead 3", [0.30, 0.80, 0.98], 90, 80, 3, [[0, [860, 1400]], [10, [960, 1240]], [20, [830, 1500]], [30, [920, 1360]]]);


            var back = c.layers.add(bg); back.name = "Background"; tr(back, "ADBE Scale").setValue([408, 408]);

            /* ---------- 2. kartu liquid glass yang berubah bentuk tiap adegan ---------- */
            // waktu, pusat, ukuran, radius
            var S = [[0, [540, 830], [860, 660], 110], [0.75, [540, 830], [940, 800], 96],
              [5.75, [540, 830], [940, 800], 96], [6.55, [540, 850], [960, 580], 150],
              [9.45, [540, 850], [960, 580], 150], [10.2, [540, 920], [720, 960], 300],
              [11.9, [540, 920], [720, 960], 300], [12.6, [540, 990], [1040, 1040], 200],
              [14.6, [540, 990], [1040, 1040], 200], [15.4, [540, 1100], [880, 900], 100],
              [17.9, [540, 1100], [880, 900], 100], [18.8, [540, 970], [860, 1240], 120],
              [21.6, [540, 970], [860, 1240], 120], [22.4, [540, 905], [880, 760], 90],
              [25.6, [540, 905], [880, 760], 90], [26.4, [540, 1010], [940, 720], 130], [30, [540, 1010], [940, 720], 130]];
            function card(name) {
              var s = c.layers.addShape(); s.name = name;
              var g = s.property("ADBE Root Vectors Group");
              var r = g.addProperty("ADBE Vector Shape - Rect");
              var size = [], round = [], pos = [];
              for (var k = 0; k < S.length; k++) { pos.push([S[k][0], S[k][1]]); size.push([S[k][0], S[k][2]]); round.push([S[k][0], S[k][3]]); }
              keys(r.property("ADBE Vector Rect Size"), size, 78);
              keys(r.property("ADBE Vector Rect Roundness"), round, 78);
              keys(tr(s, "ADBE Position"), pos, 78);
              keys(tr(s, "ADBE Opacity"), [[0, 0], [0.5, 100]], 60);
              return s;
            }
            function addFill(s, col, op) { var f = s.property("ADBE Root Vectors Group").addProperty("ADBE Vector Graphic - Fill"); f.property("ADBE Vector Fill Color").setValue(col); f.property("ADBE Vector Fill Opacity").setValue(op); }
            function addStroke(s, col, op, w) { var f = s.property("ADBE Root Vectors Group").addProperty("ADBE Vector Graphic - Stroke"); f.property("ADBE Vector Stroke Color").setValue(col); f.property("ADBE Vector Stroke Opacity").setValue(op); f.property("ADBE Vector Stroke Width").setValue(w); }

            var shadow = card("Glass Shadow"); addFill(shadow, [0.22, 0.28, 0.62], 24);
            var sb = fx(shadow, "ADBE Gaussian Blur 2"); sb.property(1).setValue(90); sb.property(3).setValue(false);
            var sm = card("Glass Matte A"); addFill(sm, [1, 1, 1], 100);
            shadow.moveBefore(back);
            // isi kaca: salinan latar yang diperbesar, diburamkan, diterangkan
            var lens = c.layers.add(bg); lens.name = "Glass Refraction";
            tr(lens, "ADBE Scale").setValue([496, 496]);
            var lb = fx(lens, "ADBE Gaussian Blur 2"); lb.property(1).setValue(34); lb.property(3).setValue(true);
            lens.moveBefore(shadow); sm.moveBefore(lens);
            lens.setTrackMatte(sm, TrackMatteType.ALPHA);
            var tint = card("Glass Card"); addFill(tint, [1, 1, 1], 34); tint.moveBefore(sm);
            var rim = card("Glass Rim"); addStroke(rim, [1, 1, 1], 95, 4); rim.moveBefore(tint);
            var glow = card("Glass Edge Glow"); addStroke(glow, [1, 1, 1], 75, 30);
            var gb = fx(glow, "ADBE Gaussian Blur 2"); gb.property(1).setValue(30); gb.property(3).setValue(false);
            glow.moveBefore(rim);
            // pantulan cahaya yang lewat saat kartu berubah bentuk
            var sm2 = card("Glass Matte B"); addFill(sm2, [1, 1, 1], 100);
            var sheen = c.layers.addShape(); sheen.name = "Glass Sheen";
            var sg = sheen.property("ADBE Root Vectors Group");
            var sr = sg.addProperty("ADBE Vector Shape - Rect"); sr.property("ADBE Vector Rect Size").setValue([180, 2600]);
            var sf = sg.addProperty("ADBE Vector Graphic - Fill"); sf.property("ADBE Vector Fill Color").setValue([1, 1, 1]);
            tr(sheen, "ADBE Rotate Z").setValue(28); tr(sheen, "ADBE Opacity").setValue(55);
            var shb = fx(sheen, "ADBE Gaussian Blur 2"); shb.property(1).setValue(90); shb.property(3).setValue(false);
            var cuts = [0.15, 5.7, 9.4, 11.95, 14.65, 18.0, 21.65, 25.65], path = [];
            for (var k = 0; k < cuts.length; k++) path.push([cuts[k], [-500, 960]], [cuts[k] + 1.3, [1600, 960]]);
            keys(tr(sheen, "ADBE Position"), path, 55);
            sheen.moveBefore(glow); sm2.moveBefore(sheen);
            sheen.setTrackMatte(sm2, TrackMatteType.ALPHA);

            // Key poses drive both the bubble and the two ends of the blue fill.
            var track=lift(plate("Switch to slider",0,10.1,540,1010,412,212,106,blue));
            function shapes(l){return l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");}
            var rail=shapes(track);
            motionKeys(rail.property(1).property("ADBE Vector Rect Size"),[[0,[0,0]],[.6,[548,198]],[6,[548,198]],[6.8,[768,36]],[9.3,[768,36]],[10,[0,0]]]);
            var paint=rail.property(2).property("ADBE Vector Fill Color");
            var smoke=[.20,.235,.32], active=[.175,.18,.76];
            motionKeys(paint,[[2.98,smoke],[3.32,active],[6,active],[6.74,white]]);
            motionKeys(rail.property(2).property("ADBE Vector Fill Opacity"),[[2.98,79],[3.32,85],[6,85],[6.74,100]]);
            garis(rail,white,3);
            rail.property(3).property("ADBE Vector Stroke Opacity").setValue(84);
            // Feathered internal bevel follows the capsule, then dissolves into the rail.
            for(var k=0;k<10;k++){
                var bevel=isiGrup(track),edge=bevel.addProperty("ADBE Vector Shape - Rect");
                edge.property("ADBE Vector Rect Roundness").setValue(105);
                edge.property("ADBE Vector Rect Size").setValue([546-k*4,196-k*4]);
                garis(bevel,white,4);
                motionKeys(bevel.property(2).property("ADBE Vector Stroke Opacity"),
                    [[.48,0],[.66,14-k*1.4],[5.99,14-k*1.4],[6.08,0]]);
            }
            var progress=plate("Isi biru",6.8,10,0,1010,0,36,18,blue);
            var knob=lift(show(bentukBaru(c,"Slider handle"),.2,10.1,441,1010));
            var poses=[[6.8,174],[8.3,906],[9.3,174],[10,540]];
            var centers=[[2.98,[365,1010]],[3.32,[722,1010]],[3.48,[715,1010]],[6,[715,1010]]], widths=[], mids=[];
            for(var m=0;m<poses.length;m++){
                var when=poses[m][0], x=poses[m][1], left=m===3?540:156;
                centers.push([when,[x,1010]]);
                widths.push([when,[x-left,m===3?0:36]]);
                mids.push([when,[(x+left)/2,1010]]);
            }
            move(knob,"Position",centers);
            move(progress,"Position",mids);
            motionKeys(shapes(progress).property(1).property("ADBE Vector Rect Size"),widths);
            move(knob,"Scale",[[.2,[0,0]],[.6,[92,92]],[2.93,[92,92]],[3,[82,82]],[3.14,[114,82]],[3.32,[90,95]],[3.48,[92,92]],[6,[92,92]],[6.8,[57,57]],[7.55,[65,52]],[8.3,[55,61]],[8.45,[57,57]],[8.8,[64,53]],[9.3,[54,60]],[9.6,[57,57]],[10.1,[0,0]]]);
            liquidThumb(knob,blue,true);
            function stateLabel(title,x,a,b){
                var label=word(title,"Inter-SemiBold",56,white,-25);
                label.name="Status / "+title;
                show(label,a,b,x,1030);
                move(label,"Opacity",[[a,0],[a+.20,100],[b-.17,100],[b,0]]);
            }
            stateLabel("Diam",629,.37,3.06);
            stateLabel("Gerak",454,3.21,6.24);
            var tapPointer=pointer(2.25,4.08,378,1032);
            tf(tapPointer,"ADBE Position").setValueAtTime(3.37,[395,1170]);
            var book=art("Open book",14.78,18.25,540,925,53);
            move(book,"Scale",[[14.78,[8,143]],[15.6,[143,143]]]);
            var top=lift(art("Night",18,22.28,540,610,62,-6));
            var bottom=lift(art("Calendar",18.1,22.28,540,1330,51,5));
            move(top,"Position",[[18,[540,940]],[18.85,[540,610]],[21.6,[540,610]],[22.28,[540,950]]]);
            move(bottom,"Position",[[18.1,[540,970]],[18.85,[540,1330]],[21.6,[540,1330]],[22.28,[540,950]]]);
            art("Cloud",22.38,26,340,928,25);
            art("Sprout",22.45,26,730,928,22);
            pointer(22.93,24.6,771,1032);
            var sprout=art("Sprout",23.72,26,540,1470,23);
            move(sprout,"Position",[[23.72,[730,930]],[24.38,[540,1470]]]);
            var pill=lift(plate("YouTube CTA",26.6,30,540,1240,834,129,65,ink));
            fade(pill,26.6,30);
            for(var i=1;i<=c.numLayers;i++) list.push(c.layer(i));
            function word(txt, font, size, color, track) {
              var l = c.layers.addText(txt), sp = l.property("Source Text"), d = sp.value;
              d.resetCharStyle(); d.font = font; d.fontSize = size; d.applyFill = true; d.applyStroke = false;
              d.fillColor = color; d.tracking = track; d.justification = ParagraphJustification.CENTER_JUSTIFY;
              sp.setValue(d); return l;
            }
            // parts: [["Tanpa",0],["musik",1]] ; 1 = serif italic
            function line(parts, y, size, tin, tout, color, accent, font) {
              var ls = [], ws = [], total = 0, gap = size * 0.25;
              for (var k = 0; k < parts.length; k++) {
                var it = parts[k][1] === 1;
                var l = word(parts[k][0], it ? "InstrumentSerif-Italic" : (font || "Inter-SemiBold"), it ? size * 1.24 : size, it ? accent : color, it ? -10 : -35);
                var r = l.sourceRectAtTime(0, false);
                ls.push(l); ws.push(r.width); total += r.width + (k ? gap : 0);
              }
              var fit=Math.min(1,840/Math.max(1,total));
              gap*=fit;
              var x = 540 - total*fit / 2;
              for (var k = 0; k < ls.length; k++) {
                var l = ls[k], cx = x + ws[k]*fit / 2, a = tin + k * 0.14;
                x += ws[k]*fit + gap;
                l.inPoint = tin; l.outPoint = Math.min(c.duration, tout + 0.05);
                var out = tout - 0.42 + k * 0.04;
                keys(tr(l, "ADBE Position"), [[a, [cx, y + size * 0.55]], [a + 0.75, [cx, y]], [out, [cx, y]], [tout, [cx, y - size * 0.3]]], 85);
                keys(tr(l, "ADBE Scale"), [[a, [93*fit, 93*fit]], [a + 0.8, [100*fit, 100*fit]]], 85);
                keys(tr(l, "ADBE Opacity"), [[a, 0], [a + 0.45, 100], [out, 100], [tout - 0.02, 0]], 65);
                blurKeys(l, [[a, 30], [a + 0.6, 0], [out, 0], [tout, 24]], 70);
              }
              return ls;
            }
            line([["ZAID", 0], ["PRD", 0]], 250, 40, 0.05, 25.75, [0.20, 0.27, 0.46], BLUE);
            line([["Tanpa", 0], ["musik", 1]], 590, 126, 0.25, 6.0, NAVY, BLUE);
            line([["Bisa", 0], ["tetap", 0], ["hidup?", 1]], 752, 92, 3.15, 6.0, NAVY, BLUE);
            line([["Geser", 1]], 720, 140, 6.3, 9.7, NAVY, NAVY);
            line([["Satu", 0], ["tetes", 1]], 650, 112, 9.8, 12.15, NAVY, BLUE);
            line([["Jadi", 0], ["riak", 1]], 680, 122, 12.2, 14.85, NAVY, BLUE);
            line([["Jadi", 0], ["cerita", 1]], 1390, 118, 15.3, 18.15, NAVY, BLUE);
            line([["Saya", 0], [displayName, 1]], 988, 112, 18.6, 21.85, NAVY, BLUE);
            line([["KontenKit", 0]], 668, 84, 22.3, 26.0, NAVY, BLUE);
            line([["vector", 1], ["library", 1]], 750, 46, 22.55, 26.0, BLUE, BLUE);
            var cl = line([["Cloud", 0]], 1118, 40, 22.75, 26.0, NAVY, BLUE, "Inter-Medium")[0];
            // label "Sprout" di kanan
            var sp1 = line([["Sprout", 0]], 1118, 40, 22.85, 26.0, NAVY, BLUE, "Inter-Medium")[0];
            function shiftX(layer, x) { var pp = tr(layer, "ADBE Position"); for (var k = 1; k <= pp.numKeys; k++) { var v = pp.keyValue(k); pp.setValueAtTime(pp.keyTime(k), [x, v[1]]); } ease(pp, 85); }
            shiftX(cl, 340);
            shiftX(sp1, 730);
            line([["ZAID", 0], ["PRD", 0]], 880, 160, 25.9, 30.0, NAVY, BLUE, "Inter-Bold");
            var tagParts=[], tokens=tagline.split(/\s+/);
            for(var j=0;j<tokens.length;j++) if(tokens[j]) tagParts.push([tokens[j],1]);
            line(tagParts, 1030, 70, 26.3, 30.0, BLUE, BLUE);
            var cta = line([["Tutorial lengkap di YouTube ZAID PRD", 0]], 1253, 36, 26.85, 30.0, [1, 1, 1], BLUE);
            /* ---------- 4. benda ikut muncul halus dari blur ---------- */
            for (var k = 0; k < list.length; k++) {
              var L = list[k];
              if (L.name.indexOf("KK Vector") !== 0 && L.name !== "YouTube CTA") continue;
              var op = tr(L, "ADBE Opacity"); if (!op.numKeys) continue;
              var a = op.keyTime(1), z = op.keyTime(op.numKeys), z0 = op.keyTime(Math.max(1, op.numKeys - 1));
              if (L.name.indexOf("Pointer") < 0) blurKeys(L, [[a, 26], [a + 0.55, 0], [z0, 0], [z, 18]], 70);
              ease(op, 65); ease(tr(L, "ADBE Position"), 82); ease(tr(L, "ADBE Scale"), 82);
              L.motionBlur = true;
            }
            var h = c.layers.byName("Slider handle"); if (h) h.motionBlur = true;
            c.motionBlur = true;

            function isText(L) { return L.property("ADBE Text Properties") !== null && L.property("ADBE Text Properties") !== undefined; }
            function group(name, test) {
              var idx = [], a = 1e9, z = 0;
              for (var i = 1; i <= c.numLayers; i++) {
                var L = c.layer(i);
                if (test(L)) { idx.push(i); a = Math.min(a, L.inPoint); z = Math.max(z, L.outPoint); }
              }
              if (!idx.length) return;
              var comp = c.layers.precompose(idx, name, true);
              comp.motionBlur = c.motionBlur;
              for (var i = 1; i <= c.numLayers; i++) {
                var L = c.layer(i);
                if (L.source === comp || L.name === name) { L.inPoint = Math.max(0, a); L.outPoint = Math.min(c.duration, z); return; }
              }
            }
            function text(name, from, to) { group(name, function (L) { return L.name.indexOf("Status / ")!==0 && isText(L) && L.name.indexOf("TEKS") !== 0 && L.inPoint >= from && L.inPoint < to; }); }

            // dari adegan terakhir ke pertama, supaya urutannya di timeline dari atas ke bawah
            text("TEKS 6 Penutup", 25.8, 31);
            text("TEKS 5 KontenKit", 22, 25.8);
            text("TEKS 4 Cerita dan Zaid", 15, 22);
            text("TEKS 3 Tetes dan Riak", 9.75, 15);
            text("TEKS 2 Geser", 6.2, 9.75);
            text("TEKS 1 Tanpa Musik", 0.15, 6.2);
            text("TEKS 0 Header", 0, 0.15);
            group("GESER", function(L){return L.name.indexOf("Status / ")===0 || L.name==="Slider handle" || L.name==="Switch to slider" || L.name==="Isi biru";});
            group("GAMBAR", function (L) { return L.name.indexOf("KK Vector") === 0 || L.name === "YouTube CTA"; });
            group("KACA", function (L) { return L.name.indexOf("Glass") === 0; });
            var waterLayer=waterScene(c,9.6,100,4,withAudio===true,true);
            waterLayer.moveAfter(c.layers.byName("GESER"));
            introSignature(c);
            if(withAudio===true) for(var j=0;j<cues.length;j++) {
                var cue=cues[j];
                placeSound(c,samples[cue[0]],cue[0],cue[2],cue[1]);
            }
            if(withAudio===true) {
                var audioLayers=[];
                for(var ai=1;ai<=c.numLayers;ai++)
                    if(c.layer(ai).name.indexOf("SFX ")===0) audioLayers.push(ai);
                c.layers.precompose(audioLayers,"SUARA",true);
            }
            c.openInViewer();
            c.time=0;
            return c;
        } finally { app.endUndoGroup(); }
    }
    function interfaceDemo(brand,withSound) {
        if (!brand || !/\S/.test(brand)) throw new Error("Enter an end title.");
        app.beginUndoGroup("Konten Kit: Interface study");
        try {
            if(withSound) soundSource("Tap");
            var c=app.project.items.addComp("KK / Sleep UI",720,720,1,334/30,30);
            c.openInViewer();
            var white=[1,1,1], ink=[.14,.14,.16], grey=[.6,.6,.62], blue=[.04,.52,.98];
            var sky=[.43,.71,.95], black=[.05,.05,.05], paper=[.949,.949,.949];
            function propKeys(p,rows) {
                var keys=[];
                for(var i=0;i<rows.length;i++) keys.push([rows[i][0]/30,rows[i][1]]);
                motionKeys(p,keys);
            }
            function motion(l,key,rows) { propKeys(tf(l,"ADBE "+key),rows); }
            function place(l,a,b,x,y) {
                span(l,a/30,(b-a)/30);
                tf(l,"ADBE Position").setValue([x,y]);
                return l;
            }
            function shadow(l,opacity,distance,softness,color) {
                var fx=l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
                fx.property(1).setValue(color.concat([1]));
                fx.property(2).setValue(opacity);
                fx.property(3).setValue(180);
                fx.property(4).setValue(distance);
                fx.property(5).setValue(softness);
            }
            function tile(name,a,b,x,y,w,h,r,color) {
                var l=place(bentukBaru(c,name),a,b,x,y);
                var g=isiGrup(l),rect=g.addProperty("ADBE Vector Shape - Rect");
                rect.property("ADBE Vector Rect Size").setValue([w,h]);
                rect.property("ADBE Vector Rect Roundness").setValue(r);
                isiWarna(g,color,100);
                return l;
            }
            function contents(l) {
                return l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
            }
            function resize(l,rows) { propKeys(contents(l).property(1).property("ADBE Vector Rect Size"),rows); }
            function scale(l,rows) {
                var values=[];
                for(var i=0;i<rows.length;i++) values.push([rows[i][0],[rows[i][1],rows[i][1]]]);
                motion(l,"Scale",values);
            }
            function fade(l,a,b,n) {
                motion(l,"Opacity",[[a,0],[a+n,100],[b-n,100],[b,0]]);
            }
            function text(s,a,b,x,y,width,color,bold) {
                var l=place(teksBaru(c,s,s,80,color,true),a,b,x,y);
                var p=l.property("ADBE Text Properties").property("ADBE Text Document"),d=p.value;
                d.font=bold?"SegoeUI-Semibold":"SegoeUI";
                d.tracking=bold?-35:-25;
                p.setValue(d);
                var box=l.sourceRectAtTime(a/30,false), size=100*width/Math.max(1,box.width);
                tf(l,"ADBE Anchor Point").setValue([box.left+box.width/2,box.top+box.height/2]);
                tf(l,"ADBE Scale").setValue([size,size,100]);
                return l;
            }
            function path(name,a,b,x,y,points,color,stroke) {
                var l=place(bentukBaru(c,name),a,b,x,y), g=isiGrup(l), shape=new Shape();
                shape.vertices=points; shape.closed=true;
                g.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(shape);
                if(stroke) garis(g,ink,2.2);
                isiWarna(g,color,100);
                return l;
            }
            function moon(a,b,x,y,r,color) {
                var pts=[],i,angle;
                for(i=0;i<=36;i++){
                    angle=(-90-270*i/36)*Math.PI/180;
                    pts.push([r*Math.cos(angle),r*Math.sin(angle)]);
                }
                // Concave inner arc joins the two tips.
                for(i=1;i<25;i++){
                    var t=i/25, u=1-t;
                    pts[36+i]=[r*(u*u-.52*u*t),r*(.52*u*t-t*t)];
                }
                return path("Moon",a,b,x,y,pts,color,false);
            }
            var l, i;
            tile("Day",0,260,360,360,720,720,0,paper);
            // Message expands from a typing indicator, then dips before the control arrives.
            l=tile("Incoming",0,43,360,364,238,62,32,[.9,.9,.91]);
            resize(l,[[0,[90,56]],[6,[252,68]],[11,[237,62]],[36,[237,62]],[40,[169,38]],[43,[364,88]]]);
            motion(l,"Position",[[0,[360,364]],[34,[360,364]],[40,[360,445]],[43,[360,358]]]);
            l=path("Incoming tail",3,38,267,392,[[-9,-11],[17,-3],[-2,17],[0,6]],[.9,.9,.91],false);
            fade(l,3,38,3);
            l=text(brand,2,38,311,318,Math.min(150,Math.max(50,brand.length*9)),grey,false);
            fade(l,2,38,5);
            l=text("Yo bro go to sleep",4,41,360,364,196,ink,false);
            fade(l,4,41,4);
            motion(l,"Position",[[33,[360,364]],[40,[360,445]]]);
            // The same surface turns from a horizontal pill into a vertical control,
            // expands into the sleep report, then collapses to the alarm.
            var surface=tile("Morph / control",41,218,360,360,350,84,44,white);
            resize(surface,[[41,[192,30]],[45,[371,99]],[50,[349,84]],[76,[349,84]],
                [79,[288,116]],[83,[102,398]],[90,[110,342]],[105,[110,353]],
                [110,[410,306]],[115,[462,292]],[122,[442,282]],[183,[442,282]],
                [190,[387,235]],[195,[250,59]],[201,[286,68]],[211,[286,68]],[217,[313,56]]]);
            motion(surface,"Position",[[41,[360,433]],[46,[360,350]],[51,[360,360]],
                [210,[360,360]],[217,[360,194]]]);
            motion(surface,"Rotate Z",[[78,0],[81,-17],[86,3],[91,0],[105,0],[109,7],[114,0]]);
            propKeys(contents(surface).property(1).property("ADBE Vector Rect Roundness"),[[78,44],[85,55],[105,55],[115,26],[186,26],[198,35]]);
            propKeys(contents(surface).property(2).property("ADBE Vector Fill Color"),[[76,white],[84,[.79,.79,.79]],
                [105,[.79,.79,.79]],[112,white],[187,white],[196,[.17,.17,.18]]]);
            shadow(surface,17,6,27,[0,0,0]);
            l=text("Can't sleep?",44,80,326,357,190,ink,true);
            fade(l,44,80,4);
            l=tile("Moon well",44,80,477,358,70,70,35,[.88,.88,.89]);
            scale(l,[[44,5],[50,108],[54,100],[75,100],[80,0]]);
            l=moon(45,80,478,358,18,[.4,.09,.92]);
            scale(l,[[45,0],[52,100],[75,100],[80,0]]);
            l=tile("Sleep level",83,110,360,467,110,138,55,sky);
            resize(l,[[83,[103,105]],[89,[110,127]],[98,[110,248]],[104,[110,217]],[109,[171,184]]]);
            motion(l,"Position",[[83,[360,482]],[89,[360,473]],[98,[360,411]],[104,[360,426]],[109,[360,388]]]);
            l=tile("Level edge",84,108,360,440,110,109,0,sky);
            resize(l,[[84,[107,35]],[89,[110,59]],[98,[110,190]],[104,[110,152]],[108,[110,140]]]);
            motion(l,"Position",[[84,[360,454]],[89,[360,439]],[98,[360,382]],[104,[360,399]],[108,[360,390]]]);
            l=moon(84,110,360,470,23,white);
            fade(l,84,110,3);
            l=text("Sleep",110,192,360,247,67,grey,false); fade(l,110,192,5);
            l=text("6h 7m",111,156,360,315,174,ink,true); fade(l,111,156,7);
            var labels=["Light","Mid","Deep"], hours=["1h 22m","3h 49m","2h 55m"];
            var colors=[[.66,.82,.99],sky,[.13,.53,.9]];
            for(i=0;i<3;i++){
                var x=224+132*i, row=307+54*i, dest=294+94*i, h=[104,164,140][i], delay=i*2;
                l=tile("Phase / "+labels[i],111+delay,192,x,399,78,26,13,colors[i]);
                scale(l,[[111+delay,0],[119+delay,100],[184,100],[192,0]]);
                motion(l,"Position",[[146+delay,[x,399]],[160+delay,[200,row]]]);
                l=text(labels[i],115+delay,190,x,434,[47,34,52][i],ink,false);
                fade(l,115+delay,190,5);
                motion(l,"Position",[[146+delay,[x,434]],[160+delay,[200,row]]]);
                var base=tf(l,"ADBE Scale").value[0];
                scale(l,[[146+delay,base],[160+delay,base*.64]]);
                l=text(hours[i],117+delay,191,x,462,60,grey,false);
                fade(l,117+delay,191,4);
                motion(l,"Position",[[147+delay,[x,462]],[161+delay,[dest,462]]]);
                base=tf(l,"ADBE Scale").value[0];
                scale(l,[[147+delay,base],[161+delay,base*.76]]);
                l=tile("Time dot",117+delay,153+delay,x-42,462,9,9,5,colors[0]);
                fade(l,117+delay,153+delay,4);
                l=tile("Graph / "+labels[i],153+delay,191,dest,440,11,h,6,colors[i]);
                resize(l,[[153+delay,[11,1]],[167+delay,[11,h]],[184,[11,h]],[191,[11,1]]]);
                motion(l,"Position",[[153+delay,[dest,440]],[167+delay,[dest,440-h/2]],[184,[dest,440-h/2]],[191,[dest,440]]]);
            }
            function alarmPart(l,x,y) {
                fade(l,194,217,4);
                motion(l,"Position",[[210,[x,y]],[217,[x,y-166]]]);
            }
            alarmPart(text("Alarm",194,217,337,366,40,sky,false),337,366);
            alarmPart(text("7:00am",194,217,419,359,112,sky,false),419,359);
            alarmPart(tile("Clock",194,217,255,361,31,31,16,sky),255,361);
            for(i=-1;i<=1;i+=2) alarmPart(tile("Bell",194,217,255+i*11,348,11,8,4,sky),255+i*11,348);
            alarmPart(tile("Hour",194,217,255,356,2,12,1,ink),255,356);
            alarmPart(tile("Minute",194,217,251,361,10,2,1,ink),251,361);
            var reply=tile("Reply",216,260,360,360,325,56,28,blue);
            motion(reply,"Position",[[216,[360,540]],[223,[360,346]],[228,[360,360]]]);
            scale(reply,[[216,80],[226,100],[253,100],[259,62]]);
            l=path("Reply tail",225,257,505,386,[[-14,-7],[4,-7],[8,14]],blue,false);
            fade(l,225,257,3);
            l=text("Finally, I got some sleep",218,259,360,360,253,white,false);
            motion(l,"Position",[[218,[360,480]],[223,[360,346]],[228,[360,360]]]);
            fade(l,218,259,5);
            // Hand-drawn pointer with a separate rotation track, hidden during each hold.
            var hand=[[-4,-22],[-2,-25],[2,-25],[4,-22],[4,-9],[7,-11],[10,-10],[11,-7],
                [14,-8],[17,-6],[17,-3],[20,-4],[23,-1],[22,8],[17,18],[17,22],
                [-6,22],[-7,18],[-19,4],[-19,1],[-16,-1],[-12,0],[-5,7]];
            l=path("Pointer",0,220,360,360,hand,white,true);
            motion(l,"Position",[[0,[246,300]],[13,[361,204]],[29,[514,293]],[40,[478,501]],[50,[460,456]],
                [59,[251,274]],[65,[199,346]],[76,[365,447]],[87,[248,421]],[98,[226,369]],
                [105,[272,353]],[117,[436,197]],[130,[531,272]],[145,[529,278]],[157,[502,348]],
                [170,[545,249]],[182,[480,225]],[198,[393,482]],[208,[436,460]],[219,[369,563]]]);
            motion(l,"Rotate Z",[[0,45],[30,33],[44,180],[62,0],[80,81],[100,-72],[120,46],[160,100],[200,180],[219,225]]);
            motion(l,"Opacity",[[0,0],[4,100],[38,100],[45,0],[53,0],[60,100],[77,100],[84,0],[91,0],[95,100],[108,100],[114,0],[144,0],[150,100],[155,0],[167,0],[171,100],[181,0],[191,0],[198,100],[207,100],[217,0]]);
            for(i=0;i<3;i++){
                var crease=tile("Finger",0,220,360,360,2,11,1,ink);
                crease.parent=l;
                tf(crease,"ADBE Position").setValue([i*6,9]);
                tf(crease,"ADBE Rotate Z").setValue(0);
                var opacity=tf(l,"ADBE Opacity"), rows=[];
                for(var j=1;j<=opacity.numKeys;j++) rows.push([opacity.keyTime(j)*30,opacity.keyValue(j)]);
                motion(crease,"Opacity",rows);
            }
            tile("Night",260,334,360,360,720,720,0,black);
            var badge=tile("Rest",260,297,360,360,160,160,41,[.46,.91,.94]);
            shadow(badge,72,0,108,[.21,.9,1]);
            function settle(l){
                scale(l,[[260,192],[267,99],[280,75],[290,67],[296,9]]);
            }
            settle(badge);
            function bed(x,y,w,h,r,col) {
                var part=tile("Bed",260,296,360,360,w,h,r,col);
                tf(part,"ADBE Anchor Point").setValue([-x,-y]);
                settle(part);
            }
            bed(0,-31,70,23,5,white);
            bed(-16,-22,26,9,4,[.46,.91,.94]);
            bed(16,-22,26,9,4,[.46,.91,.94]);
            bed(0,6,84,32,5,white);
            bed(-39,13,6,25,3,white);
            bed(39,13,6,25,3,white);
            l=text(brand,295,334,360,360,307,white,true);
            var size=tf(l,"ADBE Scale").value[0];
            scale(l,[[295,size*2.6],[301,size*1.6],[315,size],[333,size*.94]]);
            shadow(l,62,0,36,white);
            c.time=0;
            if(withSound) autoSound(-6,false);
            for(i=1;i<=c.numLayers;i++) c.layer(i).selected=false;
            return c;
        } finally { app.endUndoGroup(); }
    }

    var libraryItems=[["Chat bubble","Chat"],["Action button","Button"],["Answer chip","Answer"],
                      ["Analog clock","Clock"],["Stats card","Stats"],["Moon badge","Moon"]];
    function insertAsset(kind,caption,hour,frames,yFraction) {
        var c=compAktif(), t=c.time, d=studioDuration(c,frames);
        var u=Math.min(c.width,c.height)/1080, x=c.width/2, y=c.height*(yFraction||.5);
        var ink=[.045,.085,.19],blue=[.035,.36,.91],white=[1,1,1],mint=[.68,.97,.84];
        var known=false;
        for(var i=0;i<libraryItems.length;i++) if(libraryItems[i][1]===kind) known=true;
        if(!known) throw new Error("Choose a library item.");
        if(kind==="Clock"){
            hour=motionFrames(hour,"Hour",1);
            if(hour>12) throw new Error("Hour must be 1 to 12.");
        }
        app.beginUndoGroup("Konten Kit: Insert "+kind);
        try {
            var root=span(bentukBaru(c,namaBaru(c,"KK UI / "+kind)),t,d);
            tf(root,"ADBE Position").setValue([x,y]);
            function rect(dx,dy,w,h,r,col,angle){
                var g=root.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
                var parts=g.property("ADBE Vectors Group");
                var shape=parts.addProperty("ADBE Vector Shape - Rect");
                shape.property("ADBE Vector Rect Size").setValue([w*u,h*u]);
                shape.property("ADBE Vector Rect Position").setValue([dx*u,dy*u]);
                shape.property("ADBE Vector Rect Roundness").setValue(r*u);
                isiWarna(parts,col,100);
                if(angle) g.property("ADBE Vector Transform Group").property("ADBE Vector Rotation").setValue(angle);
            }
            function labelAsset(value,dy,maxWidth,size,color){
                var l=span(teksBaru(c,root.name+" / Text",value,size*u,color,true),t,d);
                var p=l.property("ADBE Text Properties").property("ADBE Text Document"),doc=p.value;
                doc.font="SegoeUI-Semibold"; doc.tracking=-25; p.setValue(doc);
                var box=l.sourceRectAtTime(t,false);
                tf(l,"ADBE Anchor Point").setValue([box.left+box.width/2,box.top+box.height/2]);
                tf(l,"ADBE Position").setValue([x,y+dy*u]);
                var scale=Math.min(100,100*maxWidth*u/Math.max(1,box.width));
                tf(l,"ADBE Scale").setValue([scale,scale]);
                l.parent=root;
            }
            // EC draws the first vector group on top. Add the detail before its backing.
            if(kind==="Clock"){
                rect(0,0,33,33,17,blue);
                rect(0,-76,28,168,14,blue,hour*30);
                rect(0,-105,15,215,8,ink);
                for(var tick=0;tick<12;tick++) rect(0,-236,11,tick%3?22:37,5,ink,tick*30);
                rect(0,0,548,548,274,white);
                rect(0,0,576,576,288,ink);
            } else if(kind==="Moon"){
                rect(55,-51,198,198,99,ink);
                rect(0,0,218,218,109,white);
                rect(0,0,360,360,104,ink);
            } else if(kind==="Stats"){
                var heights=[60,102,74,126,93,158,118];
                for(var b=0;b<heights.length;b++)
                    rect((b-3)*95,174-heights[b]/2,48,heights[b],21,b===5?blue:[.69,.81,.98]);
                rect(0,0,816,456,72,white);
                labelAsset(caption||"7 days",-120,680,70,ink);
            } else {
                var bg=kind==="Button"?blue:kind==="Answer"?mint:white;
                rect(0,0,804,166,83,bg);
                if(kind==="Chat") rect(-337,58,60,97,17,bg);
                labelAsset(caption||kind,0,700,64,kind==="Button"?white:ink);
            }
            var fx=root.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
            fx.property(2).setValue(14); fx.property(3).setValue(180);
            fx.property(4).setValue(10*u); fx.property(5).setValue(35*u);
            var rise=Math.min(.35,d*.5);
            motionKeys(tf(root,"ADBE Scale"),[[t,[0,0]],[t+rise*.75,[104,104]],[t+rise,[100,100]]]);
            var old=c.selectedLayers;
            for(var n=0;n<old.length;n++) old[n].selected=false;
            root.selected=true;
            return root;
        } finally { app.endUndoGroup(); }
    }
    // Embedded SVG lets installed panels work without filesystem permissions.
    // BEGIN VECTOR CATALOG
    var vectorCatalog = [
        {"name": "Switch", "tags": "toggle sakelar", "collection": 1, "width": 240, "height": 144, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"240\" height=\"144\" viewBox=\"0 0 240 144\"><rect x=\"8\" y=\"16\" width=\"224\" height=\"112\" rx=\"56\" fill=\"#315EEE\"/><circle cx=\"176\" cy=\"76\" r=\"46\" fill=\"#1942BC\"/><circle cx=\"176\" cy=\"70\" r=\"46\" fill=\"#FFFFFF\"/></svg>"},
        {"name": "Pointer", "tags": "cursor kursor", "collection": 1, "width": 160, "height": 192, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"160\" height=\"192\" viewBox=\"0 0 160 192\"><path d=\"M18 13 L143 106 L94 110 L121 162 L89 178 L62 124 L25 155Z\" fill=\"#FFFFFF\"/><path d=\"M29 33 L119 99 L79 102 L108 158 L94 165 L65 108 L33 136Z\" fill=\"#172443\"/></svg>"},
        {"name": "Activity", "tags": "ring cincin", "collection": 1, "width": 240, "height": 240, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"240\" height=\"240\" viewBox=\"0 0 240 240\"><circle cx=\"120\" cy=\"120\" r=\"112\" fill=\"#483654\"/><circle cx=\"120\" cy=\"120\" r=\"92\" fill=\"#172443\"/><path d=\"M120 18 A102 102 0 1 1 18 120\" fill=\"none\" stroke=\"#FF6487\" stroke-width=\"18\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"120\" cy=\"120\" r=\"84\" fill=\"#23494D\"/><circle cx=\"120\" cy=\"120\" r=\"64\" fill=\"#172443\"/><path d=\"M120 46 A74 74 0 1 1 68 173\" fill=\"none\" stroke=\"#3CC9A9\" stroke-width=\"18\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"120\" cy=\"120\" r=\"56\" fill=\"#263D74\"/><circle cx=\"120\" cy=\"120\" r=\"36\" fill=\"#172443\"/><path d=\"M120 74 A46 46 0 0 1 163 136\" fill=\"none\" stroke=\"#739DFF\" stroke-width=\"18\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Equalizer", "tags": "wave grafik", "collection": 1, "width": 360, "height": 180, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"360\" height=\"180\" viewBox=\"0 0 360 180\"><rect x=\"5\" y=\"5\" width=\"350\" height=\"170\" rx=\"36\" fill=\"#172443\"/><rect x=\"34\" y=\"80.0\" width=\"10\" height=\"20\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"51\" y=\"67.0\" width=\"10\" height=\"46\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"68\" y=\"52.0\" width=\"10\" height=\"76\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"85\" y=\"66.0\" width=\"10\" height=\"48\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"102\" y=\"32.0\" width=\"10\" height=\"116\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"119\" y=\"50.0\" width=\"10\" height=\"80\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"136\" y=\"69.0\" width=\"10\" height=\"42\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"153\" y=\"59.0\" width=\"10\" height=\"62\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"170\" y=\"46.0\" width=\"10\" height=\"88\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"187\" y=\"41.0\" width=\"10\" height=\"98\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"204\" y=\"67.0\" width=\"10\" height=\"46\" rx=\"5\" fill=\"#3CC9A9\"/><rect x=\"221\" y=\"58.0\" width=\"10\" height=\"64\" rx=\"5\" fill=\"#597297\"/><rect x=\"238\" y=\"72.0\" width=\"10\" height=\"36\" rx=\"5\" fill=\"#597297\"/><rect x=\"255\" y=\"45.0\" width=\"10\" height=\"90\" rx=\"5\" fill=\"#597297\"/><rect x=\"272\" y=\"69.0\" width=\"10\" height=\"42\" rx=\"5\" fill=\"#597297\"/><rect x=\"289\" y=\"77.0\" width=\"10\" height=\"26\" rx=\"5\" fill=\"#597297\"/><rect x=\"306\" y=\"85.0\" width=\"10\" height=\"10\" rx=\"5\" fill=\"#597297\"/><rect x=\"323\" y=\"75.0\" width=\"10\" height=\"30\" rx=\"5\" fill=\"#597297\"/></svg>"},
        {"name": "Progress", "tags": "slider geser", "collection": 1, "width": 460, "height": 96, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"460\" height=\"96\" viewBox=\"0 0 460 96\"><rect x=\"10\" y=\"36\" width=\"440\" height=\"24\" rx=\"12\" fill=\"#D5E1F7\"/><rect x=\"10\" y=\"36\" width=\"284\" height=\"24\" rx=\"12\" fill=\"#315EEE\"/><circle cx=\"294\" cy=\"48\" r=\"34\" fill=\"#ADBEEC\"/><circle cx=\"294\" cy=\"45\" r=\"31\" fill=\"#FFFFFF\"/><circle cx=\"294\" cy=\"45\" r=\"13\" fill=\"#315EEE\"/></svg>"},
        {"name": "Checklist", "tags": "list tugas", "collection": 1, "width": 400, "height": 320, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"320\" viewBox=\"0 0 400 320\"><rect x=\"10\" y=\"12\" width=\"380\" height=\"300\" rx=\"45\" fill=\"#DBE6FB\"/><rect x=\"10\" y=\"6\" width=\"380\" height=\"300\" rx=\"45\" fill=\"#FFFFFF\"/><circle cx=\"67\" cy=\"70\" r=\"25\" fill=\"#3CC9A9\"/><path d=\"M55 70 l9 9 15 -18\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"112\" y=\"58\" width=\"206\" height=\"13\" rx=\"6\" fill=\"#172443\"/><rect x=\"112\" y=\"80\" width=\"132\" height=\"9\" rx=\"4\" fill=\"#ACBBD3\"/><circle cx=\"67\" cy=\"155\" r=\"25\" fill=\"#3CC9A9\"/><path d=\"M55 155 l9 9 15 -18\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"112\" y=\"143\" width=\"176\" height=\"13\" rx=\"6\" fill=\"#172443\"/><rect x=\"112\" y=\"165\" width=\"115\" height=\"9\" rx=\"4\" fill=\"#ACBBD3\"/><circle cx=\"67\" cy=\"240\" r=\"25\" fill=\"#D4DEEF\"/><rect x=\"112\" y=\"228\" width=\"146\" height=\"13\" rx=\"6\" fill=\"#172443\"/><rect x=\"112\" y=\"250\" width=\"98\" height=\"9\" rx=\"4\" fill=\"#ACBBD3\"/></svg>"},
        {"name": "Night", "tags": "malam tidur", "collection": 1, "width": 400, "height": 248, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"248\" viewBox=\"0 0 400 248\"><rect x=\"6\" y=\"6\" width=\"388\" height=\"236\" rx=\"44\" fill=\"#1B285F\"/><path d=\"M314 36 A43 43 0 1 0 354 93 A49 49 0 0 1 314 36\" fill=\"#FFE09A\"/><circle cx=\"52\" cy=\"54\" r=\"3\" fill=\"#FFFFFF\"/><circle cx=\"207\" cy=\"29\" r=\"2\" fill=\"#FFFFFF\"/><circle cx=\"180\" cy=\"121\" r=\"2\" fill=\"#FFFFFF\"/><circle cx=\"229\" cy=\"84\" r=\"3\" fill=\"#FFFFFF\"/><circle cx=\"83\" cy=\"118\" r=\"2\" fill=\"#FFFFFF\"/><circle cx=\"359\" cy=\"123\" r=\"2\" fill=\"#FFFFFF\"/><path d=\"M6 169 Q91 117 190 167 T394 148 V198 Q394 242 350 242 H50 Q6 242 6 198Z\" fill=\"#536ACE\"/><path d=\"M6 196 Q123 143 215 202 Q322 225 394 178 V198 Q394 242 350 242 H50 Q6 242 6 198Z\" fill=\"#364999\"/></svg>"},
        {"name": "Calendar", "tags": "kalender tanggal", "collection": 1, "width": 400, "height": 320, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"320\" viewBox=\"0 0 400 320\"><rect x=\"8\" y=\"5\" width=\"384\" height=\"310\" rx=\"48\" fill=\"#FFFFFF\"/><rect x=\"43\" y=\"37\" width=\"130\" height=\"17\" rx=\"8\" fill=\"#172443\"/><circle cx=\"337\" cy=\"46\" r=\"10\" fill=\"#315EEE\"/><circle cx=\"56\" cy=\"100\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"104\" cy=\"100\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"152\" cy=\"100\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"200\" cy=\"100\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"248\" cy=\"100\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"296\" cy=\"100\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"344\" cy=\"100\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"56\" cy=\"153\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"104\" cy=\"153\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"152\" cy=\"153\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"200\" cy=\"153\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"248\" cy=\"153\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"296\" cy=\"153\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"344\" cy=\"153\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"56\" cy=\"206\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"104\" cy=\"206\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"152\" cy=\"206\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"200\" cy=\"206\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"248\" cy=\"206\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"296\" cy=\"206\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"344\" cy=\"206\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"56\" cy=\"259\" r=\"17\" fill=\"#3CC9A9\"/><circle cx=\"104\" cy=\"259\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"152\" cy=\"259\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"200\" cy=\"259\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"248\" cy=\"259\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"296\" cy=\"259\" r=\"17\" fill=\"#DFE9F8\"/><circle cx=\"344\" cy=\"259\" r=\"17\" fill=\"#DFE9F8\"/></svg>"},
        {"name": "Cloud", "tags": "awan cuaca", "collection": 2, "width": 420, "height": 232, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"420\" height=\"232\" viewBox=\"0 0 420 232\"><path d=\"M83 213 C-9 213 -8 93 78 86 C104 21 157 34 177 48 C239 -23 343 22 340 105 C425 90 439 211 349 213Z\" fill=\"#DEF1FA\"/><path d=\"M22 171 Q57 193 111 177 Q179 205 267 170 Q339 195 401 163 Q398 212 345 213 H83 Q40 213 22 171Z\" fill=\"#98C9DF\"/><path d=\"M106 85 Q134 45 177 70 Q211 18 260 36\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Rain", "tags": "hujan cuaca", "collection": 2, "width": 320, "height": 240, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"320\" height=\"240\" viewBox=\"0 0 320 240\"><path d=\"M52 24 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M102 37 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M152 24 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M202 37 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M252 24 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M302 37 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M52 104 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M102 117 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M152 104 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M202 117 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M252 104 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M302 117 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M52 184 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M102 197 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M152 184 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M202 197 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M252 184 l-22 41\" fill=\"none\" stroke=\"#67B8DC\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M302 197 l-22 41\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Drop", "tags": "tetes air", "collection": 2, "width": 200, "height": 256, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"200\" height=\"256\" viewBox=\"0 0 200 256\"><path d=\"M100 12 C86 59 18 113 18 160 A82 82 0 0 0 182 160 C182 110 116 64 100 12Z\" fill=\"#45ABDA\"/><path d=\"M27 194 Q112 231 180 143 Q196 227 107 242 Q49 245 27 194\" fill=\"#197BAB\"/><path d=\"M54 167 Q54 141 76 115\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Sprout", "tags": "tanaman daun", "collection": 2, "width": 320, "height": 320, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"320\" height=\"320\" viewBox=\"0 0 320 320\"><path d=\"M156 188 Q137 61 304 23 Q286 165 156 188\" fill=\"#66A64D\"/><path d=\"M163 218 Q32 223 15 94 Q153 95 163 218\" fill=\"#236354\"/><path d=\"M161 290 Q133 157 261 67 M159 239 Q134 186 63 135\" fill=\"none\" stroke=\"#173F37\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 295 Q137 245 299 295Z\" fill=\"#A16B42\"/><path d=\"M190 140 L200 96 M217 111 L256 110 M111 174 L73 176\" fill=\"none\" stroke=\"#D6E695\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Open book", "tags": "buku kitab", "collection": 2, "width": 400, "height": 280, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"280\" viewBox=\"0 0 400 280\"><path d=\"M14 63 Q104 44 200 90 Q295 44 386 63 V257 Q301 227 200 265 Q99 227 14 257Z\" fill=\"#236354\"/><path d=\"M32 29 Q121 17 200 73 Q276 17 368 29 V225 Q279 210 200 248 Q118 210 32 225Z\" fill=\"#FFF1CB\"/><path d=\"M200 75 V241\" fill=\"none\" stroke=\"#B0864F\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M60 79 Q105 70 170 98 M230 98 Q295 70 340 79\" fill=\"none\" stroke=\"#B0864F\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M60 111 Q105 102 170 130 M230 130 Q295 102 340 111\" fill=\"none\" stroke=\"#B0864F\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M60 143 Q105 134 170 162 M230 162 Q295 134 340 143\" fill=\"none\" stroke=\"#B0864F\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M60 175 Q105 166 170 194 M230 194 Q295 166 340 175\" fill=\"none\" stroke=\"#B0864F\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Sailboat", "tags": "kapal perahu", "collection": 2, "width": 400, "height": 320, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"320\" viewBox=\"0 0 400 320\"><path d=\"M52 230 H353 L309 277 H91Z\" fill=\"#A65E32\"/><path d=\"M195 219 V30\" fill=\"none\" stroke=\"#172443\" stroke-width=\"8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M209 39 Q348 109 336 206 H209Z\" fill=\"#F4B54B\"/><path d=\"M180 71 L56 205 H180Z\" fill=\"#FFDE9D\"/><path d=\"M22 289 Q62 267 101 289 T180 289 T259 289 T338 289 L377 285\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Route", "tags": "jalur rute panah", "collection": 2, "width": 420, "height": 220, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"420\" height=\"220\" viewBox=\"0 0 420 220\"><circle cx=\"32\" cy=\"111.0\" r=\"4\" fill=\"#267999\"/><circle cx=\"49\" cy=\"128.73121239968037\" r=\"4\" fill=\"#267999\"/><circle cx=\"66\" cy=\"144.87854840370213\" r=\"4\" fill=\"#267999\"/><circle cx=\"83\" cy=\"157.999614577649\" r=\"4\" fill=\"#267999\"/><circle cx=\"100\" cy=\"166.92234515803358\" r=\"4\" fill=\"#267999\"/><circle cx=\"117\" cy=\"170.84969919624325\" r=\"4\" fill=\"#267999\"/><circle cx=\"134\" cy=\"169.4308578526917\" r=\"4\" fill=\"#267999\"/><circle cx=\"151\" cy=\"162.79256199893243\" r=\"4\" fill=\"#267999\"/><circle cx=\"168\" cy=\"151.52779083306905\" r=\"4\" fill=\"#267999\"/><circle cx=\"185\" cy=\"136.6427928140298\" r=\"4\" fill=\"#267999\"/><circle cx=\"202\" cy=\"119.46720048359204\" r=\"4\" fill=\"#267999\"/><circle cx=\"219\" cy=\"101.5352583514051\" r=\"4\" fill=\"#267999\"/><circle cx=\"236\" cy=\"84.44877340230887\" r=\"4\" fill=\"#267999\"/><circle cx=\"253\" cy=\"69.73403044896158\" r=\"4\" fill=\"#267999\"/><circle cx=\"270\" cy=\"58.70545365518471\" r=\"4\" fill=\"#267999\"/><circle cx=\"287\" cy=\"52.34819294009418\" r=\"4\" fill=\"#267999\"/><circle cx=\"304\" cy=\"51.23012346984956\" r=\"4\" fill=\"#267999\"/><circle cx=\"321\" cy=\"55.451119060336055\" r=\"4\" fill=\"#267999\"/><circle cx=\"338\" cy=\"64.63413074664074\" r=\"4\" fill=\"#267999\"/><circle cx=\"355\" cy=\"77.95886744414175\" r=\"4\" fill=\"#267999\"/><circle cx=\"32\" cy=\"111\" r=\"15\" fill=\"#F4B54B\"/><path d=\"M359 84 L400 84 L387 48 M400 84 L362 123\" fill=\"none\" stroke=\"#267999\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"},
        {"name": "Sun", "tags": "matahari cuaca", "collection": 2, "width": 240, "height": 240, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"240\" height=\"240\" viewBox=\"0 0 240 240\"><circle cx=\"120\" cy=\"120\" r=\"65\" fill=\"#F4B54B\"/><path d=\"M205.0 120.0 l21.0 0.0\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M193.61214978460313 162.50001651869272 l18.18653112325489 10.500004081088786\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M162.49996696260817 193.61217839581445 l10.49999183782084 18.186538191907104\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M119.99994277756619 204.99999999998073 l-1.4137307175633242e-05 20.999999999995243\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M77.499933925242 193.61212117335845 l-10.500016324351973 18.186524054594436\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M46.38779299300755 162.49991740650438 l-18.186545260551075 10.499979594548138\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M35.00000000007704 119.9998855551324 l-20.999999999980965 -2.8274614351260078e-05\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M46.38790743791964 77.49988436919597 l-18.18651698592574 -10.500028567610405\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M77.50013214961871 46.38776438186294 l-10.499967351270673 -18.186552329186803\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M120.00017166730139 35.000000000173344 l4.241192151754822e-05 -20.999999999957172\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M162.50016518683077 46.387936049231044 l10.500040810864068 -18.186509917248802\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M193.6122642292483 77.50018170576101 l18.186559397814285 -10.499955107988455\" fill=\"none\" stroke=\"#F4B54B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"}
    ];
    // END VECTOR CATALOG

    function insertVector(name, caption, frames, widthPercent) {
        var item, i;
        for (i=0; i<vectorCatalog.length; i++)
            if (vectorCatalog[i].name===name) item=vectorCatalog[i];
        if (!item) throw new Error("Choose a vector asset.");
        return pasteArtwork(item,caption,frames,widthPercent);
    }
    function insertSvgFile(file,caption,frames,widthPercent) {
        if (!file || !/\.svg$/i.test(file.name)) throw new Error("Choose an SVG file.");
        file.encoding="UTF-8";
        if (!file.open("r")) throw new Error("Cannot read the selected SVG.");
        var svg;
        try { svg=file.read(); }
        finally { file.close(); }
        var header=svg.match(/<svg\b[^>]*>/i);
        if (!header || /<(?:text|image|script|foreignObject|use)\b/i.test(svg))
            throw new Error("Use plain SVG shapes. Add text via Caption.");
        var width=header[0].match(/\swidth\s*=\s*["']([\d.]+)(?:px)?["']/i);
        var height=header[0].match(/\sheight\s*=\s*["']([\d.]+)(?:px)?["']/i);
        var box=header[0].match(/\sviewBox\s*=\s*["']([^"']+)["']/i);
        var bounds=box ? box[1].replace(/^\s+|\s+$/g,"").split(/[\s,]+/) : [];
        var w=Number(width ? width[1] : bounds[2]);
        var h=Number(height ? height[1] : bounds[3]);
        if (!(w>0 && h>0 && isFinite(w) && isFinite(h))) throw new Error("SVG needs a valid size or viewBox.");
        return pasteArtwork({name:file.name.slice(0,-4),width:w,height:h,svg:svg},caption,frames,widthPercent);
    }
    function pasteArtwork(item,caption,frames,widthPercent) {
        var c=compAktif(), t=c.time, duration=studioDuration(c,frames);
        var percent=Number(widthPercent);
        if (!(percent>=5 && percent<=100)) throw new Error("Size must be 5 to 100 percent.");
        var side=Math.min(c.width,c.height)*percent/100;
        var scale=side/Math.max(item.width,item.height);
        var root, labelLayer, old=c.selectedLayers;
        var unique=namaBaru(c,"KK Vector / "+item.name);
        app.beginUndoGroup("Konten Kit: "+item.name);
        try {
            var result=app.run("edit.pasteSvg",{comp:c.id,name:unique,svg:item.svg});
            for (i=1; i<=c.numLayers; i++)
                if (c.layer(i).id===result.layer) { root=c.layer(i); break; }
            if (!root || !(root instanceof ShapeLayer) || result.skipped.length ||
                !root.property("ADBE Root Vectors Group").numProperties)
                throw new Error("SVG import incomplete. Check EffectCraft compatibility.");
            span(root,t,duration);
            tf(root,"ADBE Scale").setValue([100*scale,100*scale]);
            var x=c.width/2, y=c.height/2;
            if (caption) {
                var size=Math.min(c.width,c.height)*.047;
                if (item.height*scale+size*2>c.height) throw new Error("Reduce Size to fit the caption.");
                y-=size;
                labelLayer=span(teksBaru(c,unique+" / Caption",caption,size,[.25,.48,.95],true),t,duration);
                var box=labelLayer.sourceRectAtTime(t,false);
                tf(labelLayer,"ADBE Anchor Point").setValue([box.left+box.width/2,box.top+box.height/2]);
                var fit=Math.min(100,85*c.width/Math.max(1,box.width));
                tf(labelLayer,"ADBE Scale").setValue([fit,fit]);
                tf(labelLayer,"ADBE Position").setValue([x,y+item.height*scale/2+size]);
            }
            tf(root,"ADBE Position").setValue([x,y]);
            if (labelLayer) labelLayer.parent=root;
            var selection=c.selectedLayers;
            for (i=0; i<selection.length; i++) selection[i].selected=false;
            root.selected=true;
            return root;
        } catch (err) {
            if (labelLayer) labelLayer.remove();
            if (root) root.remove();
            for (i=0; i<old.length; i++) old[i].selected=true;
            throw err;
        } finally { app.endUndoGroup(); }
    }
    function quizDemo(withSound) {
        app.beginUndoGroup("Konten Kit: Clock quiz");
        try {
            if(withSound) soundSource("Tap");
            var c=app.project.items.addComp("KK / Tebak Jam",1080,1920,1,10,30);
            c.openInViewer();
            studioBackground("pearl",300);
            insertAsset("Chat","Sekarang jam berapa?",7,300,.19);
            c.time=.7; insertAsset("Clock","",7,279,.45);
            c.time=1.5; insertAsset("Button","A. 07.00       B. 12.00",7,135,.71);
            c.time=6; insertAsset("Answer","A. Pukul 07.00",7,120,.69);
            c.time=6.8; insertAsset("Chat","Jarum pendek di angka 7.",7,96,.81);
            if(withSound) autoSound(-6,false);
            c.time=0;
            return c;
        } finally { app.endUndoGroup(); }
    }
    $.global.KontenKit = { bubbleSlider:bubbleSlider, buatTitik: buatTitik, zoom: zoom, normal: normal, hapus: hapusSemua,
        insertRipples:insertRipples,zaidIntro:zaidIntro,insertAsset:insertAsset,insertVector:insertVector,insertSvgFile:insertSvgFile,
        autoSound:autoSound,quizDemo:quizDemo,
        judul: judul, tandaiArea: tandaiArea, sorot: sorot,
        studioBackground:studioBackground, glassCard:glassCard, orbit:orbit, portal:portal,
        addSound:addSound, water:water, typeCue:typeCue, waterDemo:waterDemo, interfaceDemo:interfaceDemo,
        motionReveal: motionReveal, motionFocus: motionFocus, productMove: productMove };

    // ===== TAMPILAN PANEL =====
    var win = thisObj instanceof Panel ? thisObj : new Window("palette", "KontenKit 1.7", undefined, { resizeable: true });
    win.orientation = "column";
    win.alignChildren = ["fill", "top"];
    win.spacing = 8;

    var status;
    function pesan(teks) { status.text = teks; }
    var tabs = win.add("tabbedpanel");
    function tab(nama) {
        var t = tabs.add("tab", undefined, nama);
        t.orientation = "column";
        t.alignChildren = ["fill", "top"];
        t.margins = [10, 32, 10, 10];
        t.spacing = 8;
        return t;
    }
    function label(induk, teks) { return induk.add("statictext", undefined, teks); }
    function baris(induk, nama) {
        var g = induk.add("group");
        g.add("statictext", undefined, nama).preferredSize = [100, 20];
        return g;
    }
    function pilihan(induk, nama, daftar, awal) {
        var nm = [];
        for (var i = 0; i < daftar.length; i++) nm.push(daftar[i][0]);
        var d = baris(induk, nama).add("dropdownlist", undefined, nm);
        d.preferredSize = [150, 22];
        d.selection = awal;
        function value(){ return daftar[d.selection.index][1]; }
        value.select=function(index){ d.selection=index; };
        return value;
    }
    function isian(induk, nama, awal) {
        var e = baris(induk, nama).add("edittext", undefined, awal);
        e.preferredSize = [150, 22];
        return e;
    }
    function tombol(induk, teks, nama, aksi, sukses) {
        var b = induk.add("button", undefined, teks, { name: nama });
        b.preferredSize = [250, 30];
        b.onClick = function () {
            try { var hasil = aksi(); pesan(hasil === false ? "No zooms in this composition." : sukses); }
            catch (err) { pesan(err.message); }
        };
    }

    var library=tab("Library");
    var sliderPanel=tab("Slider");
    label(sliderPanel,"Gelembung air / R3");
    var colorList=[["Biru","1952F2"],["Toska","00A69B"],["Ungu","8054EE"],["Merah","E74055"],["Jingga","FF8426"],["HEX sendiri",""]];
    var colorChoice=pilihan(sliderPanel,"Warna",colorList,0);
    var customColor=isian(sliderPanel,"HEX sendiri","#1952F2");
    var sliderTime=isian(sliderPanel,"Detik","2,5");
    var directions=[["Bolak-balik","both"],["Ke kanan","right"],["Ke kiri","left"]];
    var travel=pilihan(sliderPanel,"Arah",directions,0);
    function applySlider(edit){
        bubbleSlider(colorChoice()||customColor.text,sliderTime.text,travel(),edit);
    }
    tombol(sliderPanel,"Tambah Slider","newSlider",function(){applySlider(false);},"Slider ditambahkan di playhead.");
    label(sliderPanel,"Untuk edit, pilih layer Slider Air.");
    tombol(sliderPanel,"Baca Pengaturan","readSlider",function(){
        var cfg=sliderSettings(selectedSlider()),ix=colorList.length-1;
        for(var i=0;i<colorList.length;i++) if(colorList[i][1]===cfg[1]) ix=i;
        colorChoice.select(ix);
        customColor.text="#"+cfg[1];
        sliderTime.text=String(Math.round(Number(cfg[2])*100000)/100000);
        for(var j=0;j<directions.length;j++) if(directions[j][1]===cfg[3]) travel.select(j);
    },"Ubah pilihan lalu klik Perbarui Slider.");
    tombol(sliderPanel,"Perbarui Slider","editSlider",function(){applySlider(true);},"Slider diperbarui.");
    label(sliderPanel,"Perbarui membangun ulang isi slider.");
    var vectors=tab("Vectors");
    var category=baris(vectors,"Collection").add("dropdownlist",undefined,["All","ZAID PRD","Education"]);
    category.selection=0;
    var search=isian(vectors,"Search","");
    var vectorText=isian(vectors,"Caption","");
    var vectorSize=isian(vectors,"Size (%)","55");
    var vectorLength=isian(vectors,"Length (frames)","90");
    var catalogPage=0, slots=[], pageSize=4;
    var previewPath=new File($.fileName).parent.fsName+"/KontenKit-Vectors";
    function vectorSlot(parent,index) {
        var col=parent.add("group");
        col.orientation="column";
        var preview=col.add("image");
        preview.preferredSize=[92,62];
        var button=col.add("button",undefined,"Insert",{name:"vector"+index});
        button.preferredSize=[118,26];
        var slot={preview:preview,button:button,item:null};
        button.onClick=function(){
            if (!slot.item) return;
            try {
                insertVector(slot.item.name,vectorText.text,vectorLength.text,vectorSize.text);
                pesan(slot.item.name+" added. Edit paths under Contents.");
            } catch (err) { pesan(err.message); }
        };
        slots.push(slot);
    }
    for (var rowIndex=0; rowIndex<2; rowIndex++) {
        var vectorRow=vectors.add("group");
        vectorSlot(vectorRow,rowIndex*2);
        vectorSlot(vectorRow,rowIndex*2+1);
    }
    var nav=vectors.add("group");
    var previousPage=nav.add("button",undefined,"Back",{name:"vectorsBack"});
    var pageInfo=label(nav,"1 / 4");
    var nextPage=nav.add("button",undefined,"Next",{name:"vectorsNext"});
    function updateGallery() {
        var matches=[], filter=category.selection.index;
        var query=search.text.toLowerCase().replace(/^\s+|\s+$/g,"");
        for (var i=0; i<vectorCatalog.length; i++) {
            var entry=vectorCatalog[i];
            if ((!filter || filter===entry.collection) &&
                (entry.name+" "+entry.tags).toLowerCase().indexOf(query)>=0) matches.push(entry);
        }
        var count=Math.ceil(matches.length/pageSize);
        catalogPage=Math.max(0,Math.min(catalogPage,count-1));
        previousPage.enabled=catalogPage>0;
        nextPage.enabled=catalogPage+1<count;
        pageInfo.text=count ? (catalogPage+1)+" / "+count : "No results";
        for (var j=0; j<slots.length; j++) {
            var slot=slots[j], item=matches[catalogPage*pageSize+j];
            slot.item=item;
            slot.button.text=item ? item.name : "-";
            slot.button.enabled=!!item;
            slot.preview.visible=false;
            if (item) {
                try {
                    var file=new File(previewPath+"/"+item.name+".png");
                    if (file.exists) {
                        slot.preview.image=ScriptUI.newImage(file.fsName);
                        slot.preview.visible=true;
                    }
                } catch (ignored) { slot.preview.visible=false; }
            }
        }
    }
    function resetGallery(){ catalogPage=0; updateGallery(); }
    search.onChanging=search.onChange=category.onChange=resetGallery;
    previousPage.onClick=function(){ catalogPage--; updateGallery(); };
    nextPage.onClick=function(){ catalogPage++; updateGallery(); };
    tombol(vectors,"Choose Thumbnail Folder...","vectorFolder",function(){
        var picked=Folder.selectDialog("Choose KontenKit-Vectors");
        if (!picked) throw new Error("Selection cancelled.");
        previewPath=picked.fsName;
        resetGallery();
    },"Thumbnail folder selected.");
    updateGallery();
    tombol(vectors,"Insert SVG File...","insertSvgFile",function(){
        var file=File.openDialog("Choose a plain SVG from VectorCraft","SVG:*.svg");
        if (!file) throw new Error("Selection cancelled.");
        insertSvgFile(file,vectorText.text,vectorLength.text,vectorSize.text);
    },"SVG added as an editable shape.");
    var libraryKind=pilihan(library,"Component",libraryItems,0);
    var libraryText=isian(library,"Caption","Hello!");
    var libraryHour=isian(library,"Clock hour","7");
    var libraryLength=isian(library,"Length (frames)","90");
    tombol(library,"Insert at Playhead","libraryInsert",function(){
        insertAsset(libraryKind(),libraryText.text,libraryHour.text,libraryLength.text);
    },"Move the selected shape. Edit its child text separately.");
    var quizAudio=pilihan(library,"Quiz audio",[["With SFX",true],["Silent",false]],0);
    tombol(library,"Build Clock Quiz / 9:16","buildQuiz",function(){
        quizDemo(quizAudio());
    },"Clock quiz created in a new composition.");

    var typePanel=tab("Type");
    label(typePanel,"Select editable text. Set the playhead.");
    var typeStyle=pilihan(typePanel,"Preset",typeStyles,0);
    var typeFrames=isian(typePanel,"Length (frames)","24");
    var typeGap=isian(typePanel,"Layer gap","0");
    tombol(typePanel,"Animate In","typeIn",function(){
        typeCue(typeStyle(),typeFrames.text,false,typeGap.text);
    },"Added an editable text animator.");
    tombol(typePanel,"Animate Out","typeOut",function(){
        typeCue(typeStyle(),typeFrames.text,true,typeGap.text);
    },"Exit added at the playhead.");
    label(typePanel,"Adjust timing in Range Selector > Offset.");
    var endBrand=isian(typePanel,"End title","KontenKit");
    var demoAudio=pilihan(typePanel,"Demo audio",[["With SFX",true],["Silent",false]],0);
    var introPanel=tab("Intro");
    label(introPanel,"ZAID PRD R3 / 9:16 / 30 seconds");
    var introName=isian(introPanel,"First name","Zaid");
    var introTagline=isian(introPanel,"Tagline","Motion with Purpose");
    var introAudio=pilihan(introPanel,"Sound",[["Ambience + SFX",true],["Silent",false]],0);
    tombol(introPanel,"Build ZAID Intro","buildZaid",function(){
        zaidIntro(introAudio(),introName.text,introTagline.text);
    },"ZAID PRD intro ready. Press Space.");
    label(introPanel,"Edit TEKS, GESER or KACA in the timeline.");
    tombol(typePanel,"ZAID Intro / 9:16","quickZaid",function(){ zaidIntro(demoAudio()); },
        "ZAID PRD intro ready. Press Space.");
    tombol(typePanel,"Build Sleep UI / 1:1","buildSleep",function(){
        interfaceDemo(endBrand.text,demoAudio());
    },"Sleep UI created. Press Space to preview.");
    tombol(typePanel,"Build Water Demo","buildWater",function(){
        waterDemo(demoAudio());
    },"Demo created. Use Space to preview.");

    var studio=tab("Studio");
    var lengthFrames=isian(studio,"Length (frames)","90");
    var theme=pilihan(studio,"Palette",[["Ocean","ocean"],["Sunset","sunset"],["Pearl","pearl"]],0);
    tombol(studio,"Add Aurora Background","aurora",function(){
        studioBackground(theme(),lengthFrames.text);
    },"Aurora added behind all layers.");
    var glassKind=pilihan(studio,"Glass shape",[["Card","card"],["Pill","pill"]],0);
    var frost=isian(studio,"Frost (0-80)","14");
    tombol(studio,"Add Liquid Glass","glass",function(){
        glassCard(glassKind(),lengthFrames.text,frost.text);
    },"Move Glass Frame. Place text above it.");
    tombol(studio,"Orbit Selected Layers","orbit",function(){
        orbit(lengthFrames.text);
    },"One revolution added around the center.");
    tombol(studio,"Iris Wipe","portal",function(){
        portal(lengthFrames.text);
    },"Place the cut halfway through the wipe.");
    var waterStyle=pilihan(studio,"Water",[["Ripples","ripples"],["Bubbles","bubbles"],["Splash","splash"]],0);
    var intensity=isian(studio,"Intensity (%)","100");
    tombol(studio,"Add Animated Water","water",function(){
        water(waterStyle(),lengthFrames.text,intensity.text);
    },"Edit the water in Effect Controls.");

    var waterPanel=tab("Water");
    label(waterPanel,"Drop and Ripples / 5.8 seconds");
    var waterSize=isian(waterPanel,"Size (%)","80");
    var ringCount=pilihan(waterPanel,"Rings",[["1",1],["2",2],["3",3],["4",4]],3);
    var rippleAudio=pilihan(waterPanel,"Audio",[["Silent",false],["With water SFX",true]],0);
    var rippleEnd=pilihan(waterPanel,"Finish",[["Fade out",false],["Circle transition",true]],0);
    tombol(waterPanel,"Insert at Playhead","insertRipples",function(){
        insertRipples(waterSize.text,ringCount(),rippleAudio(),rippleEnd());
    },"Move or scale the selected layer.");
    label(waterPanel,"Open the layer to edit shapes.");
    label(waterPanel,"01 Drop / 02 Splash / 03 Ripple / 04 Water");

    var sound=tab("SFX");
    var soundChoices=[];
    for(var si=0;si<sounds.length;si++) soundChoices.push([sounds[si],sounds[si]]);
    var effectName=pilihan(sound,"Sound",soundChoices,0);
    var gain=pilihan(sound,"Level",[["Soft (-12 dB)",-12],["Normal (-6 dB)",-6],["Full (0 dB)",0]],1);
    var scope=pilihan(sound,"Auto scope",[["Composition",false],["Selected layers",true]],0);
    var autoButton=sound.add("button",undefined,"Auto SFX",{name:"autoSfx"});
    autoButton.onClick=function(){
        try { pesan("Auto SFX: "+autoSound(gain(),scope())+" new cues."); }
        catch(err){pesan(err.message);}
    };
    tombol(sound,"Add at Playhead","sfxPlayhead",function(){
        addSound(effectName(),gain(),false);
    },"Sound added at the playhead.");
    tombol(sound,"Sync to Selected Layer Starts","sfxSync",function(){
        addSound(effectName(),gain(),true);
    },"One sound added per distinct start.");
    label(sound,"First run: locate your sound pack.");
    tombol(sound,"Choose SFX Folder...","sfxFolder",choosePack,"Sound pack ready.");

    var ad = tab("Product");
    label(ad, "Select one unparented 2D product.");
    var shotFrames = isian(ad, "Move (frames)", "24");
    label(ad, "Land at the current pose with a rebound.");
    tombol(ad, "Toss + Land", "productToss", function () {
        productMove("toss", shotFrames.text);
    }, "Landing added. Edit Position, Scale and Rotation.");
    label(ad, "Pan across a close-up on a fresh layer.");
    tombol(ad, "Detail Sweep", "productSweep", function () {
        productMove("sweep", shotFrames.text);
    }, "Detail sweep added.");
    label(ad, "Dip, then exit toward the upper right.");
    tombol(ad, "Lift Off", "productLift", function () {
        productMove("lift", shotFrames.text);
    }, "Lift Off added.");

    var m = tab("Motion");
    label(m, "Select 2D layers and move the playhead.");
    var moveFrames = isian(m, "Move (frames)", "12");
    var gapFrames = isian(m, "Gap (frames)", "4");
    label(m, "Reveals run from top to bottom in the layer stack.");
    tombol(m, "Slide + Fade", "motionSlide", function () {
        motionReveal("slide", moveFrames.text, gapFrames.text);
    }, "Slide + Fade added.");
    tombol(m, "Pop In", "motionPop", function () {
        motionReveal("pop", moveFrames.text, gapFrames.text);
    }, "Pop In added.");
    var holdFrames = isian(m, "Hold (frames)", "18");
    var zoomPercent = isian(m, "Zoom (%)", "125");
    label(m, "Focus Zoom aims at the top selected layer.");
    tombol(m, "Focus Zoom", "motionFocus", function () {
        motionFocus(moveFrames.text, holdFrames.text, zoomPercent.text);
    }, "Focus Zoom added on a separate rig.");

    var z = tab("Zoom");
    label(z, "1. Mark and move the zoom target.");
    tombol(z, "Mark Zoom Target", "tandai", buatTitik, "Drag the target to the area you want to zoom in on.");
    var dekat = pilihan(z, "Zoom amount", [["Slight (130%)", 130], ["Medium (180%)", 180], ["Strong (250%)", 250]], 1);
    var cepat = pilihan(z, "Speed", [["Slow", 1.2], ["Normal", 0.6], ["Fast", 0.3]], 1);
    var tahan = pilihan(z, "Hold for", [["1 second", 1], ["2 seconds", 2], ["4 seconds", 4], ["Until manual reset", 0]], 1);
    label(z, "2. Move the playhead, then apply.");
    tombol(z, "Apply Zoom", "zoom", function () { zoom(dekat(), cepat(), tahan()); }, "Zoom added. Press Space to preview.");
    tombol(z, "Return to Normal Here", "normal", function () { return normal(cepat()); }, "Return to normal added.");
    tombol(z, "Clear All Zooms", "hapus", hapusSemua, "All zooms cleared.");

    var j = tab("Titles");
    var f1 = isian(j, "Title", "How to Get Started");
    var f2 = isian(j, "Subtitle", "A one-minute tutorial");
    var letak = pilihan(j, "Position", [["Center", false], ["Lower Left", true]], 0);
    var warna = pilihan(j, "Color", [
        ["Dark", [[0.07, 0.07, 0.09], [1, 1, 1]]], ["White", [[1, 1, 1], [0.08, 0.08, 0.1]]],
        ["Blue", [[0.1, 0.4, 0.95], [1, 1, 1]]], ["Yellow", [[1, 0.8, 0.05], [0.1, 0.08, 0]]]], 0);
    var lamaJ = pilihan(j, "Duration", [["3 seconds", 3], ["5 seconds", 5], ["8 seconds", 8]], 0);
    label(j, "Move the playhead, then create a title.");
    tombol(j, "Create Title", "judul", function () { judul(f1.text, f2.text, letak(), warna(), lamaJ()); }, "Title added.");

    var o = tab("Highlights");
    label(o, "1. Mark, move, and resize the area.");
    tombol(o, "Mark Highlight Area", "area", tandaiArea, "Move and resize the area in the composition.");
    var lamaS = pilihan(o, "Duration", [["2 seconds", 2], ["4 seconds", 4], ["6 seconds", 6]], 0);
    label(o, "2. Move the playhead, then choose a style.");
    function tombolSorot(teks, nama, jenis) {
        tombol(o, teks, nama, function () { sorot(jenis, lamaS()); }, "Highlight added.");
    }
    tombolSorot("Yellow Box", "kotak", "Kotak");
    tombolSorot("Arrow", "panah", "Panah");
    tombolSorot("Dim Outside", "gelap", "Gelap");

    tabs.selection = 0;
    status = win.add("statictext", undefined, "KontenKit 1.7  /  Library + Auto SFX", { multiline: true, name: "status" });
    status.preferredSize = [250, 40];

    if (win instanceof Window) { win.center(); win.show(); }
    else win.layout.layout(true);
})(this);
