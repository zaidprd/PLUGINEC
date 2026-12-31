// Run in an empty EffectCraft CLI project after loading KontenKit.
(function(){
    function check(ok,msg){if(!ok) throw new Error(msg);}
    var c=$.global.KontenKit.zaidIntro(true);
    var geser=c.layers.byName("GESER").source;
    function pos(l){return l.property("ADBE Transform Group").property("ADBE Position");}
    function shapes(l){return l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");}
    var knob=geser.layer("Slider handle"), fill=geser.layer("Isi biru"), track=geser.layer("Switch to slider");
    var paint=shapes(track).property(2).property("ADBE Vector Fill Color");
    var width=shapes(fill).property(1).property("ADBE Vector Rect Size");
    var off=paint.valueAtTime(2.9,false),on=paint.valueAtTime(101/30,false);
    writeLn("Switch before "+off+" after "+on);
    check(off[2]<.4 && on[2]>.7,"Switch must change from smoke to indigo");
    check(pos(knob).valueAtTime(2.9,false)[0]<400 && pos(knob).valueAtTime(101/30,false)[0]>700,"Switch movement");
    check(geser.layer("Status / Diam").outPoint<geser.layer("Status / Gerak").inPoint,"Status overlap");
    var prev=0;
    for(var f=204;f<=279;f++){
        var t=f/30,x=pos(knob).valueAtTime(t,false)[0],w=width.valueAtTime(t,false)[0],mid=pos(fill).valueAtTime(t,false)[0];
        if(f%15===0 || f===204 || f===249 || f===279)writeLn([f,x,w,mid].join(" "));
        check(paint.valueAtTime(t,false)[0]>.99,"White rail "+f);
        check(Math.abs(mid+w/2-x)<1 && Math.abs(mid-w/2-156)<1,"Fill alignment "+f);
        check(f<=249?w>=prev-.01:w<=prev+.01,"Direction "+f);
        if(f===204||f===279)check(w<20,"Empty");
        if(f===249)check(w>740,"Full");
        prev=w;
    }
    check(c.layer("SUARA").source.numLayers===24,"SFX");
    check(c.layer("KK / Drop and Ripples 1").source.numLayers===19,"Water");
    check(c.layer("KACA").source.numLayers===8 && c.layer("Background").source.numLayers===9,"Glass");
    check(c.layer("TEKS 4 Cerita dan Zaid").source.layers.byName("Zaid"),"Name");
    writeLn("R3 passed");
})();
