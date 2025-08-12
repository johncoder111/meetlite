// MeetLite simple WebRTC demo
// Features:
// - Get camera/mic
// - Screen sharing (getDisplayMedia)
// - DataChannel chat
// - Signaling via BroadcastChannel for same-origin tabs
// - Manual copy/paste of SDP for remote peers

const startLocalBtn = document.getElementById('startLocalBtn');
const shareScreenBtn = document.getElementById('shareScreenBtn');
const createOfferBtn = document.getElementById('createOfferBtn');
const createAnswerBtn = document.getElementById('createAnswerBtn');
const hangupBtn = document.getElementById('hangupBtn');

const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');

const localSDP = document.getElementById('localSDP');
const remoteSDP = document.getElementById('remoteSDP');
const applyRemoteSDPBtn = document.getElementById('applyRemoteSDPBtn');
const clearSDPBtn = document.getElementById('clearSDPBtn');

const chatLog = document.getElementById('chatLog');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');

let pc = null;
let dataChannel = null;
let localStream = null;
let bc = new BroadcastChannel('meetlite-signaling'); // for same-origin tabs

function logChat(msg, from='me') {
  const el = document.createElement('div');
  el.textContent = (from==='me' ? 'You: ' : 'Peer: ') + msg;
  chatLog.appendChild(el);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function appendSystem(msg) {
  const el = document.createElement('div');
  el.style.color = '#666';
  el.textContent = msg;
  chatLog.appendChild(el);
}

async function startLocal() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({audio:true, video:true});
    localVideo.srcObject = localStream;
    appendSystem('Local camera started');
  } catch (e) {
    alert('Could not start camera: ' + e.message);
  }
}

async function shareScreen() {
  try {
    const screenStream = await navigator.mediaDevices.getDisplayMedia({video:true});
    // replace video track in peer connection if exists
    if (pc && pc.getSenders) {
      const videoTrack = screenStream.getVideoTracks()[0];
      const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
      if (sender) {
        sender.replaceTrack(videoTrack);
        appendSystem('Screen sharing started (replaced track)');
      } else {
        // add new track
        screenStream.getTracks().forEach(t => pc.addTrack(t, screenStream));
      }
    }
    localVideo.srcObject = screenStream;
    // when screen sharing stops, restore camera if available
    screenStream.getVideoTracks()[0].onended = () => {
      if (localStream) localVideo.srcObject = localStream;
      appendSystem('Screen sharing stopped');
    };
  } catch (e) {
    alert('Screen share failed: ' + e.message);
  }
}

function makePeerConnection(isInitiator=false) {
  pc = new RTCPeerConnection({
    iceServers: [
      {urls: 'stun:stun.l.google.com:19302'}
    ]
  });

  pc.onicecandidate = event => {
    if (event.candidate) {
      // update localSDP with latest local description (candidates appear automatically in sdp when setLocalDescription resolves)
      // but we can broadcast simple notice
      bc.postMessage({type:'ice', candidate:event.candidate});
    }
  };

  pc.ontrack = event => {
    remoteVideo.srcObject = event.streams[0];
  };

  pc.onconnectionstatechange = () => {
    appendSystem('Connection state: ' + pc.connectionState);
  };

  // data channel (if initiator create it, otherwise accept)
  if (isInitiator) {
    dataChannel = pc.createDataChannel('chat');
    setupDataChannel();
  } else {
    pc.ondatachannel = e => {
      dataChannel = e.channel;
      setupDataChannel();
    };
  }

  // add local tracks if available
  if (localStream) {
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
  }

  return pc;
}

function setupDataChannel() {
  if (!dataChannel) return;
  dataChannel.onopen = () => appendSystem('Data channel open');
  dataChannel.onmessage = e => {
    logChat(e.data, 'peer');
  };
  dataChannel.onclose = () => appendSystem('Data channel closed');
}

async function createOffer() {
  makePeerConnection(true);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  localSDP.value = JSON.stringify(pc.localDescription);
  // for BroadcastChannel peers, announce offer
  bc.postMessage({type:'offer', sdp: localSDP.value});
}

async function createAnswer() {
  // assume remoteSDP contains offer
  try {
    const remote = JSON.parse(remoteSDP.value);
    makePeerConnection(false);
    await pc.setRemoteDescription(remote);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    localSDP.value = JSON.stringify(pc.localDescription);
    bc.postMessage({type:'answer', sdp: localSDP.value});
  } catch (e) {
    alert('Error creating answer: ' + e.message);
  }
}

async function applyRemoteSDP() {
  if (!remoteSDP.value) { alert('Paste remote SDP first'); return; }
  try {
    const remote = JSON.parse(remoteSDP.value);
    if (!pc) makePeerConnection(false);
    await pc.setRemoteDescription(remote);
    appendSystem('Remote SDP applied');
  } catch (e) {
    alert('Failed to apply remote SDP: ' + e.message);
  }
}

function clearSDP() {
  localSDP.value = '';
  remoteSDP.value = '';
}

async function hangup() {
  if (pc) {
    pc.close();
    pc = null;
    dataChannel = null;
    appendSystem('Call ended');
    remoteVideo.srcObject = null;
  }
}

// BroadcastChannel signaling (local tabs)
bc.onmessage = async (ev) => {
  const msg = ev.data;
  if (!msg) return;
  if (msg.type === 'offer') {
    // if we have offer and no pc, set as remote and create answer automatically
    try {
      remoteSDP.value = msg.sdp;
      await createAnswer();
    } catch(e){ console.error(e); }
  } else if (msg.type === 'answer') {
    try {
      remoteSDP.value = msg.sdp;
      await applyRemoteSDP();
    } catch(e){ console.error(e); }
  } else if (msg.type === 'ice') {
    // ICE candidate from other tab - try to add
    try {
      if (pc && msg.candidate) {
        await pc.addIceCandidate(msg.candidate);
      }
    } catch(e){ console.warn('ICE add failed', e); }
  }
};

// UI events
startLocalBtn.onclick = startLocal;
shareScreenBtn.onclick = shareScreen;
createOfferBtn.onclick = createOffer;
createAnswerBtn.onclick = createAnswer;
applyRemoteSDPBtn.onclick = applyRemoteSDP;
clearSDPBtn.onclick = clearSDP;
hangupBtn.onclick = hangup;

sendBtn.onclick = () => {
  const text = chatInput.value.trim();
  if (!text) return;
  if (dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(text);
    logChat(text, 'me');
    chatInput.value = '';
  } else {
    alert('Data channel not open yet');
  }
};

// keyboard send
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendBtn.click();
});
