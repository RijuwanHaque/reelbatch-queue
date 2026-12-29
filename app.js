const $ = (q) => document.querySelector(q);
const video = $("#stage video");
let queue = [];
const bridge=window.QueueExport;
let transferring=null;
let user="", running=null, pending=[], alarm=null;
const api=()=>$("#mode").value==="api";
const locked=()=>!!copying||copies.length>0||!!transferring || !!running || pending.length>0;
function release(item){
  if(item.key && bridge) bridge.forget(item.key);
}
let copies=[],copying=null;
let events=[];
try{events=JSON.parse(bridge&&bridge.readLog?bridge.readLog():localStorage.getItem("rb.events")||"[]")}catch(e){}
if(!Array.isArray(events))events=[];
function persist(){
 try{
  const text=JSON.stringify(events);
  if(bridge&&bridge.writeLog)bridge.writeLog(text);
  else localStorage.setItem("rb.events",text);
 }catch(e){$("#activity").textContent="History storage unavailable."}
}
function historyView(){
 const filter=$("#historyFilter").value;
 const host=$("#results");host.textContent="";
 events.filter(e=>filter==="all"||e.state===filter||(filter==="error"&&e.state==="uncertain")).forEach(e=>{
  const row=document.createElement("article"),name=document.createElement("b"),date=document.createElement("small"),msg=document.createElement("p");
  name.textContent=e.name;date.textContent=new Date(e.time).toLocaleString()+" · "+e.account;
  msg.textContent=e.note;row.append(name,date,msg);host.append(row);
 });
 if(!host.children.length)host.textContent="No results in this view.";
}
function record(item,state,note){
 events.unshift({name:item.name.slice(0,180),state,time:Date.now(),note:note.slice(0,230),account:api()&&user?user:"Instagram app"});
 events=events.slice(0,100);persist();historyView();
}
$("#historyFilter").onchange=historyView;
$("#wipe").onclick=()=>{if(confirm("Clear this phone’s posting history? Your Instagram posts stay unchanged.")){events=[];persist();historyView()}};
function waiting(x){return x.key&&!x.state}
function dashboard(){
 const count=state=>queue.filter(i=>i.state===state).length;
 const ready=queue.filter(waiting),fresh=ready.filter(x=>!x.saved);
 const missed=queue.filter(x=>x.state==="error"&&x.key&&x.owner===user);
 const completed=count("done"),saved=queue.filter(x=>x.saved).length;
 $("#panel").hidden=!queue.length;
 $("#route").textContent=api()?(user||"Connect a professional profile"):"Instagram app · final Share required";
 $("#counts").textContent=completed+" posted  ·  "+ready.length+" pending  ·  "+(count("error")+count("uncertain"))+" to review";
 $("#totalProgress").max=queue.length||1;
 $("#totalProgress").value=api()?completed:queue.filter(x=>x.saved||x.state==="done").length;
 $("#current").textContent=copying?"Saving "+(queue.indexOf(copying)+1)+" of "+queue.length:running?"Reel "+(queue.indexOf(running)+1)+" of "+queue.length+" · "+(running.note||"Preparing"):api()?count("uncertain")?"Check Instagram before resetting uncertain results.":"Each video posts separately. Keep this screen open.":saved+" saved · Movies/ReelBatch";
 $("#reviewBatch").hidden=$("#editBatch").hidden=!bridge||locked()||!ready.length;
 $("#reviewBatch").textContent="Review "+ready.length+" for batch posting →";
 $("#openQueue").hidden=queue.length<2;
 $("#openQueue").textContent="Manage "+queue.length+" reels →";
 $("#prepare").hidden=api()||locked()||!bridge||!bridge.prepareOnly||!fresh.length;
 $("#prepare").textContent="Prepare All · "+fresh.length+" videos";
 $("#cancelCopies").hidden=!copies.length;
 $("#setup").hidden=!bridge||!!(api()&&user)||locked();
 $("#retry").hidden=!api()||!user||!missed.length||locked();
 $("#retry").textContent="Retry failed · "+missed.length;
 $("#series").textContent="Upload All · "+ready.length+" separate reels";
 $("#series").disabled=!ready.length||locked();
}
$("#openQueue").onclick=$("#toQueue").onclick=()=>page("queuePage");
$("#setup").onclick=()=>{if(locked())return;$("#mode").value="api";render();page("method")};
function nextCopy(){
 if(!copies.length){copying=null;$("#activity").textContent="Preparation finished. Check Queue for results.";render();return}
 copying=copies.shift();render();bridge.prepareOnly(copying.key,queue.indexOf(copying)+1);
}
$("#prepare").onclick=()=>{
 if(locked())return;
 const chosen=queue.filter(x=>waiting(x)&&!x.saved);
 if(!chosen.length||!confirm("Save "+chosen.length+" separate copies in Movies/ReelBatch? They stay in your gallery and may sync to cloud backups. Nothing posts automatically."))return;
 video.pause();copies=chosen;nextCopy();
};
$("#cancelCopies").onclick=()=>{copies=[];$("#cancelCopies").hidden=true;$("#activity").textContent="Stopping after this copy."};
$("#retry").onclick=()=>{
 if(!api()||!user||locked())return;
 const jobs=queue.filter(x=>x.key&&x.state==="error"&&x.owner===user);
 if(jobs.length&&confirm("Retry "+jobs.length+" failed reels on "+user+"? Published and uncertain items are excluded.")){
  pending=jobs.map(item=>({item,time:0,now:true}));tick();
 }
};
function studioEvent(key,state,msg){
  if(!key){
    user=state==="connected"?msg:"";
    $("#account").textContent=msg;
    if(user && returnToReview){$("#connect").textContent="Disconnect";returnToReview=false;render();page("studio");openReview();return;}
    $("#connect").textContent=user?"Disconnect":"Connect Meta account";
    render();
    return;
  }
  const item=queue.find(x=>x.key===key);
  if(!item) return;
  if(item===copying){
    copying=null;
    item.saved=state==="ready";item.note=msg;
    record(item,state,msg);nextCopy();return;
  }
  if(state==="transient" && running===item && !item.retried && !document.hidden){
    item.retried=true;item.note="Network interrupted · retrying once";dashboard();
    setTimeout(()=>{if(running!==item)return;if(document.hidden)studioEvent(key,"error","Upload paused. Retry when visible.");else bridge.publish(item.key,item.caption||"")},3000);
    return;
  }
  if(state==="transient")state="error";
  if(state!=="active")record(item,state,msg);
  if(item===transferring){transferring=null;$("#activity").textContent=msg;}
  item.state=state; item.note=msg;
  if(state==="active"){
    dashboard();
    $("#feedback").textContent=item.name+" · "+msg; $("#activity").textContent=msg;
    return;
  }
  if(running===item){
    running=null;$("#activity").textContent=msg;
    if(state==="uncertain"||state==="error"&&/token|permissions|Reconnect/i.test(msg))pending=[];
    $("#feedback").textContent=msg;
    render();
    if(pending.length) setTimeout(tick,500);
  }else render();
}
$("#mode").onchange=render;
$("#connect").onclick=()=>bridge.connect();
function send(item,save=false){
  if(locked() || item.state==="done" || item.state==="uncertain")return;
  if(!api()){
    video.pause();
    if(save && !confirm("Save a video copy in Movies/ReelBatch and open Instagram? The copy stays in your gallery."))return;
    transferring=item;
    $("#activity").textContent=save?"Saving video…":"Opening Instagram…";
    render();
    if(save)bridge.gallery(item.key,item.caption||"");
    else bridge.share(item.key,item.caption||"");
    return;
  }
  if(confirm("Publish "+item.name+" now to "+user+"? Its video and caption will be sent to Meta.")) publish(item);
}
function publish(item){
  running=item;item.owner=user;item.retried=false;item.state="active";item.note="Preparing";
  video.pause();
  $("#feedback").textContent="Preparing "+item.name;
  render();
  bridge.publish(item.key,item.caption||"");
}
function tick(){
  clearTimeout(alarm);
  if(!pending.length || running) return;
  const job=pending[0], delta=job.time-Date.now();
  if((!job.now && delta < -60000) || document.hidden){
    pending=[];
    $("#feedback").textContent="Schedule paused. Review times and schedule again.";
    return render();
  }
  if(delta>0){
    $("#feedback").textContent="Next · "+job.item.name+" · "+new Date(job.time).toLocaleString();
    alarm=setTimeout(tick,Math.min(delta,5000));
    return;
  }
  pending.shift();
  publish(job.item);
}
$("#series").onclick=()=>{
  if(!api()||!user||locked())return;
  const list=queue.filter(item=>item.key && !item.state);
  if(!list.length)return alert("No new reels. Check the queue and reset any failed item after verifying Instagram.");
  if(!confirm("Publish "+list.length+" separate reels to "+user+" now, one after another? Keep Studio open. Each video uses its own description."))return;
  pending=list.map(item=>({item,time:0,now:true}));render();tick();
};
$("#batch").onclick=()=>{
  if(pending.length){
    pending=[];clearTimeout(alarm);
    $("#feedback").textContent=running?"Remaining jobs cancelled. Current upload continues.":"Schedule cancelled.";
    return render();
  }
  if(!$("#start").value) return alert("Choose a first post time in Queue tools → Import or set times.");
  const times=plan();
  const jobs=queue.map((item,i)=>({item,time:Date.parse(times[i].start)})).filter(j=>j.item.key && !j.item.state);
  if(!jobs.length || jobs[0].time<Date.now()) return alert("Select unposted clips and a future time.");
  if(confirm("Publish "+jobs.length+" pending reels to "+user+" from "+new Date(jobs[0].time).toLocaleString()+"? Keep this screen open. Late jobs pause."))
    {pending=jobs;render();tick();}
};
$("#restore").onchange = async (e) => {
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 1e6) throw Error("Playlist must be under 1 MB.");
    const data = JSON.parse(await file.text());
    const next = restoreList(data);
    if (queue.length && !confirm("Replace this playlist?")) return;
    clear();
    queue = next;
    const first = data[0];
    if (
      typeof first.start === "string" &&
      Number.isFinite(Date.parse(first.start)) &&
      Number.isInteger(first.gap) &&
      first.gap >= 1 &&
      first.gap <= 1440
    ) {
      const d = new Date(first.start);
      $("#start").value = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      $("#gap").value = first.gap;
    }
    render();
  } catch (err) {
    $("#status").textContent =
      "Could not load playlist. Check the JSON format and order.";
  } finally {
    e.target.value = "";
  }
};
$("#start").oninput = $("#gap").oninput = render;
function plan() {
  const start = $("#start").value,
    gap = $("#gap").value;
  return manifest(queue).map((m, i) =>
    start ? { ...m, start: slot(start, gap, i), gap: +gap } : m,
  );
}
video.onerror = () => {
  if (video.hasAttribute("src")) $("#studioInfo").textContent="Video format unavailable. Try a local MP4.";
  if (video.hasAttribute("src"))
    $("#status").textContent = "This browser cannot play the selected clip.";
};

