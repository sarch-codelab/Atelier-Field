import React, { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Aperture, ArrowLeftRight, ArrowUpRight, Camera, Check, ChevronDown, CircleHelp, ChevronRight, Clapperboard, Globe, LayoutDashboard, LogOut, UserRound, Expand, Eye, FlipHorizontal, Grid2X2, Info, Link2, LockKeyhole, Mic, MicOff, Monitor, MoreHorizontal, Radio, Settings2, Signal, Smartphone, Sparkles, Video, VideoOff, Wifi, X, Zap, ZoomIn, RotateCcw } from 'lucide-react';
import './style.css';
import './dashboard.css';
import './field-shell.css';
import { createAtelierLink, parsePairingHash } from './atelier.js';
import Landing from './Landing.jsx';
import Studio from './Studio.jsx';
import Docs from './Docs.jsx';
import Auth from './Auth.jsx';
import Dashboard from './Dashboard.jsx';
import AuthCallback from './AuthCallback.jsx';
import NotFound from './NotFound.jsx';
import FieldTour, { rememberTour, shouldShowTour } from './FieldTour.jsx';
import AccountConnect from './AccountConnect.jsx';
import { clearAccount, isSecureSignal, readAccount, studioFromRelay, studioInfo } from './account.js';
import { applySeo } from './seo.js';
import { clearInfiniHonSession, readInfiniHonSession } from './infinihon.js';
import { createRemoteControl } from './remote.js';

