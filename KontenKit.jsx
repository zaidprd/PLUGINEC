// Konten Kit v1.6 - Interface motion, Library and SFX for EffectCraft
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
    // UI study: key times are frame numbers in the 30 fps reference, not seconds.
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
    $.global.KontenKit = { buatTitik: buatTitik, zoom: zoom, normal: normal, hapus: hapusSemua,
        insertAsset:insertAsset,autoSound:autoSound,quizDemo:quizDemo,
        judul: judul, tandaiArea: tandaiArea, sorot: sorot,
        studioBackground:studioBackground, glassCard:glassCard, orbit:orbit, portal:portal,
        addSound:addSound, water:water, typeCue:typeCue, waterDemo:waterDemo, interfaceDemo:interfaceDemo,
        motionReveal: motionReveal, motionFocus: motionFocus, productMove: productMove };

    // ===== TAMPILAN PANEL =====
    var win = thisObj instanceof Panel ? thisObj : new Window("palette", "Konten Kit 1.6", undefined, { resizeable: true });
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

    var library=tab("Library");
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
    status = win.add("statictext", undefined, "Konten Kit 1.6  /  Library + Auto SFX", { multiline: true, name: "status" });
    status.preferredSize = [250, 40];

    if (win instanceof Window) { win.center(); win.show(); }
    else win.layout.layout(true);
})(this);
