// Append this to KontenKit.jsx in a temporary file and run effectcraft-cli script on it.
(function () {
    var kit = $.global.KontenKit;
    function assert(ok, message) { if (!ok) throw new Error(message); }
    function near(a, b) { return Math.abs(a - b) < 0.001; }
    function tf(layer, property) { return layer.property("ADBE Transform Group").property("ADBE " + property); }
    function select(comp, layers) {
        for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
        for (var j = 0; j < layers.length; j++) layers[j].selected = true;
    }
    function text(comp, name, x, y) {
        var l = comp.layers.addText(name);
        l.name = name;
        tf(l, "Position").setValue([x, y]);
        return l;
    }
    function rejects(action, message) {
        var error = null;
        try { action(); } catch (err) { error = err; }
        assert(error && error.message.indexOf(message) >= 0, "Expected rejection: " + message + " (got " + error + ")");
    }

    var c = app.project.items.addComp("Affiliate Motion Smoke", 1080, 1920, 1, 8, 30);
    c.openInViewer();
    var cta = text(c, "Shop now", 540, 1350);
    var price = text(c, "$29", 540, 1200);
    var product = text(c, "Product", 480, 1000);
    c.time = 0;
    select(c, [price, cta, product]);
    kit.motionReveal("slide", 12, 4);
    var order = [product, price, cta];
    for (var i = 0; i < order.length; i++) {
        var o = tf(order[i], "Opacity");
        var t = (i * 4 + 12) / 30;
        assert(near(o.keyTime(o.numKeys), t) && near(o.keyValue(o.numKeys), 100), "Staggered reveal order");
        assert(near(o.valueAtTime(i * 4 / 30, false), 0), "Reveal starts hidden");
    }
    assert(near(tf(product, "Position").valueAtTime(0, false)[1], 1096), "Slide offset");
    assert(near(tf(product, "Position").valueAtTime(0.4, false)[1], 1000), "Slide restores placement");
    assert(tf(product, "Opacity").keyOutTemporalEase(1)[0].influence > 50, "Scalar easing applied");

    var clean = text(c, "New overlay", 350, 520);
    select(c, [clean, cta]);
    rejects(function () { kit.motionReveal("slide", 12, 4); }, "Existing");
    assert(tf(clean, "Position").numKeys === 0 && tf(clean, "Opacity").numKeys === 0, "Preflight must not partially apply");
    select(c, [clean]);
    rejects(function () { kit.motionReveal("pop", 0, 0); }, "Duration");
    c.time = 7.9;
    rejects(function () { kit.motionReveal("pop", 12, 0); }, "Not enough layer time");
    c.time = 1;
    kit.motionReveal("pop", 12, 0);
    assert(near(tf(clean, "Scale").valueAtTime(1, false)[0], 75), "Pop starts at 75% of base scale");
    assert(near(tf(clean, "Scale").valueAtTime(1.4, false)[0], 100), "Pop restores scale");
    assert(near(tf(clean, "Opacity").valueAtTime(0.5, false), 100), "Earlier visibility stays unchanged");

    select(c, [product, price]);
    c.time = 2;
    kit.motionFocus(12, 18, 125);
    var rig = c.layer("Focus Zoom 1");
    assert(product.parent && product.parent.name === rig.name, "Product is on focus rig");
    assert(price.parent && price.parent.name === rig.name, "Price is on focus rig");
    assert(!cta.parent && !clean.parent, "Unselected overlays stay outside the focus rig");
    var scale = tf(rig, "Scale"), pos = tf(rig, "Position");
    assert(near(scale.valueAtTime(2, false)[0], 100), "Focus starts at identity");
    assert(near(scale.valueAtTime(2.7, false)[0], 125), "Focus holds zoom");
    assert(near(scale.valueAtTime(3.4, false)[0], 100), "Focus returns to identity");
    assert(near(pos.valueAtTime(2.4, false)[0] + 480 * 1.25, 540), "Focus centers product anchor");
    assert(near(tf(product, "Position").valueAtTime(0.4, false)[0], 480), "Focus preserves existing local keys");
    select(c, [product]);
    var count = c.numLayers;
    rejects(function () { kit.motionFocus(12, 18, 125); }, "unparented");
    assert(c.numLayers === count, "Rejected focus does not create a rig");

    var child = text(c, "Dependent", 100, 100);
    child.parent = clean;
    select(c, [clean]);
    rejects(function () { kit.motionFocus(12, 18, 125); }, "child layer");
    child.parent = null;
    kit.motionFocus(12, 0, 125);
    assert(tf(c.layer("Focus Zoom 2"), "Scale").numKeys === 3, "Zero hold uses one peak key");

    c.time = 4;
    kit.judul("Affiliate deal", "Today only", true, [[0.07, 0.07, 0.09], [1, 1, 1]], 3);
    assert(c.layer("Title 1 Text") !== null, "Existing Titles still works");
    $.writeln("PASS: stagger, pop, timing guards, focus hold and scope, existing title");
}());
