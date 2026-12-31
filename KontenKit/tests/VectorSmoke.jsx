// Append to KontenKit.jsx in a disposable EffectCraft project.
(function () {
    function check(ok, message) { if (!ok) throw new Error(message); }
    var c=app.project.items.addComp("Vector gallery",1080,1920,1,10,30);
    c.openInViewer();
    c.time=1;
    var names=["Switch","Pointer","Activity","Equalizer","Progress","Checklist","Night","Calendar",
        "Cloud","Rain","Drop","Sprout","Open book","Sailboat","Route","Sun"];
    var k=$.global.KontenKit;
    for (var i=0; i<names.length; i++) {
        var layer=k.insertVector(names[i],i===0?"Test":"",90,55);
        check(layer instanceof ShapeLayer && layer.selected,names[i]);
        check(layer.inPoint===1 && Math.abs(layer.outPoint-4)<.001,"Playhead span");
        var contents=layer.property("ADBE Root Vectors Group");
        check(contents.numProperties>0,"Empty asset");
        if (i===0) {
            var text=c.layer(1);
            check(text instanceof TextLayer && text.parent.id===layer.id,"Editable caption");
            var fill=contents.property(1).property("ADBE Vectors Group").property("ADBE Vector Graphic - Fill");
            var color=fill.property("ADBE Vector Fill Color");
            color.setValue([1,0,0]);
            check(color.value[0]===1,"Fill change");
        }
        if (names[i]==="Sprout") {
            var shape=contents.property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Shape");
            var data=shape.value, points=data.vertices, original=points[0][0];
            points[0][0]+=12;
            data.vertices=points;
            shape.setValue(data);
            check(Math.abs(shape.value.vertices[0][0]-original-12)<.001,"Editable path");
        }
    }
    check(c.numLayers===17,"16 native assets plus one text layer");
    $.writeln("PASS: 16 vector assets, caption, timing, fill and path edits");
})();
