(function(){
 var p=app.project.items.addComp("Slider test",1920,1080,1,12,30);
 p.openInViewer();p.time=1;
 var build=$.global.KontenKit.bubbleSlider;
 function check(ok,s){if(!ok)throw new Error(s);}
 function verify(l,mode){
   var c=l.source,handle=c.layer(1),fill=c.layer(2);
   function x(layer,t){return layer.property("ADBE Transform Group").property("ADBE Position").valueAtTime(t,false)[0];}
   var size=fill.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Rect Size");
   var frames=Math.round(c.duration*30),prev;
   for(var f=0;f<frames;f++){
     var t=f/30,w=size.valueAtTime(t,false)[0];
     check(Math.abs(x(handle,t)-x(fill,t)-w/2)<1,"sync "+f);
     if(f && f!==frames/2)check((mode==="left" || (mode==="both" && f>frames/2))?w<=prev+.01:w>=prev-.01,"direction "+f);
     prev=w;
   }
   writeLn(mode+" "+frames+" "+c.comment);
 }
 var a=build("#1952F2","2,5","both",false);
 verify(a,"both");
 check(a.inPoint===1 && a.outPoint===3.5,"start");
 a.property("ADBE Transform Group").property("ADBE Position").setValue([680,400]);
 p.time=5;
 var b=build("CCAA99",3,"left",true);
 verify(b,"left");
 check(p.numLayers===1 && b.inPoint===1 && b.outPoint===4 && b.property("ADBE Transform Group").property("ADBE Position").value[0]===680,"update");
 var d=build("FF0000",1,"right",false);
 verify(d,"right");
 check(d.inPoint===5 && p.numLayers===2,"insert");
 var bad=0;
 try{build("wrong",2,"left",true);}catch(err){bad++;}
 try{build("AAAAAA",10,"left",false);}catch(err){bad++;}
 check(bad===2 && p.numLayers===2,"guards");
 writeLn("Slider passed");
})();
