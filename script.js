// Opsional: isi dengan path/URL file MP3 default jika ingin langsung terpasang (contoh: "lagu.mp3").
const DEFAULT_MP3_URL = "jauh sendiri.mp3";

const MESSAGES = [
"Kadang, hal sederhana bisa terasa begitu istimewa.",
  "Dan entah bagaimana, kamu jadi salah satunya.",
  "Aku suka caramu membuat hari biasa terasa berbeda.",
  "Semoga kamu selalu punya alasan untuk selalu tersenyum.",
  "Aku seneng ketika kamu bercerita.",
  "Meskipun terkadang, ada rasa cemburu ketika itu bukan aku.",
  "Tapi aku tetap suka dengerin hal-hal yang ngebuat kamu bahagia.",
  "Aku ingin kamu tahu, bahwa kehadiranmu punya arti tersendiri.",
  "Bahkan di hari-hari yang biasa aja, kamu bisa menjadi alasanku untuk tersenyum.",
  "Sering nahan untuk enggak manggil kamu Sayang",
  "Sedih emang tapi aku juga paham kecilnya posisiku.",
  "Aku cuma takut",
  "Takut gak bisa bahagiain keinginanmu",
  "Iya emang aku cuma seperti pengecut",
  "Seorang pecundang yg gak tahu bagaimana caranya memulai",
  "Karna bagiku, ga akan pernah ada kata berakhir ketika aku sudah memulai",
  "Dan Kamu...",
  "Kamu terlalu hebat untuk bisa aku bayangkan.",
  "Dan yahh... aku masih jauh untuk bisa pantas dengan itu",
  "Kalau suatu hari dunia terasa terlalu berat, semoga kamu ingat bahwa kamu tidak harus selalu terlihat kuat.",
  "Kamu boleh lelah, boleh sedih, dan boleh punya hari yang tidak baik-baik saja.",
  "Jangan terlalu keras pada dirimu sendiri, ya.",
  "Karena ada begitu banyak hal baik dalam dirimu yang mungkin belum kamu sadari.",
  "Dan aku harap, kamu tidak pernah lupa betapa berharganya dirimu.",
  "Jangan lupa, kamu itu berharga.",
  "Sementara aku..",
  "Hanyalah orang yg tak punya arti apa-apa",
  "Semoga kamu selalu Bahagia yaa..",
  "Bisa menemukan apapun yg kamu inginkan",
  "Terima kasih :)",
  "And I'm really glad I know you. ♡"
];

// Waktu tahan tiap kalimat (ms)
const MESSAGE_HOLD = 7000;
const MESSAGE_FADE_OUT = 950;

const intro = document.getElementById("intro");
const surprise = document.getElementById("surprise");
const letterCard = document.getElementById("letterCard");
const cinemaBackdrop = document.getElementById("cinemaBackdrop");
const garden = document.getElementById("garden");
const rose = document.getElementById("rose");
const messageArea = document.getElementById("messageArea");
const messageLine = document.getElementById("messageLine");
const messageProgress = document.getElementById("messageProgress");
const ending = document.getElementById("ending");
const musicButton = document.getElementById("musicButton");
const mp3Button = document.getElementById("mp3Button");
const mp3Input = document.getElementById("mp3Input");
const musicStatus = document.getElementById("musicStatus");

let sceneTimer = null;
let messageTimer = null;
let fadeTimer = null;
let petalInterval = null;

// Audio state (MP3 player + Web Audio fallback melody)
let mp3Audio = null;
let currentMp3Url = null;
let currentTrackName = "";
let usingMp3 = false;

let audioContext = null;
let masterGain = null;
let musicOn = false;
let melodyTimer = null;
let noteIndex = 0;

const melody = [
  261.63, 329.63, 392.00, 329.63, 293.66, 349.23, 440.00, 392.00,
  261.63, 329.63, 392.00, 523.25, 440.00, 392.00, 349.23, 329.63
];

