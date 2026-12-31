// Append to KontenKit.jsx. Run only in a disposable, empty EffectCraft project.
(function () {
    var k=$.global.KontenKit;
    function check(ok,msg){ if(!ok) throw new Error(msg); }
    function near(a,b){ return Math.abs(a-b)<.00001; }
    function select(c,layers){
        for(var i=1;i<=c.numLayers;i++) c.layer(i).selected=false;
        for(var j=0;j<layers.length;j++) layers[j].selected=true;
    }
    function animators(layer){ return layer.property("ADBE Text Properties").property("ADBE Text Animators"); }
    function offset(layer,index){ return animators(layer).property(index).property(1).property(1).property(3); }
    function reject(action,reason){
        try{ action(); }catch(e){ check(e.message.indexOf(reason)>=0,e.message); return; }
        throw new Error("Expected rejection: "+reason);
    }
    var c=app.project.items.addComp("Studio Test",1920,1080,1,8,24);
    c.openInViewer();
    var first=c.layers.addText("First line"),second=c.layers.addText("Second line");
    select(c,[first,second]);
    k.typeCue("lift",24,false,6);
    check(near(offset(second,1).keyTime(1),0) && near(offset(first,1).keyTime(1),.25),"Stack timing");
    reject(function(){ k.typeCue("lift",24,false); },"already exists");
    check(animators(first).numProperties===1,"No duplicate animator");
    c.time=3;
    k.typeCue("lift",12,true);
    check(offset(first,2).keyValue(1)===100 && offset(first,2).keyValue(2)===-100,"Exit direction");
    var other=c.layers.addShape();
    select(c,[other,first]);
    reject(function(){ k.typeCue("lines",12,false); },"text layers");
    check(animators(first).numProperties===2,"Mixed selection not partially changed");
    c.time=0;
    var lines=c.layers.addText("A\rB");
    select(c,[lines]);
    k.typeCue("lines",18,false);
    check(animators(lines).property(1).property(1).property(1).property(4).property(2).value===4,"Line selector");
    var bg=k.studioBackground("pearl",120);
    check(bg.index===c.numLayers,"Background is at the bottom");
    var frame=k.glassCard("card",60,20),lens=c.layer(frame.name+" / Lens");
    check(lens.adjustmentLayer && lens.parent.name===frame.name,"Linked glass lens");
    check(lens.property("ADBE Mask Parade").numProperties===1,"Glass mask");
    check(lens.property("ADBE Effect Parade").property(2).property(1).value===20,"Frost amount");
    reject(function(){ k.glassCard("pill",120,100); },"Frost");
    c.time=7;
    reject(function(){ k.water("ripples",120,100); },"Not enough time");
    first.inPoint=.5;
    second.inPoint=.5;
    select(c,[first,second,lines]);
    var before=c.numLayers;
    k.addSound("Tap",-12,true);
    check(c.numLayers===before+2,"One cue per distinct start time");
    var demo=k.waterDemo(true),audio=0;
    for(var i=1;i<=demo.numLayers;i++){
        var l=demo.layer(i);
        if(l.hasAudio){
            audio++;
            check(l.audioEnabled && l.outPoint>l.inPoint && !l.source.footageMissing,"Playable SFX source");
        }
    }
    check(audio===9 && demo.duration===12 && demo.width===1080 && demo.height===1920,"Demo format and audio");
    check(demo.layer("Water splash 1").property("ADBE Effect Parade").property(1).property(6).numKeys===3,"Animated birth rate");
    check(demo.layer("Water ripples 1").adjustmentLayer && demo.layer("Water bubbles 1").adjustmentLayer,"Native water");
    check(demo.layer("Water bead 1").property("ADBE Transform Group").property("ADBE Position").numKeys===49,"Orbit");
    check(k.waterDemo(false).numLayers===demo.numLayers-audio,"Silent demo");
    var ui=k.interfaceDemo("Studio");
    check(ui.width===720 && ui.height===720 && near(ui.duration*ui.frameRate,334),"UI study timing");
    var control=ui.layer("Morph / control").property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
    var size=control.property(1).property("ADBE Vector Rect Size");
    check(near(size.valueAtTime(60/30,false)[0],349) && near(size.valueAtTime(90/30,false)[0],110),"Pill to slider");
    check(near(size.valueAtTime(138/30,false)[0],442) && near(size.valueAtTime(205/30,false)[1],68),"Card to alarm");
    check(ui.layer(1).name==="Studio" && ui.layer(1) instanceof TextLayer,"Editable end title");
    for(var n=1;n<=ui.numLayers;n++) check(ui.layer(n) instanceof TextLayer || ui.layer(n) instanceof ShapeLayer,"No flattened footage");
    $.writeln("PASS: editable 334-frame UI study");
    check(k.autoSound(-6,false)===8,"Sleep UI has eight accent cues");
    check(k.autoSound(-6,false)===0,"Repeated Auto SFX does not stack audio");
    var quiz=k.quizDemo(true);
    check(quiz.numLayers===15 && quiz.width===1080 && quiz.height===1920,"Vertical quiz with five cues");
    var clock=quiz.layer("KK UI / Clock 1");
    var hands=clock.property("ADBE Root Vectors Group").property(2).property("ADBE Vector Transform Group");
    check(near(hands.property("ADBE Vector Rotation").value,210),"Hour hand points to seven");
    check(near(quiz.layer("SFX Glass 1").inPoint,6),"Chime on answer");
    check(quiz.layer("KK UI / Answer 1 / Text").parent.name==="KK UI / Answer 1","Linked caption");
    reject(function(){k.insertAsset("Clock","",13,30);},"Hour");
    quiz.time=4;
    var stats=k.insertAsset("Stats","7 days",7,30);
    k.insertAsset("Moon","",7,30);
    select(quiz,[stats]);
    check(k.autoSound(-12,true)===1 && k.autoSound(-12,false)===0,"Selected-only and coincident cues");
    $.writeln("PASS: library, clock, quiz and Auto SFX");
    $.writeln("PASS: native text, stagger, selection safety, glass, orbit, water, audio sync and both demos");
}());
