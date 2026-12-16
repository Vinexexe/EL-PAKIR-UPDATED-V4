let pending
function send(type,fields){
 parent.postMessage({isStreamlitMessage:true,type:'streamlit:'+type,...fields},location.origin)
}
function connectStreamlit(){
 addEventListener('message',e=>{
 if(e.source!==parent||e.data.type!=='streamlit:render')return
 const reply=e.data.args.reply
 if(reply&&pending&&reply.token===pending.token){finish(pending.id,reply.result);pending=null}
 })
 send('componentReady',{apiVersion:1})
 new ResizeObserver(()=>send('setFrameHeight',{height:document.querySelector('main').offsetHeight+6})).observe(document.querySelector('main'))
}
async function analyze(im,id,opts){
 const token=crypto.randomUUID()
 pending={id,token}
 send('setComponentValue',{dataType:'json',value:{token,...opts,image:im.toDataURL('image/jpeg',.95).split(',')[1]}})
}