function clearAllTimers() {
  window.clearTimeout(sceneTimer);
  window.clearTimeout(messageTimer);
  window.clearTimeout(fadeTimer);
  if (petalInterval) {
    window.clearInterval(petalInterval);
    petalInterval = null;
  }
}

function buildProgress() {
  messageProgress.innerHTML = "";
  MESSAGES.forEach((_, index) => {
    const dot = document.createElement("span");
    if (index === 0) dot.classList.add("active");
    messageProgress.appendChild(dot);
  });
}

function showMessage(index) {
  if (index >= MESSAGES.length) {
    messageArea.classList.add("hidden");
    garden.classList.add("is-ending");
    ending.classList.remove("hidden");
    return;
  }

  messageLine.classList.remove("fade-in", "fade-out");
  void messageLine.offsetWidth;
  messageLine.textContent = MESSAGES[index];
  messageLine.classList.add("fade-in");

  [...messageProgress.children].forEach((dot, dotIndex) => {
    dot.classList.toggle("active", dotIndex === index);
  });

  // Fade out softly before revealing the next line (K-drama subtitle feel)
  fadeTimer = window.setTimeout(() => {
    messageLine.classList.remove("fade-in");
    messageLine.classList.add("fade-out");
  }, MESSAGE_HOLD);

  messageTimer = window.setTimeout(() => showMessage(index + 1), MESSAGE_HOLD + MESSAGE_FADE_OUT);
}

/* ---------- Music Engine (MP3 + Web Audio Fallback) ---------- */

function formatTrackName(name) {
  const clean = name.replace(/\.[^/.]+$/, "");
  return clean.length > 28 ? `${clean.slice(0, 28)}…` : clean;
}

function setStatus(text) {
  musicStatus.innerHTML = `<span class="music-dot"></span> ${text}`;
}

function stopFallbackMelody() {
  if (melodyTimer) {
    window.clearInterval(melodyTimer);
    melodyTimer = null;
  }
  if (masterGain && audioContext) {
    masterGain.gain.setTargetAtTime(0.0001, audioContext.currentTime, 0.08);
  }
}

function playTone(frequency, startAt, duration = 1.15, volume = 0.065) {
  if (!audioContext || !masterGain) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(masterGain);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.04);
}

function loadMp3Source(url, trackName, isObjectUrl = false) {
  stopFallbackMelody();

  if (mp3Audio) {
    mp3Audio.pause();
    mp3Audio = null;
  }
  if (currentMp3Url) {
    URL.revokeObjectURL(currentMp3Url);
    currentMp3Url = null;
  }
  if (isObjectUrl) {
    currentMp3Url = url;
  }

  mp3Audio = new Audio(url);
  mp3Audio.loop = true;
  mp3Audio.volume = 0.72;
  currentTrackName = formatTrackName(trackName);
  usingMp3 = true;
}

function startMusic() {
  if (usingMp3 && mp3Audio) {
    stopFallbackMelody();
    mp3Audio.play()
      .then(() => {
        musicOn = true;
        musicButton.textContent = "Ⅱ  Pause music";
        setStatus(`♪ ${currentTrackName}`);
      })
      .catch(() => {
        musicOn = false;
        musicButton.textContent = "▶  Play music";
        setStatus("Tap Play untuk memutar MP3");
      });
    return;
  }

  const AudioAPI = window.AudioContext || window.webkitAudioContext;
  if (!AudioAPI) {
    musicStatus.textContent = "Audio belum didukung oleh browser ini.";
    return;
  }

  if (!audioContext) {
    audioContext = new AudioAPI();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.65;
    masterGain.connect(audioContext.destination);
  }

  audioContext.resume();
  masterGain.gain.setTargetAtTime(0.65, audioContext.currentTime, 0.12);
  musicOn = true;
  musicButton.textContent = "Ⅱ  Pause music";
  setStatus("little melody is playing");

  if (melodyTimer) clearInterval(melodyTimer);
  noteIndex = 0;

  const nextNote = () => {
    if (!musicOn || usingMp3) return;
    const now = audioContext.currentTime;
    playTone(melody[noteIndex % melody.length], now, 1.25, 0.055);
    if (noteIndex % 4 === 0) {
      playTone(melody[(noteIndex + 2) % melody.length] / 2, now, 1.4, 0.025);
    }
    noteIndex++;
  };

  nextNote();
  melodyTimer = window.setInterval(nextNote, 690);
}