function App(){
 const [cameraOn,setCameraOn]=useState(false), [micOn,setMicOn]=useState(false), [facing,setFacing]=useState('environment'), [grid,setGrid]=useState(false), [orientation,setOrientation]=useState('horizontal'), [modal,setModal]=useState(''), [zoom,setZoom]=useState(1), [error,setError]=useState(''), [quality,setQuality]=useState('1080p'), [address,setAddress]=useState('');
 const video=useRef(null), stream=useRef(null), stage=useRef(null);
 const [expanded,setExpanded]=useState(false);
 const [frontOn,setFrontOn]=useState(false), [frontBusy,setFrontBusy]=useState(false);
 const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const frontStream=useRef(null),frontVideo=useRef(null),frontRequest=useRef(0),zoomTarget=useRef(null),zoomRunning=useRef(false),zoomGeneration=useRef(0);
 const stopFront=()=>{frontRequest.current++;frontStream.current?.getTracks().forEach(t=>t.stop());frontStream.current=null;setFrontOn(false);setFrontBusy(false)};
 const toggleFront=async()=>{if(frontOn||frontBusy){stopFront();return}if(!stream.current){setError('Activa primero la cámara principal.');return}if(facing==='user'){setError('La cámara frontal ya está en la vista principal. Cambia a la cámara trasera para usar el recuadro.');return}if(isIOS){setError('En iPhone y iPad no podemos garantizar dos cámaras simultáneas desde esta web. Usa el botón de cambiar cámara para alternar sin perder la vista.');return}const current=stream.current,request=++frontRequest.current;setFrontBusy(true);try{const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:'user'},width:{ideal:640},height:{ideal:480}},audio:false});if(request!==frontRequest.current||stream.current!==current){next.getTracks().forEach(t=>t.stop());return}frontStream.current=next;next.getVideoTracks()[0]?.addEventListener('ended',()=>{if(frontStream.current===next){stopFront();setError('La cámara frontal dejó de estar disponible.')}});setFrontOn(true)}catch{if(request===frontRequest.current)setError('No se pudo activar la cámara frontal junto a la principal. Tu dispositivo o navegador podría no admitir ambas cámaras a la vez.')}finally{if(request===frontRequest.current)setFrontBusy(false)}};
 useEffect(()=>{if(frontOn&&frontVideo.current)frontVideo.current.srcObject=frontStream.current},[frontOn]);
 // Cada vez que cambia la cámara o el micrófono, el enlace reemplaza las pistas
 // y pide renegociación solo si hace falta (alta, baja o cambio de dispositivo).
 const [audioRevision,setAudioRevision]=useState(0);
 useEffect(()=>{atelier.current?.setStream(stream.current)},[cameraOn,audioRevision,micOn]);
 const [audioDevices,setAudioDevices]=useState([]), [audioId,setAudioId]=useState(''), [audioBusy,setAudioBusy]=useState(false);
 const [level,setLevel]=useState(0), [meterStatus,setMeterStatus]=useState('inactivo'), [wakeEnabled,setWakeEnabled]=useState(false), [wakeStatus,setWakeStatus]=useState('inactivo'), [cameraCaps,setCameraCaps]=useState({});
 const [cameraInfo,setCameraInfo]=useState(null), [zoomCaps,setZoomCaps]=useState(null), [torchAvailable,setTorchAvailable]=useState(false), [torchOn,setTorchOn]=useState(false);
 const [network,setNetwork]=useState(()=>({online:navigator.onLine,type:navigator.connection?.effectiveType}));
 const [link,setLink]=useState(null);
 useEffect(()=>{navigator.getBattery?.().then(battery=>{const push=()=>atelier.current?.setBattery(Math.round(battery.level*100));push();battery.addEventListener('levelchange',push)}).catch(()=>{})},[]);
 const [pairing,setPairing]=useState(null);
 const [tourOpen,setTourOpen]=useState(()=>shouldShowTour(!!parsePairingHash(location.href), !!createAtelierLink().hasStoredSession()));
 const closeTour=()=>{rememberTour();setTourOpen(false)};
 const [manualCode,setManualCode]=useState('');
 const [manualWs,setManualWs]=useState('');
 const [pairingError,setPairingError]=useState('');
 const [account,setAccount]=useState(()=>readAccount());
 // Cuenta de InfiniHon: la misma que abre Studio. Con ella el relay encuentra
 // la PC sin QR ni código.
 const [oidcAccount]=useState(()=>readInfiniHonSession());
 // Control remoto del estudio por cuenta: grabar, escenas y tanda desde el
 // teléfono, sin estar delante de la PC.
 const [remote,setRemote]=useState({status:'desconectado',state:{}});
 const remoteCtl=useRef(null);
 const profile=oidcAccount?.profile||null;
 const accountEmail=profile?.email||account?.account?.email||'';
 const accountName=profile?.name||account?.account?.name||'';
 // Cerrar sesión borra la cuenta de InfiniHon y cualquier sesión vieja que
 // haya quedado guardada, para no dejar una sesión colgada.
 const signOut=()=>{clearAccount();clearInfiniHonSession();setAccount(null)};
 const [accountBusy,setAccountBusy]=useState(false);
 const atelier=useRef(null);
 if(!atelier.current) atelier.current=createAtelierLink({log:(kind,text)=>console.log('[atelier]',kind,text)});
 useEffect(()=>atelier.current.subscribe(setLink),[]);
 useEffect(()=>{const found=parsePairingHash(location.href);if(found){setPairing(found);atelier.current?.usePairing(found)}else if(atelier.current?.hasStoredSession()){atelier.current?.resume()}},[]);

 useEffect(()=>{const update=()=>{setNetwork({online:navigator.onLine,type:navigator.connection?.effectiveType});if(navigator.onLine)atelier.current?.onNetworkBack()};const visibility=()=>{if(document.visibilityState==='visible')atelier.current?.resumeFromSuspend();else atelier.current?.suspend()};window.addEventListener('online',update);window.addEventListener('offline',update);navigator.connection?.addEventListener('change',update);document.addEventListener('visibilitychange',visibility);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);navigator.connection?.removeEventListener('change',update);document.removeEventListener('visibilitychange',visibility)}},[]);

 useEffect(()=>{const track=stream.current?.getAudioTracks()[0];if(!cameraOn||!micOn||!track){setLevel(0);setMeterStatus(!cameraOn?'inactivo':!track?'sin micrófono':'silenciado');return}let context, frame, active=true;try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)throw new Error();context=new AudioContext();const analyser=context.createAnalyser();analyser.fftSize=1024;const source=context.createMediaStreamSource(new MediaStream([track]));source.connect(analyser);const samples=new Uint8Array(analyser.fftSize);const draw=()=>{if(!active)return;analyser.getByteTimeDomainData(samples);let sum=0;for(const sample of samples){const v=(sample-128)/128;sum+=v*v}const rms=Math.sqrt(sum/samples.length);const db=20*Math.log10(Math.max(rms,0.00001));setLevel(Math.max(0,Math.min(100,(db+60)/60*100)));frame=requestAnimationFrame(draw)};context.resume().then(()=>{if(active&&context.state==='running'){setMeterStatus('activo');draw()}else if(active)setMeterStatus('no disponible')}).catch(()=>active&&setMeterStatus('no disponible'))}catch{setMeterStatus('no disponible')}return()=>{active=false;cancelAnimationFrame(frame);context?.close().catch(()=>{})}},[cameraOn,micOn,audioId,audioRevision]);
 useEffect(()=>{if(!wakeEnabled||!cameraOn){setWakeStatus('inactivo');return}let lock,active=true;const request=async()=>{if(!navigator.wakeLock){setWakeStatus('no compatible');return}if(document.visibilityState!=='visible')return;try{const acquired=await navigator.wakeLock.request('screen');if(!active){acquired.release();return}lock=acquired;setWakeStatus('activo');acquired.addEventListener('release',()=>{if(active)setWakeStatus('pausado')})}catch{if(active)setWakeStatus('no disponible')}};const visible=()=>{if(document.visibilityState==='visible'&&(!lock||lock.released))request()};request();document.addEventListener('visibilitychange',visible);return()=>{active=false;document.removeEventListener('visibilitychange',visible);lock?.release().catch(()=>{})}},[wakeEnabled,cameraOn]);
 const applyCameraControl=async(key,value,mode)=>{const track=stream.current?.getVideoTracks()[0];if(!track)return;try{const advanced={};if(mode)advanced[mode]='manual';advanced[key]=Number(value);await track.applyConstraints({advanced:[advanced]});setCameraInfo({...track.getSettings()})}catch{setError('El dispositivo no permitió cambiar este ajuste.')}};
 const autoCameraControl=async(mode)=>{const track=stream.current?.getVideoTracks()[0];if(!track)return;try{await track.applyConstraints({advanced:[{[mode]:'continuous'}]});setCameraInfo({...track.getSettings()})}catch{setError('El modo automático no está disponible en esta cámara.')}};
 const toggleFullscreen=async()=>{
  if(expanded){if(document.fullscreenElement){try{await document.exitFullscreen()}catch{}} setExpanded(false);return}
  setExpanded(true);
  if(stage.current?.requestFullscreen){try{await stage.current.requestFullscreen()}catch{/* iOS and embedded browsers use the full-window fallback. */}}
 };
 useEffect(()=>{if(!expanded)return; const previous=document.body.style.overflow;document.body.style.overflow='hidden'; const onKey=e=>{if(e.key==='Escape')setExpanded(false)}; const onChange=()=>{if(!document.fullscreenElement)setExpanded(false)}; window.addEventListener('keydown',onKey);document.addEventListener('fullscreenchange',onChange);return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',onKey);document.removeEventListener('fullscreenchange',onChange)}},[expanded]);
 const refreshAudioDevices=async()=>{try{const devices=await navigator.mediaDevices.enumerateDevices();setAudioDevices(devices.filter(d=>d.kind==='audioinput'))}catch{setAudioDevices([])}};
 useEffect(()=>{const media=navigator.mediaDevices;if(!media)return;const onChange=()=>refreshAudioDevices();media.addEventListener?.('devicechange',onChange);return()=>media.removeEventListener?.('devicechange',onChange)},[]);
 const selectMicrophone=async(id)=>{if(!stream.current||audioBusy)return;setAudioBusy(true);const activeStream=stream.current;let next;try{next=await navigator.mediaDevices.getUserMedia({audio:id?{deviceId:{exact:id}}:true,video:false});const track=next.getAudioTracks()[0];if(!track)throw new Error('Sin micrófono');if(stream.current!==activeStream){next.getTracks().forEach(t=>t.stop());return}const old=stream.current.getAudioTracks();track.enabled=micOn;stream.current.addTrack(track);old.forEach(t=>{stream.current.removeTrack(t);t.stop()});setAudioId(track.getSettings().deviceId || id);setAudioRevision(v=>v+1);await refreshAudioDevices();atelier.current?.requestRestart('cambio de micrófono')}catch{next?.getTracks().forEach(t=>t.stop());setError('No se pudo activar ese micrófono. Comprueba que esté conectado y que el navegador tenga permiso.')}finally{setAudioBusy(false)}};
 const stop=()=>{stopFront();zoomGeneration.current++;zoomTarget.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setCameraOn(false);setMicOn(false);setCameraInfo(null);setCameraCaps({});setZoomCaps(null);setTorchAvailable(false);setTorchOn(false);setAudioDevices([]);setAudioId('');atelier.current?.setStream(null)};
 const start=async(face=facing)=>{stopFront();zoomGeneration.current++;zoomTarget.current=null;if(!navigator.mediaDevices?.getUserMedia){setError('La cámara requiere una conexión HTTPS y un navegador compatible. Abre el sitio en Safari y revisa sus permisos.');return}try {setError(''); const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:face},width:{ideal:quality==='720p'?1280:1920},height:{ideal:quality==='720p'?720:1080},frameRate:{ideal:30,max:30}},audio:true}).catch(()=>navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:face},frameRate:{ideal:30,max:30}},audio:false})); stream.current?.getTracks().forEach(t=>t.stop());stream.current=next;if(video.current)video.current.srcObject=next;const track=next.getVideoTracks()[0];const settings=track.getSettings();const caps=track.getCapabilities?.() || {};setCameraInfo(settings);setCameraCaps(caps);track.addEventListener('ended',()=>{if(stream.current?.getVideoTracks()[0]===track){stop();setError('La cámara se desconectó. Vuelve a activarla.')}});setZoomCaps(caps.zoom || null);setZoom(settings.zoom || caps.zoom?.min || 1);setTorchAvailable(!!caps.torch);setTorchOn(false);setCameraOn(true);setFacing(settings.facingMode || face);setMicOn(next.getAudioTracks().length>0);setAudioId(next.getAudioTracks()[0]?.getSettings().deviceId || '');setAudioRevision(v=>v+1);refreshAudioDevices(); } catch(e){setError('No pudimos acceder a la cámara. Revisa los permisos de tu navegador e inténtalo de nuevo.');}};
 useEffect(()=>{if(!cameraOn||!video.current||!stream.current)return;const element=video.current;element.srcObject=stream.current;element.play().catch(()=>setError('Safari no pudo iniciar la vista de cámara. Comprueba los permisos y vuelve a activarla.'))},[cameraOn,facing]);
 useEffect(()=>()=>{frontRequest.current++;zoomGeneration.current++;frontStream.current?.getTracks().forEach(t=>t.stop());stream.current?.getTracks().forEach(t=>t.stop())},[]);
 const toggleMic=()=>{if(!stream.current){setError('Activa la cámara para acceder al micrófono.');return} const tracks=stream.current.getAudioTracks(); if(!tracks.length){setError('No hay un micrófono disponible. Revisa los permisos del navegador.');return} tracks.forEach(t=>t.enabled=!micOn);setMicOn(!micOn)};
 const switchCamera=()=>{let next=facing==='environment'?'user':'environment';if(cameraOn){stop();start(next).then(()=>atelier.current?.requestRestart('cambio de cámara'))}else setFacing(next)};
 const zoomTo=value=>{const track=stream.current?.getVideoTracks()[0];if(!track||!zoomCaps)return;setZoom(value);zoomTarget.current=value;if(zoomRunning.current)return;zoomRunning.current=true;const generation=zoomGeneration.current;const step=zoomCaps.step||0.1;const animate=async()=>{try{let current=track.getSettings().zoom ?? zoomCaps.min;while(generation===zoomGeneration.current && track.readyState==='live' && zoomTarget.current!==null){const target=zoomTarget.current;const delta=target-current;if(Math.abs(delta)<step/2)break;const increment=Math.max(step,Math.floor((zoomCaps.max-zoomCaps.min)/25/step)*step);let next=current+Math.sign(delta)*Math.min(Math.abs(delta),increment);next=Math.min(zoomCaps.max,Math.max(zoomCaps.min,zoomCaps.min+Math.round((next-zoomCaps.min)/step)*step));if(Math.abs(next-current)<step/2)break;await track.applyConstraints({advanced:[{zoom:next}]});const actual=track.getSettings().zoom ?? next;if(Math.abs(actual-current)<step/2)throw new Error('zoom no disponible');current=actual;await new Promise(resolve=>setTimeout(resolve,50))}}catch{if(generation===zoomGeneration.current)setError('No se pudo cambiar el zoom en este dispositivo.')}finally{zoomRunning.current=false;if(generation!==zoomGeneration.current && zoomTarget.current!==null)zoomTo(zoomTarget.current)}};animate()};
 const toggleTorch=async()=>{const track=stream.current?.getVideoTracks()[0];if(!track||!torchAvailable)return;try{await track.applyConstraints({advanced:[{torch:!torchOn}]});setTorchOn(!torchOn)}catch{setError('No se pudo cambiar la linterna en este dispositivo.')}};
 const connectWithAccount=async()=>{
  const oidcSession=oidcAccount||readInfiniHonSession();
  const session=account||readAccount();
  if(!oidcSession&&!session){setModal('connect');return}
  setAccountBusy(true);setError('');
  try{
   // Con cuenta de InfiniHon el relay resuelve la sala del Studio: no hay
   // código ni QR que copiar. Field no pide correo ni contraseña; si aparece
   // una sesión vieja guardada, se consulta con ella y listo.
   const studio=oidcSession
    ? await studioFromRelay({token:oidcSession.accessToken})
    : await studioInfo(session);
   if(!studio.ok){setError(studio.error||'No se pudo consultar tu cuenta.');return}
   if(!studio.online){setError('Tu Atelier Studio no está conectado. Abrí Studio, iniciá sesión con la misma cuenta y volvé a intentar.');return}
   if(location.protocol==='https:'&&!isSecureSignal(studio.ws)){setError('El servicio de Atelier no usa WSS: este navegador bloqueará la conexión.');return}
   const ok=oidcSession
    ? atelier.current?.connectAccount({ws:studio.ws,token:oidcSession.accessToken,accountId:oidcSession.profile.id,label:studio.account?.email||oidcSession.profile.email})
    : atelier.current?.connectAccount({ws:studio.ws,token:session.token,accountId:session.account.id,label:studio.account?.name||session.account.name||session.account.email});
   if(!ok)setError('No se pudo iniciar la conexión por cuenta.');
   else setModal('');
  }finally{setAccountBusy(false)}
 };
 const connectPanel=<><div className="modal-icon"><Link2 size={22}/></div><div className="eyebrow">ATELIER STUDIO + FIELD</div><h2>Conecta tu estudio</h2><AccountConnect account={account} oidc={oidcAccount} busy={accountBusy} onLogin={setAccount} onConnect={connectWithAccount}/>{pairing?<><p>El QR de Atelier ya está cargado{pairing.label?` para «${pairing.label}»`:''}. Confirma para enviar tu cámara al estudio.</p><label>Servicio de Atelier</label><input value={pairing.ws} readOnly/><label>Código</label><input value={pairing.code.replace(/(.{4})/g,'$1-').replace(/-$/,'')} readOnly/><button className="modal-button" onClick={()=>{const ok=atelier.current?.connectWith(pairing);if(!ok)setPairingError('No se pudo iniciar la conexión.');else setModal('')}}>Conectar ahora</button><div className="modal-tip"><Wifi size={16}/> La vinculación es de un solo uso: si vence, pide otro código en Atelier.</div></>:<><p>Escanea el QR que muestra Atelier o escribe el código de 8 caracteres y la dirección del servicio.</p><label>Código de Atelier</label><input value={manualCode} onChange={e=>setManualCode(e.target.value)} placeholder="ABCD-EFGH" autoCapitalize="characters" autoCorrect="off" spellCheck={false}/><label>Servicio de señalización</label><input value={manualWs} onChange={e=>setManualWs(e.target.value)} placeholder="wss://senales.midominio.com/signal" autoCapitalize="none" autoCorrect="off" spellCheck={false}/><button className="modal-button" onClick={()=>{const ok=atelier.current?.pairWithCode(manualCode,manualWs);if(!ok)setPairingError('Revisa el código (8 caracteres) y la dirección wss://.');else setModal('')}}>Conectar con código</button><div className="modal-tip"><Wifi size={16}/> La dirección wss:// viene en el QR. Fuera de la red local también hace falta TURN.</div></>}{pairingError&&<div className="modal-tip error"><Info size={16}/> {pairingError}</div>}{link?.lastError&&<div className="modal-tip error"><Info size={16}/> {link.lastError.message}</div>}<button className="modal-button secondary" onClick={()=>setModal('')}>Cerrar</button></>;
 // Abre el panel y, si hace falta, entra a la sala de control de la cuenta.
 const openRemote=async()=>{
  setModal('remote');
  if(remoteCtl.current) return;
  const oidc=oidcAccount||readInfiniHonSession();
  if(!oidc){setError('Iniciá sesión con tu cuenta para controlar el estudio.');return}
  setRemote({status:'conectando',state:{}});
  try{
   const studio=await studioFromRelay({token:oidc.accessToken});
   if(!studio.ok){setError(studio.error||'No se pudo consultar tu cuenta.');return}
   if(!studio.ws){setError('El servicio de Atelier no respondió.');return}
   if(!studio.remoteOnline){
    setRemote({status:'apagado',state:{}});
    setError('El control remoto del estudio no está encendido. Se prende solo al iniciar sesión en Studio; revisá Ajustes → Proyecto.');
    return;
   }
   const ctl=createRemoteControl({wsUrl:studio.ws,token:oidc.accessToken,onError:(text)=>setError(text)});
   remoteCtl.current=ctl;
   ctl.subscribe(setRemote);
  }catch{setError('No se pudo abrir el control remoto.')}
 };
 const remoteState=remote.state||{};
 const remoteCmd=(...cmd)=>remoteCtl.current?.command(...cmd);
 const remoteReady=remote.status==='conectado';
 const remotePanel=<><div className="modal-icon"><Radio size={22}/></div><div className="eyebrow">ATELIER STUDIO</div><h2>Control remoto</h2><p>{remoteReady?'Conectado a tu estudio con tu cuenta.':remote.status==='apagado'?'El control remoto del estudio no está encendido.':'Conectando con tu estudio…'}</p><div className="atelier-live"><div className="atelier-live-row"><span>PROGRAMA</span><strong>{remoteState.recording?'GRABANDO':remoteState.streaming?'AL AIRE':'DETENIDO'}</strong></div><div className="atelier-live-row"><span>TANDA</span><strong>{remoteState.adOnAir?'EN TANDA':'—'}</strong></div><div className="atelier-live-row"><span>ESCENA</span><strong>{(remoteState.scenes||[]).find(scene=>scene.onAir)?.name||'—'}</strong></div></div><button className="modal-button" onClick={()=>remoteCmd(remoteState.recording?'record-stop':'record-start')} disabled={!remoteReady}>{remoteState.recording?'Detener grabación':'Empezar a grabar'}</button><label>ESCENAS</label><div className="options">{(remoteState.scenes||[]).map(scene=><button key={scene.id} className={scene.onAir?'selected':''} onClick={()=>remoteCmd('scene',scene.id)} disabled={!remoteReady}>{scene.name}</button>)}</div><button className="modal-button secondary" onClick={()=>remoteCmd('ad-toggle')} disabled={!remoteReady}>{remoteState.adOnAir?'Detener tanda':'Tanda publicitaria'}</button><button className="modal-button secondary" onClick={()=>remoteCmd('stream-stop')} disabled={!remoteReady}>Detener transmisión</button><div className="modal-tip"><Info size={16}/> Los comandos viajan por tu cuenta y los ejecuta Atelier Studio en la PC.</div></>;
 return <div className="app dash field-app">
  <aside className="dash-side">
   <a className="dash-brand" href="/" aria-label="Atelier Graphics, inicio"><img src="/atelier-primary.png" alt="Atelier"/><span>GRAPHICS</span></a>
   <nav className="dash-menu" aria-label="Secciones de Atelier">
    <p>PRINCIPAL</p>
    <a href="/dashboard"><LayoutDashboard size={16}/> Panel del estudio</a>
    <a href="/field" className="active" aria-current="page"><Camera size={16}/> Atelier Field</a>
    <a href="/studio"><Clapperboard size={16}/> Atelier Studio</a>
    <p>CUENTA</p>
    <a href="/auth"><UserRound size={16}/> Acceso y cuenta</a>
    <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer"><Globe size={16}/> InfiniHon Corp. <ArrowUpRight size={12}/></a>
   </nav>
   <div className="dash-side-foot">
    <div className="dash-service">
     <span className={'dash-dot '+(link?.onAir?'online':link?.session?'online':'offline')}/>
     <div><strong>{link?.onAir?'En el aire':link?.session?'Vinculado al estudio':'Sin estudio'}</strong><small>{accountEmail||'Sin cuenta iniciada'}</small></div>
    </div>
    {accountEmail
     ? <button className="dash-signout" type="button" onClick={signOut}><LogOut size={14}/> Cerrar sesión</button>
     : <a className="dash-signout" href="/auth"><UserRound size={14}/> Iniciar sesión</a>}
   </div>
  </aside>
  <div className="dash-body">
  <header className="dash-top">
   <div className="dash-crumbs"><span>ATELIER</span><ChevronRight size={13}/><strong>Atelier Field</strong></div>
   <div className="dash-top-actions">
    <span className={'dash-live'+(link?.onAir?' on':'')}><i/>{link?.onAir?'EN EL AIRE':(link?.state||'SIN CONEXIÓN').toUpperCase()}</span>
    <button className="dash-icon-button" type="button" onClick={()=>setModal('help')} aria-label="Ayuda"><CircleHelp size={15}/></button>
    <span className="dash-updated">{link?.session?(link.detail||(link.label?'Vinculado con '+link.label:'Vinculado al estudio')):'Tu cámara no se está transmitiendo'}</span>
    <span className="dash-avatar" title={accountEmail||'Sin sesión'}>{(accountName||accountEmail||'AF').replace(/@.*/,'').slice(0,2).toUpperCase()}</span>
   </div>
  </header>
  <nav className="dash-mobile-nav" aria-label="Secciones de Atelier"><a href="/dashboard">Panel</a><a href="/field" className="active" aria-current="page">Field</a><a href="/studio">Studio</a><a href="/auth">Cuenta</a></nav>
  <main className="dash-content field-content">
   <div className="dash-title">
    <div><div className="eyebrow"><span/> TU CÁMARA, EN CUALQUIER LUGAR</div><h1>Tu estudio de bolsillo<span>.</span></h1><p>Todo listo para capturar lo que importa.</p></div>
    <div className="dash-title-actions"><span className="dash-chip on">MODO CÁMARA</span></div>
   </div>
  <div className="workspace"><section className="camera-card"><div className="camera-top"><div><span className="section-number">01</span><span className="section-title">VISTA DE CÁMARA</span></div><div className="camera-top-right"><span className="tiny-dot"/> PREVISUALIZACIÓN <button title="Pantalla completa" aria-label="Abrir cámara a pantalla completa" onClick={toggleFullscreen}><Expand size={16}/></button></div></div>
   <div data-tour="camera" className={'viewfinder '+(orientation==='vertical'?'portrait ':'')+(expanded?'expanded':'')} ref={stage}>
    <div className="camera-image" style={{backgroundImage:"url('/atelier-architecture.png')"}}/>{cameraOn&&<video ref={video} autoPlay muted playsInline className={facing==='user'?'mirrored':''}/>}
    <div className="view-shade"/><div className="view-top"><div className="preview-badge"><span/> {cameraOn?'CÁMARA ACTIVA':'VISTA PREVIA'}</div><div className="view-top-actions"><div className="view-meta"><span title={network.online?"Conexión de red del dispositivo; no indica intensidad de señal":"Sin conexión de red"}><Wifi size={14}/> {network.online?(network.type?.toUpperCase() || "EN LÍNEA"):"SIN RED"}</span></div>{expanded&&<button className="exit-fullscreen" onClick={toggleFullscreen} aria-label="Salir de pantalla completa"><X size={18}/> Salir</button>}</div></div>
    {expanded&&error&&<div className="fullscreen-error" role="alert"><span>{error}</span><button onClick={()=>setError('')} aria-label="Cerrar aviso"><X size={18}/></button></div>}
    {frontOn&&<div className="front-preview"><video ref={frontVideo} autoPlay muted playsInline/><span>FRONTAL</span></div>}
    {grid&&<div className="grid-overlay"><i/><i/><i/><i/></div>}
    {!cameraOn&&<div className="demo-label"><span>CÁMARA DESACTIVADA</span><p>Activa tu cámara para ver tu entorno</p><button onClick={()=>start()}><Camera size={15}/> Activar cámara</button></div>}
    <div className="view-side"><button onClick={switchCamera} title="Cambiar cámara"><FlipHorizontal size={19}/></button><button className={grid?'active':''} onClick={()=>setGrid(!grid)} title="Cuadrícula"><Grid2X2 size={18}/></button>{cameraOn&&<button onClick={toggleMic} title={micOn?"Silenciar micrófono":"Activar micrófono"} aria-label={micOn?"Silenciar micrófono":"Activar micrófono"}>{micOn?<Mic size={18}/>:<MicOff size={18}/>}</button>}{torchAvailable&&<button className={torchOn?"active":""} onClick={toggleTorch} title="Linterna" aria-label="Alternar linterna"><Zap size={18}/></button>}<button onClick={toggleFront} className={frontOn?"active":""} title={frontOn?"Ocultar cámara frontal":"Mostrar cámara frontal"} aria-label={frontOn?"Ocultar cámara frontal":"Mostrar cámara frontal"} aria-pressed={frontOn}><Camera size={18}/></button></div>
    <div className="view-bottom"><div className="lens"><span className="lens-dot"/> {facing==='environment'?'CÁMARA TRASERA':'CÁMARA FRONTAL'}</div><div className="zoom-control">{zoomCaps&&zoomCaps.max>zoomCaps.min&&<label>ZOOM <input aria-label="Zoom de cámara" type="range" min={zoomCaps.min} max={zoomCaps.max} step={zoomCaps.step || 0.1} value={zoom} onChange={e=>zoomTo(Number(e.target.value))}/> {Number(zoom).toFixed(1)}x</label>}</div><div className="resolution">{cameraInfo?.width&&cameraInfo?.height?`${cameraInfo.width} × ${cameraInfo.height}`:"SIN CÁMARA"}{cameraInfo?.frameRate?` · ${Math.round(cameraInfo.frameRate)} FPS`:""}</div></div>
    {cameraOn&&<div className="on-air-audio" aria-label={`Nivel de micrófono: ${meterStatus}`}><Mic size={14}/><div className="meter-track"><span style={{width:`${level}%`}}/></div><span>{meterStatus==='activo'?'AUDIO':meterStatus.toUpperCase()}</span></div>}
   </div>
   <div className="camera-bottom" data-tour="controls"><div className="camera-note"><span className="note-icon"><Sparkles size={16}/></span><div><strong>Encuentra tu mejor toma</strong><p>La vista previa no se está transmitiendo.</p></div></div><div className="orientation"><span>ORIENTACIÓN</span><div><button className={orientation==='horizontal'?'chosen':''} onClick={()=>setOrientation('horizontal')} title="Horizontal"><Smartphone size={16} className="horizontal-icon"/></button><button className={orientation==='vertical'?'chosen':''} onClick={()=>setOrientation('vertical')} title="Vertical"><Smartphone size={16}/></button></div></div></div>
  </section>
  <aside className="side"><div className="side-heading"><span className="section-number">02</span><span className="section-title">TU TRANSMISIÓN</span><MoreHorizontal size={19}/></div><div className="connection-icon"><Radio size={25}/></div><div className="side-intro" data-tour="connection"><div className={'atelier-state '+(link?.state||'desconectado')+(link?.onAir?' on-air':'')}><span/> {link?.onAir?'EN EL AIRE':(link?.state||'desconectado').toUpperCase()}</div><h2>{link?.session?'Conectado a Atelier':'Conecta con Atelier'}</h2><p>{link?.session?(link.detail||`Vinculado${link.label?' con '+link.label:''}. Esperando la señal del estudio.`):'Tu teléfono es la cámara. Atelier es tu estudio. Conéctalos y empieza a crear.'}</p></div>{link?.session?<div className="atelier-live"><div className="atelier-live-row"><span>ESTADO</span><strong>{link.state}</strong></div><div className="atelier-live-row"><span>SEÑAL</span><strong>{link.phoneStats?`${link.phoneStats.width||'—'}×${link.phoneStats.height||'—'}`:'—'}</strong></div><div className="atelier-live-row"><span>SUBIDA</span><strong>{link.phoneStats?.bitrateKbps!=null?`${Math.round(link.phoneStats.bitrateKbps)} kbps`:'—'}</strong></div><div className="atelier-live-row"><span>FPS</span><strong>{link.phoneStats?.fps!=null?`${link.phoneStats.fps}`:'—'}</strong></div><div className="atelier-live-row"><span>RTT</span><strong>{link.phoneStats?.rttMs!=null?`${Math.round(link.phoneStats.rttMs)} ms`:'—'}</strong></div><div className="atelier-live-row"><span>TALLY</span><strong>{link.onAir?'EN EL AIRE':(link.scene||'fuera de programa')}</strong></div><button className="connect disconnect" onClick={()=>atelier.current?.disconnect('el operador del teléfono cortó')}><X size={18}/> Desconectar de Atelier</button></div>:<button className="connect" onClick={()=>{accountEmail?connectWithAccount():setModal('connect')}} disabled={accountBusy}><Link2 size={18}/> {accountEmail?(accountBusy?'Buscando tu estudio…':'Conectar con mi cuenta'):'Conectar a Atelier'} <span><ArrowUpRight size={15} aria-hidden="true"/></span></button>}<div className="separator"><span>CONFIGURACIÓN RÁPIDA</span></div>
  <div className="setting"><div className="setting-icon"><Video size={18}/></div><div className="setting-text"><strong>Cámara</strong><small>{facing==='environment'?'Trasera':'Frontal'} · {quality}</small></div><button className={'toggle '+(cameraOn?'on':'')} onClick={()=>cameraOn?stop():start()} aria-label="Activar o desactivar cámara"><i/></button></div>
  <div className="setting"><div className="setting-icon"><Mic size={18}/></div><div className="setting-text"><strong>Micrófono</strong><small>{!cameraOn?'Activa la cámara primero':micOn?'Audio del dispositivo':'Silenciado o no disponible'}</small></div><button className={'toggle '+(micOn?'on':'')} onClick={toggleMic} aria-label="Activar o desactivar micrófono"><i/></button></div><div className="audio-source" data-tour="audio"><label htmlFor="audio-input">ENTRADA DE AUDIO</label><select id="audio-input" value={audioDevices.some(d=>d.deviceId===audioId)?audioId:''} onChange={e=>selectMicrophone(e.target.value)} disabled={!cameraOn||audioBusy||!audioDevices.length}><option value="">{cameraOn?'Predeterminado del sistema':'Activa la cámara primero'}</option>{audioDevices.filter(d=>d.deviceId).map((device,i)=><option key={device.deviceId} value={device.deviceId}>{device.label || `Micrófono ${i+1}`}</option>)}</select><small>Conecta tu micrófono Bluetooth al teléfono. Su disponibilidad depende del navegador y del sistema.</small></div>
  <div className="audio-meter"><div><span>NIVEL DE AUDIO</span><span>{meterStatus.toUpperCase()}</span></div><div className="meter-track" role="meter" aria-label="Nivel de micrófono" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(level)}><span style={{width:`${level}%`}}/></div><small>Medición local del micrófono, no de la señal transmitida.</small></div><div className="setting wake-setting"><div className="setting-icon"><Monitor size={18}/></div><div className="setting-text"><strong>Mantener pantalla activa</strong><small>{wakeEnabled?wakeStatus:'Desactivado'} · mientras la cámara esté activa</small></div><button className={'toggle '+(wakeEnabled?'on':'')} onClick={()=>setWakeEnabled(!wakeEnabled)} aria-label="Mantener pantalla activa" aria-pressed={wakeEnabled}><i/></button></div><button className="quality" onClick={()=>setModal('settings')}><span><Settings2 size={16}/> Ajustes de cámara</span><span><ArrowUpRight size={15} aria-hidden="true"/></span></button><button className="quality" onClick={openRemote}><span><Radio size={16}/> Control remoto</span><span><ArrowUpRight size={15} aria-hidden="true"/></span></button><div className="side-foot"><LockKeyhole size={14}/><span>Tu señal, bajo tu control.</span></div></aside></div>
  </main>
  <footer className="dash-footer"><span>ATELIER FIELD · HECHO PARA CONTAR HISTORIAS</span><span>UN PROYECTO DE <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">INFINIHON <ArrowUpRight size={11}/></a></span></footer>
  </div>
  {tourOpen&&<FieldTour onClose={closeTour}/>}
  {error&&!expanded&&<div className="toast"><Info size={17}/>{error}<button onClick={()=>setError('')}><X size={16}/></button></div>}

  {modal&&<div className="modal-backdrop" onClick={()=>setModal('')}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setModal('')}><X size={19}/></button>{modal==='connect'?connectPanel:modal==='remote'?remotePanel:modal==='settings'?<><div className="modal-icon"><Settings2 size={22}/></div><div className="eyebrow">CONFIGURACIÓN</div><h2>Ajustes de cámara</h2><p>Personaliza tu vista antes de comenzar.</p><label>CALIDAD PREFERIDA</label><div className="options">{['720p','1080p'].map(q=><button className={quality===q?'selected':''} onClick={()=>setQuality(q)} key={q}>{q} {quality===q&&<Check size={15}/>}</button>)}</div><p className="fine">La calidad real depende de tu cámara y navegador. Reinicia la cámara para aplicar cambios.</p>{cameraOn&&[['exposureCompensation','Exposición','exposureMode'],['focusDistance','Enfoque','focusMode'],['colorTemperature','Balance de blancos','whiteBalanceMode']].map(([key,label,mode])=>{const range=cameraCaps[key];const modes=cameraCaps[mode];const supportsManual=key==='exposureCompensation'||!modes||modes.includes('manual');if(!range||!supportsManual)return null;return <div className="manual-control" key={key}><label htmlFor={key}>{label.toUpperCase()} <span>{cameraInfo?.[key] ?? '—'}</span></label><input id={key} type="range" min={range.min} max={range.max} step={range.step||1} value={cameraInfo?.[key] ?? range.min} onChange={e=>applyCameraControl(key,e.target.value,key==='exposureCompensation'?null:(modes?mode:null))}/>{modes?.includes('continuous')&&<button onClick={()=>autoCameraControl(mode)}>Automático</button>}</div>})}{cameraOn&&!['exposureCompensation','focusDistance','colorTemperature'].some(key=>cameraCaps[key])&&<p className="fine">Esta cámara o navegador no ofrece controles manuales de imagen.</p>}<button className="modal-button" onClick={()=>setModal('')}>Guardar ajustes</button></>:<><div className="modal-icon"><CircleHelp size={22}/></div><div className="eyebrow">UN POCO DE AYUDA</div><h2>Tu cámara, tu historia.</h2><p>Activa la cámara y permite el acceso cuando tu navegador lo solicite. Puedes cambiar de cámara, mostrar la cuadrícula y elegir la orientación de la vista. El zoom y la linterna aparecen solo si tu dispositivo los admite. La vista frontal simultánea depende del teléfono y navegador y es solo una previsualización. En iPhone y iPad usa cambiar cámara; esta web no garantiza el uso de ambas cámaras a la vez.</p><p>El indicador de red muestra conexión, no intensidad de señal ni calidad de transmisión. Mantener la pantalla activa depende del navegador; el teléfono puede detener la cámara al bloquearse o cambiar de aplicación.</p><div className="modal-tip"><Info size={16}/> Para transmitir a Atelier, abre el QR que muestra el estudio en la app de escritorio o escribe el código y la dirección del servicio en «Conectar a Atelier».</div><button className="modal-button secondary" onClick={()=>{setModal('');setTourOpen(true)}}>Ver recorrido guiado</button><button className="modal-button" onClick={()=>setModal('')}>Entendido</button></>}</div></div>}
 </div>
}
const currentPath = location.pathname.replace(/\/$/, '') || '/';
const isField = currentPath === '/field' || (currentPath === '/' && !!parsePairingHash(location.href));
if (isField) {
 applySeo({
  title: 'Atelier Field — la cámara de tu teléfono en el estudio',
  description: 'Atelier Field convierte el teléfono en una cámara conectada a Atelier Studio, con audio, controles de cámara y vinculación por QR.',
  path: '/field',
  noindex: true,
 });
 document.querySelector('link[rel="icon"]')?.setAttribute('href', '/field-icon-192.png');
 document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', '/field-icon-180.png');
}
const isAuthCallback = currentPath === '/auth/callback';
const isAuth = currentPath === '/auth';
const isDashboard = currentPath === '/dashboard';
createRoot(document.getElementById('root')).render(
  isField ? <App/>
    : isAuthCallback ? <AuthCallback/>
    : isAuth ? <Auth/>
    : isDashboard ? <Dashboard/>
    : currentPath === '/studio' ? <Studio/>
    : currentPath === '/documentacion' ? <Docs/>
    : currentPath === '/' ? <Landing/>
    : <NotFound/>
);