let active = null;
video.onloadedmetadata = () => {
  if (!active || video.currentSrc !== active.url) return;
  active.info = clipInfo(video.videoWidth, video.videoHeight, video.duration);
  $("#now").textContent = active.name + " · " + active.info;
  render();
};
video.onended = () => {
  if (!$("#autoplay").checked || !active) return;
  const next = queue.slice(queue.indexOf(active) + 1).find((item) => item.url);
  if (next) preview(next);
};
function preview(item) {
  page("studio");active = item;
  $("#speed").textContent="1×";$("#seek").value=0;video.hidden = false;
  video.src = item.url;
  $("#now").textContent = item.name;
  video.play().catch(() => {
    if (active === item)
      $("#status").textContent = "Press play or check this video format.";
  });
  scene.classList.remove("playing");$("#animate").textContent="▶";$("#animate").setAttribute("aria-label","Play demo");
  refreshStage();
  window.scrollTo(0,0);
}
function stop() {
  active = null;
  $("#now").textContent = "";
  video.pause();
  video.hidden = true;
  video.removeAttribute("src");
  video.load();
}
function clear() {
  stop();
  queue.forEach(release);
  for (const item of queue) if (item.url) URL.revokeObjectURL(item.url);
  queue = [];
  $("#start").value = "";
  $("#gap").value = 15;
  render();
}
function render() {
  if(bridge && bridge.awake) bridge.awake(locked());
  $("#list").textContent = "";
  refreshStage();
  $("output").textContent =
    queue.length + (queue.length === 1 ? " clip" : " clips");
  $("#save").disabled = !queue.length;
  $("#status").textContent = "";
  $("#advanced").hidden=!api();
  $("#hint").hidden=api();
  $("#batch").hidden=!api()||!user||!queue.length;
  $("#series").hidden=$("#batch").hidden||locked();
  $("#batch").textContent=pending.length?"Stop remaining reels":"Schedule pending reels";
  $("#batch").disabled=!!running&&!pending.length;
  $("output").textContent+=" · "+queue.filter(x=>x.state==="done").length+" posted";
  if(!bridge) $("#hint").textContent="Use the Studio APK to send videos to Instagram.";
  let schedule = [];
  try {
    schedule = plan();
  } catch (err) {
    $("#status").textContent = err.message;
    $("#save").disabled = true;
  }
  $("#batch").disabled=$("#batch").disabled || (!locked() && $("#save").disabled);
  queue.forEach((item, i) => {
    const row = document.createElement("article"),
      actions = document.createElement("div");
    actions.className = "row";
    const info = document.createElement("span");
    info.textContent =
      i +
      1 +
      ". " +
      item.name +
      (item.url ? "" : "  (list only)") +
      (schedule[i] && schedule[i].start
        ? "\n" + new Date(schedule[i].start).toLocaleString()
        : "");
    if (item.info) info.append("\n" + item.info);
    if (item === active) row.className = "current";
    const caption = document.createElement("textarea");caption.rows=2;
    caption.dataset.position=i;
    caption.placeholder = "Description and #hashtags";
    caption.setAttribute("aria-label", "Description for " + item.name);
    caption.maxLength = 2200;
    caption.value = item.caption || "";
    caption.style.width = "100%";
    caption.oninput = () => {
      item.caption = caption.value;
      if(active===item){$("#live").value=item.caption;}
    };
    row.append(info, actions, caption);
    if(item.url && i<8){
      const thumb=document.createElement("video");
      thumb.muted=true;
      thumb.preload="metadata";
      thumb.setAttribute("playsinline","");
      thumb.setAttribute("aria-hidden","true");
      thumb.className="thumb";
      thumb.src=item.url+"#t=0.1";
      row.prepend(thumb);
    }
    function button(label, fn) {
      const b = document.createElement("button");
      b.textContent = label;
      b.className = "alt";
      b.onclick = fn;
      actions.append(b);
    }
    if (item.url) button("Preview", () => preview(item));
    if (queue.length > 3)
      button("Move to", () => {
        const destination = prompt(
          "Position from 1 to " + queue.length,
          String(i + 1),
        );
        if (destination === null) return;
        try {
          moveTo(queue, i, Number(destination) - 1);
          render();
        } catch (e) {
          $("#status").textContent = e.message;
        }
      });
    if (i)
      button("Up", () => {
        move(queue, i, -1);
        render();
      });
    if (i < queue.length - 1)
      button("Down", () => {
        move(queue, i, 1);
        render();
      });
    button("Remove", () => {
      release(item);
      if (item.url) {
        if (active === item) stop();
        URL.revokeObjectURL(item.url);
      }
      queue.splice(i, 1);
      render();
    });
    if(item.key){
      const post=document.createElement("button");
      post.className="post";
      post.textContent=api()?"Publish now · "+(user||"connect first"):"Share to Instagram";
      post.disabled=(item.state==="done"||item.state==="uncertain") || (api()&&!user);
      post.onclick=()=>send(item);
      row.append(post);
      if(bridge.copyDescription){
        const cp=document.createElement("button");cp.className="alt";cp.textContent="Copy description";cp.onclick=()=>{if(item.caption)bridge.copyDescription(item.caption);else caption.focus()};row.append(cp);
      }
      if(item.note){
        const status=document.createElement("p");
        status.textContent=item.note;
        row.append(status);
      }
      if(item.state==="sent" || item.state==="done" || item.state==="error" || item.state==="uncertain"){
        const toggle=document.createElement("button");
        toggle.className="alt";
        toggle.textContent=item.state==="sent"?"Mark posted":"Reset status";
        toggle.onclick=()=>{
          if(item.state==="sent"){item.state="done";item.note="Marked posted";record(item,"done","Marked posted by you");}
          else if(confirm("Allow sharing again? This does not remove a post.")){item.state="";item.note="";}
          render();
        };
        row.append(toggle);
      }
    }
    $("#list").append(row);
  });
  document.querySelectorAll("input,textarea,select,button").forEach(el=>{
    if(el.id==="cancelCopies")return;
    if(el.id==="batch"||el.id==="quickPost"||el.classList.contains("post")&&el.closest("article")){if(locked()&&el.id!=="batch")el.disabled=true;else if(el.id==="quickPost")el.disabled=false;return;}
    if(el.hasAttribute("data-page")||el.id==="backToVideo")return;
    if(locked()){el.disabled=true;el.dataset.locked="yes";}
    else if(el.dataset.locked){el.disabled=false;delete el.dataset.locked;}
  });
  $("#save").disabled=!queue.length||!schedule.length||locked();
  if(!bridge) $("#connect").disabled=true;
  dashboard();
}
$('input[type=file]').onchange = (e) => {
  const ids=window.clipKeys||[];
  window.clipKeys=[];
  const files=Array.from(e.target.files);
  if(bridge && ids.length!==files.length){e.target.value="";return alert("Select clips again, one at a time.");}
  for (const [i,f] of files.entries())
    if (ids[i] || f.type.startsWith("video/")) {
      const key=ids[i];
      const missing = queue.find((item) => !item.url && item.name === f.name);
      if (missing) {missing.key=key;missing.url=URL.createObjectURL(f);}
      else if (queue.length < 500)
        queue.push({ key, name: f.name, url: URL.createObjectURL(f) });
      else {
        e.target.value = "";
        render();
        $("#status").textContent = "500 clip limit reached.";
        return;
      }
    }
  e.target.value = "";
  render();
  if(queue.some(c=>c.url)) preview(queue.find(c=>c.key===ids[0]&&c.url)||queue.find(c=>c.url));
};
$("#demo").onclick = () => {
  if (queue.length && !confirm("Replace this playlist with sample names?"))
    return;
  clear();
  queue = ["Workshop tour.mp4", "CAD model.mp4", "Final assembly.mp4"].map(
    (name) => ({ name }),
  );
  render();
};
$("#clear").onclick = () => {
  if (!queue.length || confirm("Clear the playlist and unsaved captions?"))
    clear();
};
$("#save").onclick = () => {
  const json = JSON.stringify(plan(), null, 2);
  if (new Blob([json]).size > 1000000) {
    $("#status").textContent =
      "Reduce caption length or the number of clips to fit 1 MB.";
    return;
  }
  if (window.QueueExport && window.QueueExport.saveJson) {
    window.QueueExport.saveJson(json);
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  a.download = "playlist.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};


const scene=$("#stage"),live=$("#live");
let demoText="",touch=null;
function refreshStage(){
 const linked=queue.filter(x=>x.url);
 const idx=linked.indexOf(active);
 const demo=idx<0;
 const quick=$("#quickPost");
 quick.hidden=demo||!bridge||!active.key||active.state==="done"||active.state==="uncertain"||(api()&&!user);
 quick.textContent=api()?"Publish this reel · "+user:"Share this clip to Instagram";
 quick.onclick=()=>{if(active&&!locked())send(active)};
 $("#fallback").hidden=quick.hidden||api()||!bridge.gallery;
 $("#advance").hidden=demo||active.state!=="sent";
 $("#applyAll").hidden=demo||linked.length<2;
 $("#advance").textContent=linked.some(x=>x!==active&&!x.state)?"Mark posted & preview next":"Mark posted";
 $("#intro").hidden=$("#importMore").hidden=$("#palettes").hidden=!demo;
 $("#studioTitle").textContent=demo?"Start a batch":"Reel "+(idx+1)+" of "+linked.length;
 $("#take").textContent=demo?"MOTION STUDY":"SOURCE VIDEO";
 $("#position").textContent=demo?"DEMO":(idx+1)+" / "+linked.length;
 $("#scenery").hidden=$("#animate").hidden=!demo;
 $("#rail").hidden=linked.length<2;
 live.placeholder="Description and #hashtags";live.closest("label").hidden=demo;
 live.value=demo?demoText:(active.caption||"");
 $("#note").textContent=demo?"The preview is a demo. Your files stay local until you share or publish.":api()?"Open Queue for separate publishing.":"Paste the description in Instagram. If video is missing, use Save & share via Gallery.";
 $("#film").hidden=demo;
 $("#empty").hidden=!!queue.length;
 $("#studioInfo").textContent=demo?"":(active.note || active.info || active.name);
 $("#loop").disabled=demo;
 $("#loop").setAttribute("aria-pressed",String(video.loop));
 document.querySelector('[data-page="queuePage"]').lastChild.textContent="Queue"+(queue.length?" · "+queue.length:"");
 $("#scrub").textContent="";
 linked.forEach((it,n)=>{
  const chip=document.createElement("button");
  chip.textContent=String(n+1);
  chip.setAttribute("aria-label","Preview clip "+(n+1));
  chip.setAttribute("aria-pressed",String(it===active));
  chip.onclick=()=>preview(it);
  $("#scrub").append(chip);
  if(it===active) $("#scrub").scrollLeft=chip.offsetLeft-$("#scrub").clientWidth/2;
 });
}
$("#applyAll").onclick=()=>{
 if(!active||locked()||!live.value.trim())return alert("Type a description first.");
 const targets=queue.filter(x=>x.key&&x!==active&&!x.state);
 if(!targets.length)return alert("No other new reels.");
 if(!confirm("Replace descriptions on "+targets.length+" other unposted reels?"))return;
 targets.forEach(x=>x.caption=live.value);
 render();$("#activity").textContent="Description applied to "+targets.length+" more reels.";
};
$("#fallback").onclick=()=>{if(active&&!api())send(active,true)};
$("#advance").onclick=()=>{
 if(!active||active.state!=="sent"||locked()||!confirm("Did you finish posting this reel in Instagram?"))return;
 active.state="done";active.note="Marked posted";record(active,"done","Marked posted by you");
 const n=queue.indexOf(active);
 const next=queue.slice(n+1).concat(queue.slice(0,n)).find(x=>x.key&&!x.state);
 $("#activity").textContent=next?"Next reel ready":"Review remaining items in Queue";
 if(next)preview(next);
 render();
};
live.oninput=()=>{
 if(active){
   active.caption=live.value;
   const field=document.querySelector('textarea[data-position="'+queue.indexOf(active)+'"]');
   if(field)field.value=live.value;
 }else demoText=live.value;
};
$("#animate").onclick=()=>{
 const on=scene.classList.toggle("playing");
 $("#animate").textContent=on?"Ⅱ":"▶";
 $("#animate").setAttribute("aria-label",on?"Pause demo":"Play demo");
};
$("#frame").onclick=()=>{$("#frame").textContent=scene.classList.toggle("portrait")?"Fit":"9:16";};
function turn(step){
 const list=queue.filter(x=>x.url);
 if(!locked() && list.length>1)preview(list[(list.indexOf(active)+step+list.length)%list.length]);
}
$("#prev").onclick=()=>turn(-1);
$("#forward").onclick=()=>turn(1);
scene.addEventListener("touchstart",e=>{touch=e.touches[0];},{passive:true});
scene.addEventListener("touchend",e=>{
 if(!touch)return;
 const dx=e.changedTouches[0].clientX-touch.clientX;
 if(Math.abs(dx)>55 && Math.abs(e.changedTouches[0].clientY-touch.clientY)<45)turn(dx<0?1:-1);
 touch=null;
},{passive:true});

function page(id){
 for(const n of ["studio","queuePage","method","history"])$("#"+n).hidden=n!==id;
 document.querySelectorAll("#dock button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.page===id)));
 if(id!=="studio")video.pause();
 window.scrollTo(0,0);
}
document.querySelectorAll("#dock button").forEach(b=>b.onclick=()=>page(b.dataset.page));
$("#backToVideo").onclick=()=>page("studio");
$("#guides").onclick=()=>{const g=$("#guidelines");g.hidden=!g.hidden;$("#guides").setAttribute("aria-pressed",String(!g.hidden))};
$("#speed").onclick=()=>{const speeds=[1,1.5,2,0.5];video.playbackRate=speeds[(speeds.indexOf(video.playbackRate)+1)%4];$("#speed").textContent=video.playbackRate+"×"};
$("#loop").onclick=()=>{video.loop=!video.loop;$("#loop").setAttribute("aria-pressed",String(video.loop));if(video.loop)$("#autoplay").checked=false};
$("#autoplay").onchange=()=>{if($("#autoplay").checked){video.loop=false;$("#loop").setAttribute("aria-pressed","false")}};
video.ontimeupdate=()=>{
 if(Number.isFinite(video.duration)&&video.duration>0){
 $("#seek").value=video.currentTime*1000/video.duration;
 $("#clock").textContent=video.currentTime.toFixed(1)+"s";
 }};
$("#seek").oninput=()=>{if(Number.isFinite(video.duration))video.currentTime=video.duration*Number($("#seek").value)/1000};
page("studio");historyView();render();

$("#importMore").onclick=()=>$(".pick input").click();
document.querySelectorAll("#palettes button").forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll("#palettes button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
 $("#scenery").style.filter=["none","hue-rotate(270deg)","hue-rotate(65deg) saturate(1.5)"][i];
});

let returnToReview=false, drafts=[];
const review=$("#review");
function openReview(){
 if(locked()||!bridge||review.open)return;
 drafts=queue.filter(waiting).map(item=>({item,text:item.caption||""}));
 if(!drafts.length)return;
 video.pause();
 $("#batchTitle").textContent=drafts.length+" separate Reel"+(drafts.length===1?"":"s");
 $("#destination").textContent=api()&&user?"Instagram · "+user+" · Keep Studio open until finished.":"Automatic posting requires a Creator or Business account linked to a Facebook Page. For personal accounts use Share in Studio.";
 $("#startAll").textContent=api()&&user?"Publish all · "+drafts.length:"Connect Meta";
 $("#individual").checked=true;
 $("#common").value=drafts[0].text;
 drawReview();
 review.showModal();
 $(".reviewBody").scrollTop=0;
}
function drawReview(){
 const common=$("#shared").checked;
 $("#sharedBox").hidden=!common;
 $("#summaryText").textContent=common?"This description replaces all listed descriptions when saved. Switch back to Separate to keep your individual drafts.":"Edit each description below. Blank descriptions are allowed.";
 const host=$("#entries");host.replaceChildren();
 drafts.forEach((draft,i)=>{
  const row=document.createElement("label");
  row.textContent=(i+1)+"  /  "+draft.item.name;
  if(!common){
   const field=document.createElement("textarea");
   field.maxLength=2200;field.rows=2;field.value=draft.text;
   field.placeholder="Reel "+(i+1)+" description";
   field.oninput=()=>{draft.text=field.value};
   row.append(field);
  }
  host.append(row);
 });
}
function commitReview(){
 if(locked()||!review.open||!drafts.length||drafts.some(d=>!queue.includes(d.item)||!waiting(d.item)))return false;
 for(const d of drafts)d.item.caption=$("#shared").checked?$("#common").value:d.text;
 review.close();render();return true;
}
$("#reviewBatch").onclick=$("#editBatch").onclick=openReview;
$("#individual").onchange=$("#shared").onchange=drawReview;
$("#closeReview").onclick=()=>review.close();
$("#keep").onclick=()=>{if(commitReview())$("#activity").textContent="Descriptions saved for this session."};
$("#startAll").onclick=()=>{
 if(!api()||!user){
  if(!commitReview())return;
  returnToReview=true;$("#mode").value="api";render();page("method");bridge.connect();return;
 }
 const list=drafts.map(d=>d.item);
 if(!confirm("Publish "+list.length+" separate Reels to "+user+" now? Videos and descriptions will be sent to Meta. Keep Studio open."))return;
 if(!commitReview())return;
 page("queuePage");
 pending=list.map(item=>({item,time:0,now:true}));render();tick();
};
