const $=id=>document.getElementById(id),video=$('video'),canvas=$('result'),frame=document.createElement('canvas')
const say=t=>$('msg').textContent=t, interval=300000
let pre=false,transform=null,lastArea=""
let version=0,live=false,busy=false,hasImage=false,hasResult=false,showResult=false,next=0,captured,timeout
function summary(states=[]){
 const n=states.length, used=states.reduce((a,b)=>a+b,0), free=n-used
 const status=!n?'Belum ada data':!free?'Penuh':used*5>=4*n?'Hampir penuh':'Tersedia'
 const color=!n?'#aaa':!free?'#ff8274':used*5>=4*n?'#ffca6f':'#c0fa58'
 $('status').textContent=status;$('status').style.color=color
 $('total').textContent=n||'—';$('used').textContent=n?used:'—';$('free').textContent=n?free:'—'
 $('bar').style.width=(n?100*used/n:0)+'%';$('bar').style.background=color
 $('level').textContent=n?(Math.floor(1000*used/n)/10).toLocaleString('id-ID')+'% terisi · Kapasitas merupakan estimasi dari slot yang terlihat.':'Kapasitas dihitung dari slot terisi dan kosong yang terdeteksi.'
}
function render(){
 controls()
 const active=!!video.srcObject
 $('empty').hidden=active||hasImage
 $('controls').hidden=!$('empty').hidden
 video.hidden=!active||showResult
 canvas.hidden=!hasImage||(active&&!showResult)
 $('replace').hidden=live;$('stop').hidden=!active
 $('download').hidden=!hasResult;$('toggle').hidden=!active||!hasResult
 $('toggle').textContent=showResult?'Kembali ke live':'Lihat hasil'
 $('refresh').disabled=busy;$('action').disabled=busy
 $('source').textContent=active?(showResult?'Hasil terakhir':'Kamera live'):'Foto parkiran'
 if(live&&!active)$('source').textContent='Kamera live'
}
function mode(cam){
 batch=[];index=0;current=null;roi=[];cancelDraw();tabs()
 version++;clearTimeout(timeout);next=0;live=cam;busy=hasResult=hasImage=showResult=false
 const stream=video.srcObject;video.srcObject=null;stream?.getTracks().forEach(t=>t.stop())
 $('photo').setAttribute('aria-pressed',String(!cam));$('camera').setAttribute('aria-pressed',String(cam))
 $('title').textContent=cam?'Pantau parkiran secara langsung':'Pilih satu atau beberapa foto'
 $('hint').textContent=cam?'Pemindaian otomatis saat kamera aktif, lalu setiap 5 menit.':'Gunakan foto yang memperlihatkan seluruh area parkir.'
 $('action').textContent=cam?'Aktifkan kamera':'Upload foto'
 $('clock').textContent='';$('time').textContent='Belum ada pembaruan'
 say(cam?'Izinkan kamera dan biarkan tab tetap aktif.':'JPG, PNG, atau WebP · Foto dipindai otomatis.')
 summary();render();if(pre)say('Tentukan ROI pada gambar sebelum memindai.')
}
function cut(){
 const w=frame.width,h=frame.height,all=roi.flat()
 const xs=all.map(p=>p[0]*w),ys=all.map(p=>p[1]*h)
 const l=Math.floor(Math.min(...xs)),t=Math.floor(Math.min(...ys))
 const im=$('crop'),cw=im.width=Math.max(1,Math.ceil(Math.max(...xs))-l),ch=im.height=Math.max(1,Math.ceil(Math.max(...ys))-t)
 const g=im.getContext('2d')
 g.fillStyle='#727272';g.fillRect(0,0,cw,ch)
 for(const poly of roi){
 g.save();g.beginPath()
 poly.forEach(([x,y])=>g.lineTo(x*w-l,y*h-t))
 g.closePath();g.clip();g.drawImage(frame,-l,-t);g.restore()
 }
 return {im,map:([x,y])=>[(l+x*cw)/w,(t+y*ch)/h],sx:cw/w,sy:ch/h}
}
function remap(data,tr){
 const polygon=p=>p.map(tr.map)
 return {...data,boxes:data.boxes.map(polygon),masks:data.masks?.map(polygon),
 spans:data.spans?.map(rows=>rows.map(([x,y,w,h])=>[...tr.map([x,y]),w*tr.sx,h*tr.sy]))}
}
function blank(){
 hasResult=false;current={states:[],boxes:[]};lastArea=JSON.stringify(roi)
 $('time').textContent='Belum dipindai'
 if(live)showResult=true
 paint();render();tabs()
}
function switchMethod(value){
 if(busy||pre===value)return
 pre=value;cancelDraw()
 $('after').setAttribute('aria-pressed',String(!pre));$('before').setAttribute('aria-pressed',String(pre))
 $('explain').textContent=pre?'Klik empat sudut tiap ROI, lalu pilih Deteksi ROI. Area di luar pilihan ditutup sebelum gambar dikirim ke YOLO.':'YOLO membaca seluruh gambar. ROI menyaring hasil yang ditampilkan.'
 for(const entry of batch){entry.data=null;entry.error=false}
 if(hasImage){blank();if(!pre){if(live)scan(true);else loadPhoto(0)}}
 else render()
}
$('before').onclick=()=>switchMethod(true)
$('after').onclick=()=>switchMethod(false)
$('predict').onclick=()=>scan(true)
function scan(reuse=false){
 if(busy)return
 if(!live)cancelDraw()
 if(live&&reuse!==true&&(!video.srcObject||video.readyState<2))return
 if((live&&reuse!==true)||!hasImage){
 if(!live)return
 capture(video,video.videoWidth,video.videoHeight)
 }
 if(pre&&!roi.length){next=0;$('clock').textContent='';blank();return}
 transform=pre?cut():null
 busy=true;const id=++version;captured=new Date()
 if(live)next=Date.now()+interval
 render();say(live?'Menganalisis kamera…':'Memproses foto '+(index+1)+' dari '+batch.length+'…')
 timeout=setTimeout(()=>finish(id,null),120000)
 analyze(transform?.im||frame,id,{...opts}).catch(e=>{console.error(e);finish(id,null)})
}
function capture(image,w,h){
 const s=Math.min(1,1600/Math.max(w,h))
 frame.width=Math.max(1,Math.round(w*s));frame.height=Math.max(1,Math.round(h*s))
 frame.getContext('2d').drawImage(image,0,0,frame.width,frame.height)
 hasImage=true
}
let batch=[],index=0,roi=[],points=[],drawing=false,current=null,opts={conf:.35,iou:.50}
function controls(){
 $('after').disabled=$('before').disabled=busy
 $('regions').hidden=!(hasResult||pre&&hasImage)||busy
 $('predict').hidden=!pre;$('predict').disabled=!roi.length||!!points.length||busy
 $('peek').hidden=!pre||!hasImage||!roi.length
 if(!$('peek').hidden&&!busy)cut()
 $('undo').disabled=!(points.length||roi.length)
 $('clear').disabled=$('saveROI').disabled=!roi.length
 $('mark').textContent=drawing?'Selesai':'Tambah ROI'
 $('download').disabled=!!points.length||busy
 $('help').textContent=(roi.length?roi.length+' ROI aktif':'Seluruh gambar')+' · '+(drawing?'Klik '+(4-points.length)+' sudut lagi secara berurutan. Setiap 4 titik membentuk satu ROI.':'Klik empat sudut pada hasil untuk membatasi area. Ulangi untuk area lain.')
 $('apply').disabled=busy
 $('refresh').hidden=!live
 $('reset').disabled=busy
}
function items(data,area){
 return data.states.map((v,i)=>i).filter(i=>{
 const [a,,b]=data.boxes[i],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
 return !area?.length||area.some(poly=>inside(poly,x,y))
 })
}
function tabs(){
 $('list').replaceChildren()
 if(live)return
 batch.forEach((entry,i)=>{
 const button=document.createElement('button')
 let info=entry.error?'Gagal':entry.data?'':'Menunggu'
 if(entry.data){
 const ids=items(entry.data,entry.roi),n=ids.filter(j=>entry.data.states[j]).length
 info=n+' terisi · '+(ids.length-n)+' kosong'
 }
 button.textContent=entry.file.name+'  |  '+info
 button.setAttribute('aria-pressed',String(i===index))
 button.disabled=busy
 button.onclick=()=>loadPhoto(i,true)
 $('list').append(button)
 })
}
function paint(){
 if(!current)return
 const w=canvas.width=frame.width,h=canvas.height=frame.height,c=canvas.getContext('2d')
 c.drawImage(frame,0,0)
 const ids=items(current,roi)
 summary(ids.map(i=>current.states[i]))
 const size=Math.max(11,Math.round(w/90))
 c.font='bold '+size+'px Arial';c.lineWidth=Math.max(1.5,w/700)
 for(let i of ids){
 const color=current.states[i]?'#ff7265':'#bafa4a', [a,,b]=current.boxes[i]
 const x=a[0]*w,y=a[1]*h
 if($('mask').checked){
 c.fillStyle=color+'55';c.beginPath()
 if(current.spans)for(const [l,t,r,d] of current.spans[i])c.rect(l*w,t*h,r*w,d*h)
 else for(const [l,t] of current.masks[i]||[])c.lineTo(l*w,t*h)
 c.fill()
 }
 if($('boxes').checked){c.strokeStyle=color;c.strokeRect(x,y,b[0]*w-x,b[1]*h-y)}
 if($('scores').checked){
 const label=(100*current.scores[i]).toFixed(1)+'%',width=c.measureText(label).width+6
 const l=Math.min(x,w-width),t=Math.max(0,y-size-4)
 c.fillStyle=color;c.fillRect(l,t,width,size+4);c.fillStyle='#080909';c.fillText(label,l+3,t+size)
 }
 }
 c.lineWidth=Math.max(2,w/450)
 function outline(poly,closed){
 c.beginPath();for(const [x,y] of poly)c.lineTo(x*w,y*h)
 if(closed)c.closePath()
 c.strokeStyle=closed?'#58d9ff':'#ffdb5a';c.stroke()
 }
 roi.forEach((poly,i)=>{
 outline(poly,true)
 const x=poly.reduce((a,b)=>a+b[0],0)*w/4,y=poly.reduce((a,b)=>a+b[1],0)*h/4
 const label='ROI '+(i+1),width=c.measureText(label).width+10
 c.fillStyle='#58d9ff';c.fillRect(x-width/2,y-size,width,size+6);c.fillStyle='#09181d';c.fillText(label,x-width/2+5,y+1)
 })
 if(points.length)outline(points,false)
 for(const [x,y] of points){c.fillStyle='#ffdb5a';c.beginPath();c.arc(x*w,y*h,Math.max(4,w/220),0,7);c.fill()}
 say(pre&&!hasResult?(roi.length?'Pilih Deteksi ROI untuk memindai area terpilih.':'Klik empat sudut atau muat file ROI untuk mulai.'):!ids.length?'Tidak ada slot terdeteksi di area ini.':'Hijau = kosong · Merah = terisi · Biru = ROI')
 controls()
}
function inside(poly,x,y){
 let hit=false
 for(let i=0,j=3;i<4;j=i++){
 const [a,b]=poly[j],[u,v]=poly[i]
 if(Math.abs((x-a)*(v-b)-(y-b)*(u-a))<1e-10&&(x-a)*(x-u)<=0&&(y-b)*(y-v)<=0)return true
 if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)hit=!hit
 }
 return hit
}
function valid(poly){
 if(!Array.isArray(poly)||poly.length!==4||!poly.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1)))return false
 const cross=poly.map(([x,y],i)=>{const [a,b]=poly[(i+1)%4],[u,v]=poly[(i+2)%4];return (a-x)*(v-y)-(b-y)*(u-x)})
 return cross.every(k=>k>1e-6)||cross.every(k=>k< -1e-6)
}
function cancelDraw(){points=[];drawing=false;controls()}
function syncROI(){
 if(pre&&JSON.stringify(roi)!==lastArea){
 if(!live&&batch[index])batch[index].data=null
 if(!roi.length){next=0;$('clock').textContent=''}
 blank()
 }
 if(!live&&batch[index])batch[index].roi=roi
 if(live)showResult=true
 render();paint();tabs()
}
$('mark').onclick=()=>{drawing=!drawing;points=[];syncROI()}
$('undo').onclick=()=>{if(points.length)points.pop();else roi.pop();syncROI()}
$('clear').onclick=()=>{roi=[];cancelDraw();syncROI()}
$('saveROI').onclick=()=>{
 const link=document.createElement('a');link.download='EL-PARKIR-ROI.json'
 link.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({ratio:frame.width/frame.height,rois:roi}));link.click()
}
$('loadROI').onclick=()=>$('roiFile').click()
$('roiFile').onchange=async e=>{
 const id=version,file=e.target.files[0];e.target.value='';if(!file)return
 try{
 const data=JSON.parse(await file.text())
 if(version!==id)return
 if(!Number.isFinite(data.ratio)||Math.abs(data.ratio-frame.width/frame.height)>.015||!Array.isArray(data.rois)||!data.rois.length||!data.rois.every(valid))throw Error()
 roi=data.rois;cancelDraw();syncROI()
 }catch{say('Periksa file ROI dan rasio gambar.')}
}
function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height].map(x=>Math.max(0,Math.min(1,x)))}
canvas.onclick=e=>{
 if(busy||!current||canvas.hidden)return
 drawing=true;points.push(point(e))
 if(points.length===4){
 if(!valid(points)){points.pop();paint();$('help').textContent='Titik belum membentuk segi empat. Urungkan atau klik sudut keempat mengelilingi area.';return}
 roi.push(points);points=[]
 }
 syncROI()
}
for(const k of ['mask','boxes','scores'])$(k).onchange=()=>{if(live&&hasResult){showResult=true;render()}paint()}
function values(){
 $('cv').textContent=Number($('conf').value).toFixed(2)
 $('iv').textContent=Number($('iou').value).toFixed(2)
}
$('conf').oninput=$('iou').oninput=values
function settings(){values();opts={conf:+$('conf').value,iou:+$('iou').value}}
$('apply').onclick=()=>{if(busy)return;settings();cancelDraw()
 if(pre&&hasImage){for(const e of batch)e.data=null;blank();if(roi.length)scan(true)}
 else if(live&&video.srcObject)scan()
 else if(batch.length){for(let b of batch){b.data=null;b.error=false}loadPhoto(0)}
 else say('Pengaturan siap digunakan.')
}
$('reset').onclick=()=>{$('conf').value=.35;$('iou').value=.5;$('apply').click()}
async function loadPhoto(i,cached=false){
 index=i;let entry=batch[i],id=++version
 cancelDraw();busy=true;current=null;hasResult=hasImage=false;roi=entry.roi||[];summary();tabs();render()
 try{
 const im=await createImageBitmap(entry.file)
 if(id!==version){im.close();return}
 capture(im,im.width,im.height);im.close()
 canvas.width=frame.width;canvas.height=frame.height;canvas.getContext('2d').drawImage(frame,0,0)
 busy=false
 if(cached&&entry.data){captured=entry.when;busy=true;finish(id,entry.data,true)}
 else if(pre)blank()
 else scan()
 }catch(e){if(id===version)finish(id,null,cached)}
}
function finish(id,data,cached=false){
 if(version!==id||!busy)return
 clearTimeout(timeout);busy=false
 if(data&&pre&&!cached)data=remap(data,transform)
 lastArea=JSON.stringify(roi)
 if(!live)Object.assign(batch[index],{data,error:!data,when:captured})
 if(data){current=data;hasResult=true;paint();$('time').textContent='Dipindai '+captured.toLocaleTimeString('id-ID',{hour12:false})}
 else say('Pemindaian gagal. Coba lagi dengan gambar lain.')
 if(!pre&&!live&&!cached&&index+1<batch.length)return loadPhoto(index+1)
 render();tabs()
}
async function openCamera(){
 if(busy)return
 const id=++version;busy=true;render();say('Menunggu izin kamera…')
 try{
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:1280}},audio:false})
 if(version!==id){stream.getTracks().forEach(t=>t.stop());return}
 video.srcObject=stream;render()
 stream.getVideoTracks()[0].onended=()=>{if(video.srcObject===stream){mode(true);say('Kamera terputus. Aktifkan kembali kamera.')}}
 await video.play()
 if(version===id){busy=false;next=Date.now();scan()}
 }catch(e){if(version===id){mode(true);say('Kamera tidak dapat dibuka. Periksa izin kamera dan gunakan HTTPS atau localhost.')}}
}
function tick(){
 if(!next)return
 const secs=Math.max(0,Math.ceil((next-Date.now())/1000))
 $('clock').textContent=busy?'Memindai…':'Pindai lagi '+String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')
 if(!secs&&!points.length)scan()
}
setInterval(tick,1000);document.addEventListener('visibilitychange',tick)
$('photo').onclick=()=>{if(live)mode(false);$('file').click()}
$('camera').onclick=()=>{if(!live)mode(true);settings();if(!video.srcObject)openCamera();else{showResult=false;render()}}
$('action').onclick=()=>live?openCamera():$('file').click()
$('replace').onclick=()=>$('file').click()
$('file').onchange=e=>{
 const files=Array.from(e.target.files);if(!files.length)return
 e.target.value='';mode(false);settings();batch=files.map(file=>({file,roi:[]}));loadPhoto(0)
}
$('stop').onclick=()=>mode(true)
$('toggle').onclick=()=>{showResult=!showResult;render()}
$('refresh').onclick=scan
$('download').onclick=()=>{const a=document.createElement('a');a.href=canvas.toDataURL();a.download=live?'EL-PARKIR.png':'hasil_'+batch[index].file.name+'.png';a.click()}
window.addEventListener('pagehide',()=>mode(live))
mode(false)
if(typeof connectStreamlit==='function')connectStreamlit()
