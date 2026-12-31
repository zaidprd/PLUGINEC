// Append to KontenKit.jsx in a disposable CLI session.
(function(){
    var c=app.project.items.addComp("Water smoke",1080,1920,1,15,30);
    c.openInViewer();
    function check(value,label){ if(!value) throw new Error(label); }
    function add(at,count,sound,circle){
        c.time=at;
        var layer=$.global.KontenKit.insertRipples(100,count,sound,circle);
        check(Math.abs(layer.inPoint-at)<.001,"Playhead");
        var scene=layer.source;
        check(scene.layers.byName("01 Drop / contact"),"Drop");
        check(scene.layers.byName("04 Water / surface"),"Water");
        check(scene.layers.byName("03 Ripple / "+count),"Rings");
        check(!scene.layers.byName("03 Ripple / "+(count+1)),"Excess rings");
        check(scene.numLayers===12+count+(sound?3:0),"Audio layers");
        return layer.name;
    }
    var first=add(1,4,true,true);
    check(add(7,1,false,false)!==first,"Unique name");
    c.time=14;
    var rejected=false;
    try { $.global.KontenKit.insertRipples(80,4,false); }
    catch(err){ rejected=String(err).indexOf("5.8")>=0; }
    check(rejected && c.numLayers===2,"Short timeline");
    writeLn("Water smoke passed");
})();
