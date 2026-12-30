// Konten Kit v1.4 - Studio, SFX and motion tools for EffectCraft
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
        var path=file.fsName.replace(/\\/g,"/");
        for(var n=1;n<=app.project.numItems;n++){
            var src=app.project.item(n);
            if(src instanceof FootageItem && src.file && !src.footageMissing &&
               src.file.fsName.replace(/\\/g,"/")===path) return src;
        }
        try { return app.project.importFile(new ImportOptions(file)); }
        catch(err){
            if(packPath!==bundledPack){
                packPath=bundledPack;
                return soundSource(name);
            }
            throw new Error("Cannot import "+name+".wav. Choose your KontenKit-SFX folder.");
        }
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
            for(var k=0;k<times.length;k++){
                var l=c.layers.add(item);
                l.name=namaBaru(c,"SFX "+name);
                l.startTime=times[k];
                span(l,times[k],Math.min(item.duration,c.duration-times[k]));
                l.property("ADBE Audio Group").property("ADBE Audio Levels").setValue([db,db]);
                l.moveToEnd();
            }
        } finally { app.endUndoGroup(); }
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
    $.global.KontenKit = { buatTitik: buatTitik, zoom: zoom, normal: normal, hapus: hapusSemua,
        judul: judul, tandaiArea: tandaiArea, sorot: sorot,
        studioBackground:studioBackground, glassCard:glassCard, orbit:orbit, portal:portal,
        addSound:addSound, water:water, typeCue:typeCue, waterDemo:waterDemo,
        motionReveal: motionReveal, motionFocus: motionFocus, productMove: productMove };

    // ===== TAMPILAN PANEL =====
    var win = thisObj instanceof Panel ? thisObj : new Window("palette", "Konten Kit 1.4", undefined, { resizeable: true });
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
        return function () { return daftar[d.selection.index][1]; };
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
    label(typePanel,"Try a new 12-second vertical composition.");
    var demoAudio=pilihan(typePanel,"Demo audio",[["With SFX",true],["Silent",false]],0);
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

    var sound=tab("SFX");
    var soundChoices=[];
    for(var si=0;si<sounds.length;si++) soundChoices.push([sounds[si],sounds[si]]);
    var effectName=pilihan(sound,"Sound",soundChoices,0);
    var gain=pilihan(sound,"Level",[["Soft (-12 dB)",-12],["Normal (-6 dB)",-6],["Full (0 dB)",0]],1);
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
    status = win.add("statictext", undefined, "Konten Kit 1.4  /  Studio + SFX", { multiline: true, name: "status" });
    status.preferredSize = [250, 40];

    if (win instanceof Window) { win.center(); win.show(); }
    else win.layout.layout(true);
})(this);
