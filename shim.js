// Conecta el app con Supabase: inicio de sesión, base de datos, fotos y descarga.
(()=>{
const C=window.APP_CONFIG,sb=supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY);
window.blobUrl=id=>C.SUPABASE_URL+'/storage/v1/object/public/evidencias/'+id;
function login(){return new Promise(res=>{
 const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;background:rgba(20,22,40,.55);padding:16px';
 o.innerHTML='<div class="card" style="width:100%;max-width:360px"><h3 style="margin:0 0 8px">Action Tracker · Alicorp</h3><div class="form"><div class="full"><input id="lg-n" placeholder="Nombre y apellido (solo para crear cuenta)"></div><div class="full"><input id="lg-e" type="email" placeholder="Correo"></div><div class="full"><input id="lg-p" type="password" placeholder="Contraseña (mínimo 6)"></div><div class="full row"><button class="p" id="lg-in">Entrar</button><button id="lg-up">Crear cuenta</button></div><div class="full meta" id="lg-m"></div></div></div>';
 document.body.append(o);const g=i=>o.querySelector('#'+i),msg=t=>{g('lg-m').textContent=t},cred=()=>({email:g('lg-e').value.trim(),password:g('lg-p').value});
 g('lg-in').onclick=async()=>{const{error}=await sb.auth.signInWithPassword(cred());if(error)return msg('No se pudo entrar: '+error.message);o.remove();res()};
 g('lg-up').onclick=async()=>{const n=g('lg-n').value.trim();if(!n)return msg('Escribe tu nombre.');const{data,error}=await sb.auth.signUp({...cred(),options:{data:{name:n}}});if(error)return msg(error.message);if(!data.session)return msg('Revisa tu correo para confirmar la cuenta y luego pulsa Entrar.');o.remove();res()}})}
const ready=(async()=>{let{data}=await sb.auth.getSession();if(!data.session)await login();return(await sb.auth.getSession()).data.session})();
ready.then(()=>{const add=()=>{const b=document.createElement('button');b.className='s';b.textContent='Salir';b.onclick=async()=>{await sb.auth.signOut();location.reload()};document.querySelector('header').append(b)};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',add):add()});
const user={
 me:async()=>{const u=(await ready).user,{data}=await sb.from('profiles').select('name').eq('id',u.id).maybeSingle();return{id:u.id,name:(data&&data.name)||(u.user_metadata&&u.user_metadata.name)||u.email}},
 profiles:async ids=>{ids=[].concat(ids);const o={};if(!ids.length)return o;const{data}=await sb.from('profiles').select('id,name').in('id',ids);(data||[]).forEach(p=>o[p.id]={id:p.id,name:p.name});return o},
 search:async q=>{q=q.replace(/[%,()]/g,' ').trim();const{data}=await sb.from('profiles').select('id,name').or(`name.ilike.%${q}%,email.ilike.%${q}%`).limit(6);return data||[]}};
const db={
 collection:n=>({
  onSnapshot:(cb,err)=>{let stop=false,tm;const load=async()=>{const{data,error}=await sb.from(n).select('id,data');if(error)return err&&err({message:error.message});if(!stop)cb({docs:data.map(r=>({id:r.id,data:()=>r.data}))})};load();
   const ch=sb.channel('rt-'+n).on('postgres_changes',{event:'*',schema:'public',table:n},()=>{clearTimeout(tm);tm=setTimeout(load,300)}).subscribe();return()=>{stop=true;sb.removeChannel(ch)}},
  add:async d=>{const id=crypto.randomUUID(),{error}=await sb.from(n).insert({id,data:d});if(error)throw error;return{id}}}),
 doc:p=>{const[n,id]=p.split('/');return{
  set:async d=>{const{error}=await sb.from(n).upsert({id,data:d,updated_at:new Date().toISOString()});if(error)throw error},
  delete:async()=>{const{error}=await sb.from(n).delete().eq('id',id);if(error)throw error}}}};
const assets={upload:async blob=>{const id=crypto.randomUUID()+'.jpg',{error}=await sb.storage.from('evidencias').upload(id,blob,{contentType:'image/jpeg'});if(error)throw error;return{id}}};
const downloads={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();return{status:'saved'}}};
window.claude={use:async n=>({user,db,assets,downloads}[n]||null)};
})();
