// Adapted from Blueback Radio Phone Contribution web/phone.js.
const byId = id => document.getElementById(id);
const video = byId('phone-video');
const form = byId('send-form');
let feed = null;
const queryCode = new URLSearchParams(location.search).get('code');
if (/^[a-f0-9]{8}$/i.test(queryCode || '')) form.elements.code.value = queryCode;
function status(message) { byId('feed-status').textContent = message; }
async function signal(payload, keepalive = false) {
  const response = await fetch('/api/phone', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload), keepalive});
  const result = await response.json();
  if (!response.ok) { const error = Error(result.error); error.status = response.status; throw error; }
  return result;
}
function send(feed, action, extra = {}, keepalive = false) { return signal({action,code:feed.code,key:feed.key,...extra},keepalive); }
function display(mode) {
  byId('send-panel').hidden = mode === 'receiver';
  byId('receive-panel').hidden = mode === 'sender';
  byId('phone-controls').hidden = mode !== 'sender';
  byId('stop-feed').hidden = !mode;
  byId('clean').hidden = mode !== 'receiver' || !document.fullscreenEnabled;
  byId('receiver-audio').hidden = mode !== 'receiver';
  video.hidden = !mode;
}
function closePeer(state) { state.pc?.close(); state.pc = null; }
async function stop(message = 'Feed stopped.') {
  const current = feed;
  feed = null;
  clearTimeout(current?.timer);
  closePeer(current || {});
  current?.stream?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
  video.muted = true;
  byId('receiver-audio').textContent = 'Enable receiver audio';
  byId('code').value = '';
  byId('qr').hidden = true;
  byId('qr').removeAttribute('src');
  byId('start-sender').disabled = false;
  byId('start-receiver').disabled = false;
  display(null);
  status(message);
  if (current?.key) await send(current,'close',{},true).catch(() => {});
}
function peer(state) {
  const connection = new RTCPeerConnection();
  state.pc = connection;
  connection.onconnectionstatechange = () => {
    if (feed !== state || state.pc !== connection) return;
    if (connection.connectionState === 'connected') status(state.mode === 'sender' ? 'Sending camera to CinePi5.' : 'iPhone feed connected.');
    if (connection.connectionState === 'disconnected') status('Connection interrupted. Waiting for the network.');
    if (connection.connectionState === 'failed') status('Media connection failed. Stop the feed and reconnect on the same network.');
  };
  return connection;
}
async function localDescription(connection, description) {
  await connection.setLocalDescription(description);
  if (connection.iceGatheringState !== 'complete') {
    await new Promise(resolve => {
      const complete = () => { clearTimeout(timer); connection.removeEventListener('icegatheringstatechange',check); resolve(); };
      const check = () => { if (connection.iceGatheringState === 'complete') complete(); };
      const timer = setTimeout(complete,5000);
      connection.addEventListener('icegatheringstatechange',check);
      check();
    });
  }
  return connection.localDescription.toJSON();
}
function poll(state, handle) {
  const tick = async () => {
    if (feed !== state) return;
    try {
      const response = await send(state,'poll');
      if (feed === state) await handle(response);
    } catch(error) {
      if (feed !== state) return;
      if ([401,403,404].includes(error.status)) { await stop(error.message); return; }
      status(error.message);
    }
    if (feed === state) state.timer = setTimeout(tick,1000);
  };
  tick();
}
function cameraConstraints(facing,height,exact = false) {
  return {facingMode:{[exact ? 'exact' : 'ideal']:facing},height:{ideal:height},width:{ideal:Math.round(height*16/9)},frameRate:{ideal:30}};
}
function phoneControls(state) {
  const track = state.stream.getVideoTracks()[0];
  state.torch = false;
  byId('torch').hidden = !track?.getCapabilities?.().torch;
  byId('torch').textContent = 'Turn light on';
  byId('mic').hidden = !state.stream.getAudioTracks().length;
  byId('mic').textContent = state.stream.getAudioTracks()[0]?.enabled ? 'Mute mic' : 'Unmute mic';
}
form.addEventListener('submit',async event => {
  event.preventDefault();
  if (feed) return;
  if (!navigator.mediaDevices?.getUserMedia) { status('Open CinePi5 over trusted HTTPS to use the iPhone camera.'); return; }
  byId('start-sender').disabled = true;
  byId('start-receiver').disabled = true;
  const state = {mode:'sender',code:form.elements.code.value.trim(),facing:form.elements.facing.value,height:Number(form.elements.height.value)};
  feed = state;
  display('sender');
  status('Opening phone camera...');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({video:cameraConstraints(state.facing,state.height),audio:form.elements.audio.checked});
    if (feed !== state) { stream.getTracks().forEach(track => track.stop()); return; }
    state.stream = stream;
    video.srcObject = stream;
    phoneControls(state);
    const pc = peer(state);
    state.videoSender = pc.addTrack(stream.getVideoTracks()[0],stream);
    for (const track of stream.getAudioTracks()) pc.addTrack(track,stream);
    const description = await localDescription(pc,await pc.createOffer());
    if (feed !== state) return;
    const result = await send(state,'offer',{description});
    state.key = result.key;
    if (feed !== state) { await send(state,'close').catch(() => {}); return; }
    status('Waiting for receiver...');
    poll(state,async response => {
      if (response.answer && !pc.remoteDescription) await pc.setRemoteDescription(response.answer);
    });
  } catch(error) { if (feed === state) await stop(error.message); }
});
byId('start-receiver').onclick = async () => {
  if (feed) return;
  const state = {mode:'receiver'};
  feed = state;
  byId('start-receiver').disabled = true;
  byId('start-sender').disabled = true;
  try {
    const room = await signal({action:'create'});
    Object.assign(state,room);
    if (feed !== state) { await send(state,'close').catch(() => {}); return; }
    byId('code').value = state.code.toUpperCase();
    const qr = byId('qr');
    qr.onerror = () => { qr.hidden = true; };
    qr.src = '/qr/' + state.code;
    qr.hidden = false;
    document.title = 'CinePi5 Camera ' + state.code.toUpperCase();
    display('receiver');
    status('Waiting for phone camera...');
    poll(state,async response => {
      if (!response.offer) {
        if (state.sender) {
          closePeer(state); state.sender = null; video.srcObject = null;
          status('Phone disconnected. Enter the receiver code on a phone to reconnect.');
        }
        return;
      }
      if (state.sender === response.sender) return;
      closePeer(state); video.srcObject = null;
      const pc = peer(state);
      pc.ontrack = event => { if (feed === state && state.pc === pc) video.srcObject = event.streams[0]; };
      await pc.setRemoteDescription(response.offer);
      const description = await localDescription(pc,await pc.createAnswer());
      if (feed !== state) return;
      await send(state,'answer',{description,sender:response.sender});
      state.sender = response.sender;
    });
  } catch(error) { if (feed === state) await stop(error.message); }
};
byId('flip').onclick = async () => {
  const state = feed;
  if (state?.mode !== 'sender' || !state.videoSender || !state.key) return;
  const toggle = byId('flip');
  toggle.disabled = true;
  const previous = state.facing;
  const next = previous === 'environment' ? 'user' : 'environment';
  const oldTrack = state.stream.getVideoTracks()[0];
  state.stream.removeTrack(oldTrack); oldTrack.stop();
  try {
    let camera;
    try {
      camera = await navigator.mediaDevices.getUserMedia({video:cameraConstraints(next,state.height,true)});
      state.facing = next;
    } catch {
      camera = await navigator.mediaDevices.getUserMedia({video:cameraConstraints(previous,state.height)});
    }
    const track = camera.getVideoTracks()[0];
    if (feed !== state) { track.stop(); return; }
    try { await state.videoSender.replaceTrack(track); }
    catch(error) { track.stop(); throw error; }
    if (feed !== state) { track.stop(); return; }
    state.stream.addTrack(track); video.srcObject = state.stream;
    phoneControls(state);
    if (state.facing !== next) status('Alternate camera unavailable. Restored previous camera.');
  } catch(error) { if (feed === state) status('Camera switch failed. Stop and restart the feed.'); }
  finally { toggle.disabled = false; }
};
byId('mic').onclick = () => {
  const track = feed?.stream?.getAudioTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  byId('mic').textContent = track.enabled ? 'Mute mic' : 'Unmute mic';
};
byId('torch').onclick = async () => {
  const state = feed;
  const track = state?.stream?.getVideoTracks()[0];
  if (!track) return;
  try {
    await track.applyConstraints({advanced:[{torch:!state.torch}]});
    state.torch = !state.torch;
    byId('torch').textContent = state.torch ? 'Turn light off' : 'Turn light on';
  } catch(error) { status(error.message); }
};
byId('receiver-audio').onclick = async () => {
  video.muted = !video.muted;
  byId('receiver-audio').textContent = video.muted ? 'Enable receiver audio' : 'Mute receiver audio';
  if (video.srcObject) await video.play().catch(error => status(error.message));
};
byId('clean').onclick = () => video.requestFullscreen().catch(error => status(error.message));
byId('stop-feed').onclick = () => stop();
byId('logout').onclick = async () => {
  await stop();
  await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  location.reload();
};
window.addEventListener('pagehide',() => { if (feed) stop(); });
