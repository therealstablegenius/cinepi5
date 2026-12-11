const el = id => document.getElementById(id);
const make = (tag, text = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
const button = (text, action) => {
  const node = make('button', text);
  node.type = 'button';
  node.addEventListener('click', async () => {
    node.disabled = true;
    try { await action(); }
    catch (error) { say(error.message); }
    finally { node.disabled = false; }
  });
  return node;
};
const say = message => { el('message').textContent = message; };
const pages = ['admin','cameras','live','beacons'];
let role = null;
let activePage = 'admin';
async function api(path, body) {
  const options = body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {};
  const response = await fetch('/api/'+path, options);
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}
function route() {
  const requested = location.hash.slice(1);
  activePage = role && pages.includes(requested) ? requested : 'admin';
  for (const page of pages) el(page).hidden = page !== activePage;
  for (const link of document.querySelectorAll('nav a')) {
    const current = link.hash === '#' + activePage;
    if (current) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    link.hidden = link.id === 'cloud-link' ? role !== 'admin' : !role && link.hash !== '#admin';
  }
  el('login').hidden = !!role;
  el('operator').hidden = !role;
  if (role) el('operator').querySelector('p').textContent = role === 'admin' ? 'Admin session active.' : 'Show runner session active.';
  if (activePage === 'beacons') loadBeacons().catch(error => say(error.message));
}
el('login').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    role = (await api('login',{key:form.elements.key.value})).role;
    form.reset();
    say('');
    if (!location.hash || location.hash === '#admin') location.hash = '#cameras';
    route();
  } catch(error) { say(error.message); }
});
el('logout').addEventListener('click', async () => {
  try {
    await api('logout',{});
    role = null;
    closeOBS();
    for (const stop of stopCameras) stop();
    location.replace('/');
  } catch(error) { say(error.message); }
});
window.addEventListener('hashchange',route);