function pauseMusic() {
  musicOn = false;
  if (usingMp3 && mp3Audio) {
    mp3Audio.pause();
  }
  stopFallbackMelody();
  musicButton.textContent = "▶  Play music";
  setStatus(usingMp3 ? `paused · ${currentTrackName}` : "music is paused");
}

/* ---------- Cinematic Falling Petals ---------- */

function spawnPetal() {
  const petal = document.createElement("span");
  const size = 9 + Math.random() * 11;
  const drift = Math.random() * 220 - 110;
  const driftMid = drift * 0.45 + (Math.random() * 50 - 25);

  petal.className = "petal-flake";
  petal.style.width = `${size}px`;
  petal.style.height = `${size * 0.72}px`;
  petal.style.left = `${Math.random() * 100}vw`;
  petal.style.setProperty("--drift-mid", `${driftMid}px`);
  petal.style.setProperty("--drift", `${drift}px`);
  petal.style.animationDuration = `${7.5 + Math.random() * 5.5}s`;
  petal.style.animationDelay = `${Math.random() * 0.4}s`;
  document.body.appendChild(petal);

  window.setTimeout(() => petal.remove(), 14500);
}

function startPetalShower() {
  // Initial dreamy burst right as camera zooms in
  for (let i = 0; i < 12; i++) {
    window.setTimeout(spawnPetal, i * 180);
  }
  // Keep gentle petals drifting throughout the ending scene
  petalInterval = window.setInterval(() => {
    spawnPetal();
    if (Math.random() > 0.55) spawnPetal();
  }, 650);
}

/* ---------- Scene Director ---------- */

function startSurprise() {
  clearAllTimers();
  document.querySelectorAll(".petal-flake").forEach((el) => el.remove());

  intro.classList.add("hidden");
  surprise.classList.remove("hidden");
  messageArea.classList.remove("hidden");
  ending.classList.add("hidden");

  letterCard.classList.remove("is-cinematic");
  cinemaBackdrop.classList.remove("is-active");
  garden.classList.remove("is-cinematic", "is-ending");

  messageLine.classList.remove("fade-in", "fade-out");
  messageLine.textContent = "";
  buildProgress();

  rose.classList.remove("is-growing");
  void rose.offsetWidth;
  rose.classList.add("is-growing");

  startMusic();

  // After the stem grows and rose finishes blooming (~4s), pull camera closer & drop petals
  sceneTimer = window.setTimeout(() => {
    letterCard.classList.add("is-cinematic");
    cinemaBackdrop.classList.add("is-active");
    garden.classList.add("is-cinematic");
    startPetalShower();
  }, 4000);

  // Reveal the first romantic line right as the zoom settles
  messageTimer = window.setTimeout(() => showMessage(0), 5300);
}

/* ---------- Events ---------- */

if (DEFAULT_MP3_URL) {
  loadMp3Source(DEFAULT_MP3_URL, DEFAULT_MP3_URL.split("/").pop() || "background.mp3", false);
}

document.getElementById("openButton").addEventListener("click", startSurprise);
musicButton.addEventListener("click", () => (musicOn ? pauseMusic() : startMusic()));

mp3Button.addEventListener("click", () => mp3Input.click());
mp3Input.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const objectUrl = URL.createObjectURL(file);
  loadMp3Source(objectUrl, file.name, true);
  startMusic();
  mp3Input.value = "";
});

document.getElementById("replayButton").addEventListener("click", () => {
  if (usingMp3 && mp3Audio) {
    mp3Audio.currentTime = 0;
  }
  startSurprise();
});
