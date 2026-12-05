const scenes = [...document.querySelectorAll('.scene')];
const progressFill = document.getElementById('progressFill');
const sceneCount = document.getElementById('sceneCount');
let currentScene = 0;
let candlesBlown = false;
let audioContext;
let micStream;
let analyser;
let micData;
let frequencyData;
let blowStartedAt = 0;
let listening = false;
let rafId;

function goToScene(index) {
  if (index < 0 || index >= scenes.length || index === currentScene) return;
  const previous = scenes[currentScene];
  previous.classList.add('leaving');
  setTimeout(() => {
    previous.classList.remove('active', 'leaving');
    scenes[index].classList.add('active');
    currentScene = index;
    progressFill.style.width = ((index + 1) / scenes.length * 100) + '%';
    sceneCount.textContent = String(index + 1).padStart(2, '0') + ' / 05';
    if (index === 1) makePetals();
  }, 500);
}
document.getElementById('beginBtn').addEventListener('click', () => goToScene(1));
document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => goToScene(Number(button.dataset.next))));

const toast = document.getElementById('toast');
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

document.querySelectorAll('.keepsake').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.keepsake').forEach(item => item.classList.remove('selected'));
    card.classList.add('selected');
    document.getElementById('memoryReveal').textContent = card.dataset.message;
    playNotes([659, 784], .2);
  });
});

function makePetals() {
  const field = document.getElementById('petals');
  if (field.childElementCount) return;
  for (let i = 0; i < 24; i++) {
    const petal = document.createElement('span');
    petal.className = 'petal';
    petal.textContent = ['✿', '✧', '·', '♡'][i % 4];
    petal.style.left = Math.random() * 100 + '%';
    petal.style.animationDuration = (8 + Math.random() * 12) + 's';
    petal.style.animationDelay = (-Math.random() * 12) + 's';
    petal.style.fontSize = (10 + Math.random() * 15) + 'px';
    field.appendChild(petal);
  }
}

function playNotes(notes, duration = .32) {
  try {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    audioContext.resume();
    notes.forEach((frequency, i) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      const start = audioContext.currentTime + i * duration;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(.055, start + .025);
      gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + .02);
    });
  } catch (e) {}
}

function launchConfetti() {
  const layer = document.getElementById('confetti');
  const colors = ['#ed9cac', '#f4c98d', '#fff0e3', '#c98eb0', '#f7d7df'];
  for (let i = 0; i < 150; i++) {
    const piece = document.createElement('i');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = Math.random() * 1.4 + 's';
    piece.style.animationDuration = (2.6 + Math.random() * 2) + 's';
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 5200);
  }
}

function blowOutCandles() {
  if (candlesBlown) return;
  candlesBlown = true;
  document.querySelectorAll('.flame').forEach((flame, i) => {
    setTimeout(() => flame.classList.add('out'), i * 180);
  });
  document.getElementById('micBtn').textContent = '♡ Wish sent!';
  document.getElementById('micBtn').disabled = true;
  document.getElementById('blowBtn').disabled = true;
  document.getElementById('micStatus').textContent = 'Beautiful! Your wish is on its way, Ammi.';
  document.getElementById('wishMessage').textContent = 'May every beautiful wish of yours come true. ✨';
  document.getElementById('afterWish').classList.add('visible');
  listening = false;
  if (rafId) cancelAnimationFrame(rafId);
  if (micStream) micStream.getTracks().forEach(track => track.stop());
  launchConfetti();
  playNotes([523, 659, 784, 1047], .24);
  showToast('A wish made with love ♡');
}
document.getElementById('blowBtn').addEventListener('click', blowOutCandles);

document.getElementById('micBtn').addEventListener('click', async () => {
  const button = document.getElementById('micBtn');
  const status = document.getElementById('micStatus');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    status.textContent = 'Microphone needs Chrome/Edge on localhost or an HTTPS website.';
    return;
  }
  button.disabled = true;
  status.textContent = 'Please allow microphone permission...';
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    await audioContext.resume();
    const source = audioContext.createMediaStreamSource(micStream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = .25;
    source.connect(analyser);
    micData = new Float32Array(analyser.fftSize);
    frequencyData = new Uint8Array(analyser.frequencyBinCount);
    listening = true;
    button.textContent = '🎙 Listening — blow now';
    status.textContent = 'Mic is ready. Blow towards it for about one second.';
    detectBlow();
  } catch (error) {
    button.disabled = false;
    status.textContent = 'Mic permission denied. Allow it in browser settings, then try again.';
  }
});

function detectBlow() {
  if (!listening || candlesBlown) return;
  analyser.getFloatTimeDomainData(micData);
  analyser.getByteFrequencyData(frequencyData);
  let sum = 0;
  for (let i = 0; i < micData.length; i++) sum += micData[i] * micData[i];
  const rms = Math.sqrt(sum / micData.length);
  let high = 0, total = 0;
  const boundary = Math.floor(frequencyData.length * .4);
  for (let i = 1; i < frequencyData.length; i++) {
    total += frequencyData[i];
    if (i > boundary) high += frequencyData[i];
  }
  const highRatio = total ? high / total : 0;
  const blowing = rms > .035 && highRatio > .32;
  if (blowing) {
    if (!blowStartedAt) blowStartedAt = performance.now();
    if (performance.now() - blowStartedAt > 420) {
      blowOutCandles();
      return;
    }
  } else {
    blowStartedAt = 0;
  }
  rafId = requestAnimationFrame(detectBlow);
}

document.getElementById('openLetter').addEventListener('click', () => {
  document.getElementById('envelopeWrap').classList.add('open');
  setTimeout(() => {
    document.getElementById('letterPaper').classList.add('show');
    document.getElementById('finalMessage').classList.add('show');
    document.getElementById('letterPaper').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    launchConfetti();
    playNotes([784, 988, 1175], .3);
  }, 850);
  document.getElementById('openLetter').textContent = 'Opened with love ♡';
  document.getElementById('openLetter').disabled = true;
});

document.addEventListener('pointermove', event => {
  const glow = document.getElementById('cursorGlow');
  glow.style.left = event.clientX + 'px';
  glow.style.top = event.clientY + 'px';
});

// Ambient star field: subtle twinkling particles, no external library.
const canvas = document.getElementById('universe');
const ctx = canvas.getContext('2d');
let stars = [];
function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  stars = Array.from({ length: Math.min(150, Math.floor(innerWidth * innerHeight / 8500)) }, () => ({
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    radius: Math.random() * 1.5 + .25,
    phase: Math.random() * Math.PI * 2,
    speed: Math.random() * .018 + .004
  }));
}
function drawStars() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  const gradient = ctx.createRadialGradient(innerWidth * .5, innerHeight * .45, 0, innerWidth * .5, innerHeight * .45, Math.max(innerWidth, innerHeight) * .75);
  gradient.addColorStop(0, '#3a2434');
  gradient.addColorStop(1, '#1d121c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, innerWidth, innerHeight);
  stars.forEach(star => {
    star.phase += star.speed;
    const alpha = .18 + (Math.sin(star.phase) + 1) * .3;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,220,230,${alpha})`;
    ctx.fill();
  });
  requestAnimationFrame(drawStars);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
drawStars();