function field(title, type, parent, value) {
  const label = make('label',title);
  const input = make(type === 'select' ? 'select' : 'input');
  if (type !== 'select') input.type = type;
  if (value !== undefined) input.value = value;
  label.append(input);
  parent.append(label);
  return input;
}
function options(select, entries, value = select.value) {
  select.replaceChildren(...entries.map(([id,label]) => new Option(label,id)));
  if (entries.some(([id]) => String(id) === String(value))) select.value = value;
}
const stopCameras = [];
for (const panel of document.querySelectorAll('.camera')) {
  let stream, recorder, timer;
  const video = make('video');
  video.muted = true;
  video.autoplay = true;
  video.playsInline = true;
  video.setAttribute('aria-label','Local camera preview');
  panel.append(video);
  const device = field('Camera','select',panel);
  options(device,[['','Default camera']]);
  const facing = field('Phone camera preference','select',panel);
  options(facing,[['environment','Rear'],['user','Front']]);
  const quality = field('Resolution target','select',panel);
  options(quality,[[1080,'1080p'],[720,'720p'],[480,'480p']]);
  const advanced = make('div');
  const info = make('p','Camera stopped.');
  info.setAttribute('role','status');
  const stop = () => {
    if (recorder?.state === 'recording') recorder.stop();
    clearTimeout(timer);
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    advanced.replaceChildren();
    info.textContent = 'Camera stopped.';
  };
  stopCameras.push(stop);
  const start = button('Start / apply camera',async () => {
    if (!role) throw Error('Sign in first.');
    if (!navigator.mediaDevices) throw Error('Open the headend over HTTPS or localhost for camera access.');
    stop();
    const height = Number(quality.value);
    stream = await navigator.mediaDevices.getUserMedia({audio:false,video:{
      height:{ideal:height},width:{ideal:Math.round(height*16/9)},frameRate:{ideal:30},
      ...(device.value ? {deviceId:{exact:device.value}} : {facingMode:{ideal:facing.value}})
    }});
    video.srcObject = stream;
    const track = stream.getVideoTracks()[0];
    const settings = track.getSettings();
    const devices = await navigator.mediaDevices.enumerateDevices();
    options(device,[['','Default camera'], ...devices.filter(item => item.kind === 'videoinput' && item.deviceId).map((item,i) => [item.deviceId,item.label || 'Camera '+(i+1)])], settings.deviceId);
    info.textContent = [track.label,settings.width && settings.height ? settings.width+' × '+settings.height : '',settings.frameRate ? Math.round(settings.frameRate)+' fps' : ''].filter(Boolean).join(' · ');
    track.addEventListener('ended',() => { if (video.srcObject?.getVideoTracks()[0] === track) stop(); });
    const caps = track.getCapabilities?.() || {};
    for (const [name,title] of Object.entries({pan:'Pan',tilt:'Tilt',zoom:'Zoom',exposureCompensation:'Exposure',focusDistance:'Focus distance',brightness:'Brightness',contrast:'Contrast'})) {
      const range = caps[name];
      if (!range || !Number.isFinite(range.min) || range.max <= range.min) continue;
      const control = field(title,'range',advanced,settings[name]);
      Object.assign(control,{min:range.min,max:range.max,step:range.step || 'any'});
      if (settings[name] !== undefined) control.value = settings[name];
      control.addEventListener('change',() => track.applyConstraints({advanced:[{[name]:Number(control.value)}]}).catch(error => say(error.message)));
    }
    if (caps.torch) {
      const torch = field('Torch','checkbox',advanced);
      torch.addEventListener('change',() => track.applyConstraints({advanced:[{torch:torch.checked}]}).catch(error => say(error.message)));
    }
  });
  const save = (blob,name) => {
    const url = URL.createObjectURL(blob);
    const link = make('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  const record = button('Record local clip',() => {
    if (!stream || !window.MediaRecorder) throw Error('Start a supported camera first.');
    if (recorder?.state === 'recording') throw Error('Recording is already active.');
    const chunks = [];
    const capture = new MediaRecorder(stream);
    recorder = capture;
    capture.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    capture.onstop = () => {
      clearTimeout(timer);
      if (chunks.length) save(new Blob(chunks,{type:capture.mimeType}),capture.mimeType.includes('mp4') ? 'blueback-camera.mp4' : 'blueback-camera.webm');
      if (stream) info.textContent = 'Local clip ready.';
    };
    capture.start(1000);
    timer = setTimeout(() => { if (capture.state === 'recording') capture.stop(); },120000);
    info.textContent = 'Recording local video · 2 minute limit';
  });
  panel.append(start,button('Stop camera',stop),record,button('Save clip',() => {
    if (recorder?.state === 'recording') recorder.stop();
  }),button('Save photo',() => {
    if (!video.videoWidth) throw Error('Start a camera first.');
    const canvas = make('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video,0,0);
    canvas.toBlob(blob => { if (blob) save(blob,'blueback-frame.jpg'); },'image/jpeg',.9);
  }),info,advanced);
}

let socket, identified = false, next = 0;
const pending = new Map();
function closeOBS() {
  if (socket) socket.close();
  socket = null;
  identified = false;
  for (const call of pending.values()) call.reject(Error('OBS disconnected'));
  el('production').hidden = true;
  el('monitor').hidden = true;
  el('monitor').removeAttribute('src');
  el('obs-status').textContent = 'OBS disconnected.';
}
function request(type, data = {}) {
  return new Promise((resolve,reject) => {
    if (!identified || socket?.readyState !== WebSocket.OPEN) return reject(Error('Connect to OBS first.'));
    const id = String(++next);
    const timer = setTimeout(() => { pending.delete(id); reject(Error('OBS request timed out')); },5000);
    const done = callback => value => { clearTimeout(timer); pending.delete(id); callback(value); };
    pending.set(id,{resolve:done(resolve),reject:done(reject)});
    socket.send(JSON.stringify({op:6,d:{requestType:type,requestId:id,requestData:data}}));
  });
}
async function digest(value) {
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))));
}
let refreshTimer;
el('obs-login').addEventListener('submit', event => {
  event.preventDefault();
  if (!role) return;
  const form = event.currentTarget;
  const password = form.elements.password.value;
  closeOBS();
  let address, connection;
  try {
    address = new URL(form.elements.url.value);
    if (!['ws:','wss:'].includes(address.protocol)) throw Error('Enter an OBS WebSocket URL.');
    if (location.protocol === 'https:' && address.protocol !== 'wss:') throw Error('Use a secure wss:// OBS endpoint with the HTTPS headend.');
    socket = connection = new WebSocket(address,'obswebsocket.json');
  } catch (error) { say(error.message); return; }
  const connectTimeout = setTimeout(() => { if (socket === connection && !identified) connection.close(); },10000);
  el('obs-status').textContent = 'Connecting…';
  form.elements.password.value = '';
  connection.onclose = event => {
    clearTimeout(connectTimeout);
    if (socket !== connection) return;
    closeOBS();
    el('obs-status').textContent = 'OBS closed connection ('+event.code+'). Check the URL and password.';
  };
  connection.onmessage = async event => {
    if (socket !== connection) return;
    try {
      const {op,d} = JSON.parse(event.data);
      if (op === 0) {
        if (!d.authentication) { closeOBS(); say('Enable password authentication in OBS first.'); return; }
        const authentication = await digest(await digest(password+d.authentication.salt)+d.authentication.challenge);
        if (socket === connection) connection.send(JSON.stringify({op:1,d:{rpcVersion:1,authentication,eventSubscriptions:31}}));
      } else if (op === 2) {
        identified = true;
        el('production').hidden = false;
        el('obs-status').textContent = 'OBS connected';
        await refreshOBS();
      } else if (op === 7) {
        const call = pending.get(d.requestId);
        if (d.requestStatus.result) call?.resolve(d.responseData || {});
        else call?.reject(Error(d.requestStatus.comment || 'OBS declined '+d.requestType));
      } else if (op === 5) {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => { if (identified) refreshOBS().catch(error => say(error.message)); },250);
      }
    } catch(error) { say(error.message); }
  };
});
let programScene = '';
async function refreshOBS() {
  const results = await Promise.allSettled(['GetSceneList','GetInputList','GetStreamStatus','GetRecordStatus','GetSceneTransitionList'].map(type => request(type)));
  const [scenes,inputs,stream,record,transitions] = results.map(result => result.value);
  if (scenes) {
    programScene = scenes.currentProgramSceneName;
    el('program').textContent = 'Program: '+programScene+(scenes.currentPreviewSceneName ? ' · Preview: '+scenes.currentPreviewSceneName : '');
    options(el('scene'),scenes.scenes.map(row => [row.sceneName,row.sceneName]),el('scene').value || programScene);
    if (el('scene').value) await sources();
  }
  if (inputs) {
    const inputsWithAudio = await Promise.all(inputs.inputs.map(async input => {
      try { await request('GetInputVolume',{inputName:input.inputName}); return [input.inputName,input.inputName]; }
      catch { return null; }
    }));
    options(el('audio'),inputsWithAudio.filter(Boolean));
  }
  if (transitions) options(el('transition'),transitions.transitions.map(item => [item.transitionName,item.transitionName]),transitions.currentSceneTransitionName);
  el('outputs').textContent = 'Stream: '+(stream ? stream.outputActive ? 'live' : 'off' : 'unknown')+' · Recording: '+(record ? record.outputPaused ? 'paused' : record.outputActive ? 'active' : 'off' : 'unknown');
}
async function sources() {
  const sceneName = el('scene').value;
  const data = await request('GetSceneItemList',{sceneName});
  if (sceneName === el('scene').value) options(el('source'),data.sceneItems.map(item => [item.sceneItemId,item.sourceName+(item.sceneItemEnabled ? ' · on' : ' · off')]));
}
el('scene').onchange = () => sources().catch(error => say(error.message));
function command(id, type, data) {
  el(id).onclick = async () => {
    try { await request(type,data()); await refreshOBS(); }
    catch(error) { say(error.message); }
  };
}
for (const [title,type,data] of [
  ['Set preview','SetCurrentPreviewScene',() => ({sceneName:el('scene').value})],
  ['Cut to program','SetCurrentProgramScene',() => ({sceneName:el('scene').value})],
  ['Take preview','TriggerStudioModeTransition',() => ({})],
  ['Enable Studio Mode','SetStudioModeEnabled',() => ({studioModeEnabled:true})],
  ['Disable Studio Mode','SetStudioModeEnabled',() => ({studioModeEnabled:false})]
]) el('scene-actions').append(button(title,async () => { await request(type,data()); await refreshOBS(); }));
for (const [title,type] of [['Start stream','StartStream'],['Stop stream','StopStream'],['Record','StartRecord'],['Stop recording','StopRecord'],['Pause','PauseRecord'],['Resume','ResumeRecord']]) {
  el('output-actions').append(button(title,async () => {
    if (type.startsWith('Stop') || type === 'StartStream') {
      if (!window.confirm(title+'?')) return;
    }
    await request(type);
    await refreshOBS();
  }));
}
for (const [id,enabled] of [['show',true],['hide',false]]) command(id,'SetSceneItemEnabled',() => ({
  sceneName:el('scene').value,sceneItemId:Number(el('source').value),sceneItemEnabled:enabled
}));
for (const [id,muted] of [['mute',true],['unmute',false]]) command(id,'SetInputMute',() => ({inputName:el('audio').value,inputMuted:muted}));
command('set-gain','SetInputVolume',() => ({inputName:el('audio').value,inputVolumeDb:Number(el('gain').value)}));
command('set-transition','SetCurrentSceneTransition',() => ({transitionName:el('transition').value}));
command('set-duration','SetCurrentSceneTransitionDuration',() => ({transitionDuration:Number(el('duration').value)}));
el('disconnect').onclick = closeOBS;
el('snapshot').onclick = async () => {
  try {
    const {imageData} = await request('GetSourceScreenshot',{sourceName:programScene,imageFormat:'jpeg',imageWidth:960,imageCompressionQuality:78});
    el('monitor').src = imageData;
    el('monitor').hidden = false;
  } catch(error) { say(error.message); }
};

async function loadBeacons() {
  const {nodes,now} = await api('beacons');
  if (activePage !== 'beacons') return;
  el('beacon-list').replaceChildren(...(nodes.length ? nodes.map(node => beaconCard(node,now)) : [make('p','No venue nodes registered.')]));
}
function beaconCard(node, now) {
  const card = make('article');
  card.append(make('h2',node.name),make('p',(now-node.seen < 16 ? 'Online' : 'Offline')+' · '+node.status));
  card.append(make('p','Revision '+node.revision+' · Applied '+node.applied));
  const uuid = field('Proximity UUID','text',card,node.uuid);
  const major = field('Major','number',card,node.major);
  const minor = field('Minor','number',card,node.minor);
  const power = field('Calibrated RSSI at 1 meter (dBm)','number',card,node.power);
  const enabled = field('Advertising enabled','checkbox',card);
  enabled.checked = !!node.enabled;
  for (const input of [uuid,major,minor,power,enabled]) input.disabled = role !== 'admin';
  if (role === 'admin') card.append(button('Apply beacon settings',async () => {
    await api('beacons',{name:node.name,uuid:uuid.value,major:Number(major.value),minor:Number(minor.value),power:Number(power.value),enabled:enabled.checked});
    await loadBeacons();
  }));
  return card;
}
el('beacon-refresh').onclick = () => loadBeacons().catch(error => say(error.message));
route();
api('session').then(result => { role = result.role; route(); }).catch(error => say(error.message));

setInterval(async () => {
  try {
    if ((await api('session')).role) return;
    closeOBS();
    for (const stop of stopCameras) stop();
    location.reload();
  } catch(error) { say(error.message); }
},30000);
