// ==========================================================================
// STORY.JS — 4 Halaman Lanjutan: Audio Sync, Voice Notes, Tiup Lilin (Klik/Mic),
// & Animasi Bunga ASCII Berwarna ala Python (Tetesan Air -> Pot -> Bunga Dominan Biru)
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  // ------------------------------------------------------------------------
  // 1. PERSISTENT GLOBAL AUDIO SYNC (0ms JEDA DENGAN INDEX & SURPRISE)
  // ------------------------------------------------------------------------
  const sharedAudio = (window.parent && window.parent !== window && window.parent.BirthdayAudio)
    ? window.parent.BirthdayAudio
    : null;
  const fallbackAudio = document.getElementById('storyBgFallback');
  const storyMusicBtn = document.getElementById('storyMusicBtn');
  let isBgPlaying = sharedAudio ? sharedAudio.isPlaying() : false;

  function duckBg(level) {
    if (sharedAudio) {
      sharedAudio.duck(level);
    } else if (fallbackAudio) {
      fallbackAudio.volume = level;
    }
  }

  function restoreBg() {
    if (sharedAudio) {
      sharedAudio.restore();
    } else if (fallbackAudio) {
      fallbackAudio.volume = 1.0;
    }
  }

  if (sharedAudio && storyMusicBtn) {
    sharedAudio.subscribe((playing) => {
      isBgPlaying = playing;
      storyMusicBtn.classList.toggle('playing', playing);
    });

    storyMusicBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sharedAudio.toggle();
    });
  } else if (storyMusicBtn && fallbackAudio) {
    storyMusicBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isBgPlaying) {
        fallbackAudio.pause();
        isBgPlaying = false;
        storyMusicBtn.classList.remove('playing');
      } else {
        fallbackAudio.play().then(() => {
          isBgPlaying = true;
          storyMusicBtn.classList.add('playing');
        }).catch(() => {});
      }
    });
  }

  // ------------------------------------------------------------------------
  // 2. VOICE NOTE PLAYERS (DENGAN AUTO-DUCKING MUSIK LATAR)
  // ------------------------------------------------------------------------
  const vnPlayers = document.querySelectorAll('.vn-player');
  let activeVnAudio = null;
  let activeVnWrap = null;

  function stopAllVn() {
    if (activeVnAudio) {
      activeVnAudio.pause();
      activeVnAudio.currentTime = 0;
    }
    if (activeVnWrap) {
      activeVnWrap.classList.remove('playing');
    }
    activeVnAudio = null;
    activeVnWrap = null;
    restoreBg();
  }

  vnPlayers.forEach(wrap => {
    const audioId = wrap.getAttribute('data-audio');
    const vnEl = document.getElementById(audioId);
    const playBtn = wrap.querySelector('.vn-play-btn');
    const labelEl = wrap.querySelector('.vn-label');
    const defaultLabel = labelEl ? labelEl.textContent : '';

    if (!vnEl || !playBtn) return;

    playBtn.addEventListener('click', () => {
      if (activeVnAudio === vnEl && !vnEl.paused) {
        stopAllVn();
        if (labelEl) labelEl.textContent = defaultLabel;
        return;
      }

      stopAllVn();
      activeVnAudio = vnEl;
      activeVnWrap = wrap;
      duckBg(0.15);

      vnEl.play().then(() => {
        wrap.classList.add('playing');
        if (labelEl) labelEl.textContent = 'sedang diputar...';
      }).catch(() => {
        restoreBg();
        if (labelEl) labelEl.textContent = 'siap diisi file VN';
        setTimeout(() => {
          if (labelEl) labelEl.textContent = defaultLabel;
        }, 2000);
      });
    });

    vnEl.addEventListener('ended', () => {
      wrap.classList.remove('playing');
      if (labelEl) labelEl.textContent = defaultLabel;
      activeVnAudio = null;
      activeVnWrap = null;
      restoreBg();
    });
  });

  // ------------------------------------------------------------------------
  // 3. NAVIGASI 4 HALAMAN (TEXT LINK NEXT & TOMBOL KEMBALI BULAT)
  // ------------------------------------------------------------------------
  const pages = [
    document.getElementById('storyPage1'),
    document.getElementById('storyPage2'),
    document.getElementById('storyPage3'),
    document.getElementById('storyPage4')
  ];
  let currentPage = 1;

  function goToPage(pageNum) {
    stopAllVn();
    stopMicBlow();

    pages.forEach((p, idx) => {
      if (p) p.classList.toggle('active', idx + 1 === pageNum);
    });
    currentPage = pageNum;

    if (pageNum === 4) {
      startAsciiFlowerAnimation();
    } else {
      stopAsciiFlowerAnimation();
    }
  }

  document.querySelectorAll('[data-goto]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = parseInt(link.getAttribute('data-goto'), 10);
      if (target >= 1 && target <= 4) {
        goToPage(target);
      }
    });
  });

  const btnStoryBack = document.getElementById('btnStoryBack');
  if (btnStoryBack) {
    btnStoryBack.addEventListener('click', () => {
      if (currentPage > 1) {
        goToPage(currentPage - 1);
      } else {
        stopAllVn();
        stopMicBlow();
        if (sharedAudio && typeof sharedAudio.navigate === 'function') {
          sharedAudio.navigate('surprise.html');
        } else {
          window.location.href = 'surprise.html';
        }
      }
    });
  }

  const btnBackToSurprise = document.getElementById('btnBackToSurprise');
  if (btnBackToSurprise) {
    btnBackToSurprise.addEventListener('click', (e) => {
      e.preventDefault();
      stopAllVn();
      stopAsciiFlowerAnimation();
      if (sharedAudio && typeof sharedAudio.navigate === 'function') {
        sharedAudio.navigate('surprise.html');
      } else {
        window.location.href = 'surprise.html';
      }
    });
  }

  // ------------------------------------------------------------------------
  // 4. PAGE 2: KUE ULANG TAHUN — TIUP LILIN (KLIK & MIKROFON WEB AUDIO API)
  // ------------------------------------------------------------------------
  const candleFlameAnchor = document.getElementById('candleFlameAnchor');
  const cakeControls = document.getElementById('cakeControls');
  const cakeAfterBlow = document.getElementById('cakeAfterBlow');
  const cakeTitle = document.getElementById('cakeTitle');
  const cakeSub = document.getElementById('cakeSub');
  const btnBlowClick = document.getElementById('btnBlowClick');
  const btnBlowMic = document.getElementById('btnBlowMic');
  const micStatus = document.getElementById('micStatus');

  let isBlownOut = false;
  let micStream = null;
  let micAudioCtx = null;
  let micRafId = null;

  function extinguishCandle() {
    if (isBlownOut) return;
    isBlownOut = true;
    stopMicBlow();

    if (candleFlameAnchor) candleFlameAnchor.classList.add('blown-out');
    if (cakeControls) cakeControls.classList.add('hidden');
    if (cakeTitle) cakeTitle.textContent = 'lilinnya sudah padam';
    if (cakeSub) cakeSub.textContent = '';

    setTimeout(() => {
      if (cakeAfterBlow) cakeAfterBlow.classList.add('visible');
    }, 650);
  }

  function stopMicBlow() {
    if (micRafId) {
      cancelAnimationFrame(micRafId);
      micRafId = null;
    }
    if (micStream) {
      micStream.getTracks().forEach(t => t.stop());
      micStream = null;
    }
    if (micAudioCtx) {
      micAudioCtx.close().catch(() => {});
      micAudioCtx = null;
    }
  }

  if (btnBlowClick) {
    btnBlowClick.addEventListener('click', (e) => {
      e.preventDefault();
      extinguishCandle();
    });
  }

  if (btnBlowMic) {
    btnBlowMic.addEventListener('click', async (e) => {
      e.preventDefault();
      if (isBlownOut) return;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (micStatus) micStatus.textContent = 'mic tidak didukung, klik "tiup lilinnya" ya';
        return;
      }

      try {
        if (micStatus) micStatus.textContent = 'silakan tiup ke arah mic HP kamuu...';
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        micAudioCtx = new AudioCtx();
        const source = micAudioCtx.createMediaStreamSource(micStream);
        const analyser = micAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let blowFrames = 0;

        function detectBlow() {
          if (isBlownOut) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const avg = sum / dataArray.length;

          // Tiupan menghasilkan energi frekuensi merata tinggi
          if (avg > 42) {
            blowFrames++;
            if (blowFrames >= 5) {
              extinguishCandle();
              return;
            }
          } else {
            blowFrames = Math.max(0, blowFrames - 1);
          }
          micRafId = requestAnimationFrame(detectBlow);
        }

        detectBlow();
      } catch (_) {
        if (micStatus) micStatus.textContent = 'izin mic ditolak — klik "tiup lilinnya" aja ya';
      }
    });
  }

  // ------------------------------------------------------------------------
  // 5. PAGE 4 (FINALE): COLORED ASCII FLOWER BLOOM ALA PYTHON/TIKTOK
  //    Tetesan Air -> Percikan ("ngecelak") -> Pot Estetik -> Daun -> Bunga Dominan Biru
  // ------------------------------------------------------------------------
  const asciiCanvas = document.getElementById('asciiFlowerCanvas');
  const asciiCaption = document.getElementById('asciiCaption');
  const btnReplayAscii = document.getElementById('btnReplayAscii');
  let asciiRafId = null;
  let asciiStartTime = 0;

  const COLS = 62;
  const ROWS = 78;
  const RAMP = ' .:-=+*#%@';

  // Offscreen pixel buffer yang kemudian dikonversi menjadi grid ASCII berwarna
  const bufCanvas = document.createElement('canvas');
  bufCanvas.width = COLS;
  bufCanvas.height = ROWS;
  const bctx = bufCanvas.getContext('2d', { willReadFrequently: true });

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function easeOutCubic(t) {
    const u = clamp01(t);
    return 1 - Math.pow(1 - u, 3);
  }

  // Gambar pot keramik estetik dengan gagang lengkung kiri-kanan & kilau hangat
  function drawAestheticPot(ctx, progress) {
    if (progress <= 0) return;
    const p = easeOutCubic(progress);
    const cx = COLS * 0.5;
    const baseY = ROWS * 0.89;
    const topY = baseY - 21 * p;

    ctx.save();

    // Bayangan dasar pot
    ctx.fillStyle = 'rgba(70, 55, 110, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 1.5, 13 * p, 2.2 * p, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gagang lengkung kiri & kanan (ceramic handles)
    if (p > 0.35) {
      const hp = clamp01((p - 0.35) / 0.65);
      ctx.strokeStyle = '#e5a468';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(cx - 10.5 * hp, baseY - 11.5 * hp, 4.2 * hp, Math.PI * 0.55, Math.PI * 1.48);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + 10.5 * hp, baseY - 11.5 * hp, 4.2 * hp, -Math.PI * 0.48, Math.PI * 0.45);
      ctx.stroke();
    }

    // Badan pot keramik melengkung (gradasi ungu-mawar-emas estetik ala referensi)
    const grad = ctx.createLinearGradient(cx - 12, topY, cx + 12, baseY);
    grad.addColorStop(0, '#c27ba0');
    grad.addColorStop(0.35, '#9d6599');
    grad.addColorStop(0.7, '#d98a6c');
    grad.addColorStop(1, '#6e4578');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - 8.5 * p, topY);
    ctx.bezierCurveTo(cx - 14.5 * p, baseY - 13 * p, cx - 12.5 * p, baseY - 3 * p, cx - 7.5 * p, baseY);
    ctx.lineTo(cx + 7.5 * p, baseY);
    ctx.bezierCurveTo(cx + 12.5 * p, baseY - 3 * p, cx + 14.5 * p, baseY - 13 * p, cx + 8.5 * p, topY);
    ctx.closePath();
    ctx.fill();

    // Bibir pot (flared rim) + aksen garis emas
    ctx.fillStyle = '#f2c185';
    ctx.beginPath();
    ctx.ellipse(cx, topY, 9.6 * p, 2.1 * p, 0, 0, Math.PI * 2);
    ctx.fill();

    // Garis ornamen tengah pot
    ctx.strokeStyle = 'rgba(255, 232, 185, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - 10.5 * p, baseY - 10 * p);
    ctx.quadraticCurveTo(cx, baseY - 7.5 * p, cx + 10.5 * p, baseY - 10 * p);
    ctx.stroke();

    ctx.restore();
  }

  // Gambar daun botani melengkung (pakis & eucalyptus estetik)
  function drawBotanicalFoliage(ctx, progress, sway) {
    if (progress <= 0) return;
    const p = easeOutCubic(progress);
    const cx = COLS * 0.5;
    const potTopY = ROWS * 0.89 - 21;

    const fronds = [
      { angle: -1.18, len: 26, color: '#2eb886', leafColor: '#48e5a8' },
      { angle: -0.78, len: 29, color: '#249e78', leafColor: '#56d6b5' },
      { angle: -0.35, len: 31, color: '#2bb07f', leafColor: '#76e8c8' },
      { angle: 0.35, len: 31, color: '#249e78', leafColor: '#56d6b5' },
      { angle: 0.82, len: 29, color: '#2eb886', leafColor: '#48e5a8' },
      { angle: 1.22, len: 25, color: '#1f8a6e', leafColor: '#3fc49e' }
    ];

    fronds.forEach((f, idx) => {
      const fp = clamp01((p - idx * 0.06) / 0.65);
      if (fp <= 0) return;
      const curLen = f.len * fp;
      const ang = f.angle + sway * 0.03 * (idx % 2 === 0 ? 1 : -1);
      const ex = cx + Math.sin(ang) * curLen;
      const ey = potTopY - Math.cos(ang) * curLen;
      const cpx = cx + Math.sin(ang * 0.6) * curLen * 0.55;
      const cpy = potTopY - Math.cos(ang * 0.6) * curLen * 0.65;

      // Tangkai melengkung
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, potTopY + 1);
      ctx.quadraticCurveTo(cpx, cpy, ex, ey);
      ctx.stroke();

      // Helai daun kecil bertingkat (eucalyptus/fern style)
      const pairs = 5;
      for (let k = 1; k <= pairs; k++) {
        const t = (k / (pairs + 0.5)) * fp;
        const lx = (1 - t) * (1 - t) * cx + 2 * (1 - t) * t * cpx + t * t * ex;
        const ly = (1 - t) * (1 - t) * potTopY + 2 * (1 - t) * t * cpy + t * t * ey;
        const leafR = (2.6 - k * 0.25) * fp;

        ctx.fillStyle = f.leafColor;
        ctx.beginPath();
        ctx.ellipse(lx - 2.2, ly - 0.8, leafR, leafR * 0.55, ang - 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(lx + 2.2, ly - 0.8, leafR, leafR * 0.55, ang + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Helper gambar varian bunga spesifik
  function drawRose(ctx, x, y, radius, outerCol, innerCol, p) {
    if (p <= 0) return;
    const r = radius * easeOutCubic(p);
    const petals = 7;
    for (let layer = 0; layer < 2; layer++) {
      const lr = layer === 0 ? r : r * 0.62;
      ctx.fillStyle = layer === 0 ? outerCol : innerCol;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2 + layer * 0.45;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * lr * 0.52, y + Math.sin(a) * lr * 0.52, lr * 0.58, lr * 0.42, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHydrangea(ctx, x, y, radius, colors, p) {
    if (p <= 0) return;
    const ep = easeOutCubic(p);
    const r = radius * ep;
    const florets = 14;
    for (let i = 0; i < florets; i++) {
      const a = i * 2.39996; // Golden angle spiral
      const d = Math.sqrt(i / florets) * r * 0.85;
      const fx = x + Math.cos(a) * d;
      const fy = y + Math.sin(a) * d;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 2.3 * ep, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSunflower(ctx, x, y, radius, p) {
    if (p <= 0) return;
    const r = radius * easeOutCubic(p);
    const petals = 12;
    ctx.fillStyle = '#ffd83b';
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65, r * 0.46, r * 0.22, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b3b18';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c47a2c';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLily(ctx, x, y, radius, col1, col2, p) {
    if (p <= 0) return;
    const r = radius * easeOutCubic(p);
    const petals = 6;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = i % 2 === 0 ? col1 : col2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.62, r * 0.26, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff5b8';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  function renderAsciiFrame(now) {
    if (!asciiCanvas) return;
    const ctx = asciiCanvas.getContext('2d');
    const elapsed = (now - asciiStartTime) / 1000;
    const sway = Math.sin(elapsed * 1.6);

    // 1. Bersihkan buffer offscreen
    bctx.fillStyle = '#000000';
    bctx.fillRect(0, 0, COLS, ROWS);

    const cx = COLS * 0.5;
    const groundY = ROWS * 0.88;

    // PHASE 1: Tetesan Air Jatuh (0.0s - 1.1s) + Percikan ("ngecelak") (1.1s - 1.8s)
    if (elapsed < 1.1) {
      if (asciiCaption) asciiCaption.textContent = 'setetes air jatuh pelan...';
      const t = elapsed / 1.1;
      const dropY = 5 + t * t * (groundY - 7);
      bctx.fillStyle = '#5cd6ff';
      bctx.beginPath();
      bctx.moveTo(cx, dropY - 4);
      bctx.quadraticCurveTo(cx + 3, dropY + 1, cx, dropY + 3);
      bctx.quadraticCurveTo(cx - 3, dropY + 1, cx, dropY - 4);
      bctx.fill();
      bctx.fillStyle = '#d4f6ff';
      bctx.beginPath();
      bctx.arc(cx, dropY + 0.5, 1.1, 0, Math.PI * 2);
      bctx.fill();
    } else if (elapsed < 1.95) {
      if (asciiCaption) asciiCaption.textContent = 'percikan air menumbuhkan sesuatu...';
      const st = (elapsed - 1.1) / 0.85;
      // Ripples & droplets spreading out
      bctx.strokeStyle = `rgba(92, 214, 255, ${1 - st})`;
      bctx.lineWidth = 1.4;
      bctx.beginPath();
      bctx.ellipse(cx, groundY, 3 + st * 17, 1 + st * 3.5, 0, 0, Math.PI * 2);
      bctx.stroke();

      for (let i = 0; i < 8; i++) {
        const ang = -Math.PI * (0.12 + (i / 7) * 0.76);
        const dist = st * 14;
        const px = cx + Math.cos(ang) * dist;
        const py = groundY + Math.sin(ang) * dist * 0.9 + st * st * 6;
        bctx.fillStyle = `rgba(140, 232, 255, ${1 - st})`;
        bctx.beginPath();
        bctx.arc(px, py, 1.2, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    // PHASE 2: Pot Estetik Tumbuh (1.65s - 3.1s)
    if (elapsed >= 1.65) {
      const potP = clamp01((elapsed - 1.65) / 1.45);
      drawAestheticPot(bctx, potP);
    }

    // PHASE 3: Daun & Tangkai Estetik (2.8s - 4.4s)
    if (elapsed >= 2.8) {
      if (elapsed < 4.5 && asciiCaption) asciiCaption.textContent = 'daun dan tangkainya mulai tumbuh...';
      const leafP = clamp01((elapsed - 2.8) / 1.6);
      drawBotanicalFoliage(bctx, leafP, sway);
    }

    // PHASE 4: Rangkaian Berbagai Varian Bunga Mekar (Dominan Biru + Kuning & Merah)
    if (elapsed >= 4.0) {
      if (elapsed < 7.6 && asciiCaption) asciiCaption.textContent = 'bunga-bunga biru mulai bermekaran...';
      else if (asciiCaption) asciiCaption.textContent = 'tumbuh indah khusus buat kamuu, sayangg';

      const sx = sway * 0.65;
      // 1. Hydrangea Biru Besar (Tengah-Kiri — Dominan Biru)
      drawHydrangea(bctx, cx - 10 + sx, 34, 9.5, ['#3b82f6', '#60a5fa', '#93c5fd', '#2563eb'], clamp01((elapsed - 4.0) / 1.1));
      // 2. Hydrangea Biru Langit (Atas-Tengah — Dominan Biru)
      drawHydrangea(bctx, cx + 2 + sx * 0.8, 24, 9.2, ['#38bdf8', '#7dd3fc', '#0284c7', '#bae6fd'], clamp01((elapsed - 4.4) / 1.1));
      // 3. Bunga Lili Biru Elegan (Kanan Atas — Dominan Biru)
      drawLily(bctx, cx + 14 - sx, 31, 8.8, '#2563eb', '#60a5fa', clamp01((elapsed - 4.8) / 1.1));
      // 4. Bunga Matahari Kuning Mencolok (Kiri Atas — Aksen Cerah)
      drawSunflower(bctx, cx - 14 + sx, 23, 8.4, clamp01((elapsed - 5.2) / 1.1));
      // 5. Mawar Merah Mencolok (Tengah Bawah Dekat Bibir Pot — Aksen Romantis)
      drawRose(bctx, cx + 7 - sx * 0.5, 42, 7.6, '#e11d48', '#fb7185', clamp01((elapsed - 5.6) / 1.1));
      // 6. Mawar Biru Royal Besar (Fokus Tengah — Dominan Biru)
      drawRose(bctx, cx - 2 + sx * 0.5, 36, 8.8, '#1d4ed8', '#60a5fa', clamp01((elapsed - 6.0) / 1.1));
      // 7. Lili Biru Muda (Kiri Bawah Dekat Bibir Pot — Dominan Biru)
      drawLily(bctx, cx - 12 + sx * 0.5, 44, 7.2, '#38bdf8', '#93c5fd', clamp01((elapsed - 6.4) / 1.0));
      // 8. Mawar Merah Kecil + Kuncup Biru (Pemanis Sisi Kanan)
      drawRose(bctx, cx + 15 - sx, 43, 6.4, '#f43f5e', '#fda4af', clamp01((elapsed - 6.7) / 1.0));
      drawRose(bctx, cx + 9 + sx * 0.4, 21, 5.6, '#3b82f6', '#bae6fd', clamp01((elapsed - 7.0) / 0.9));
    }

    // 2. Konversi Buffer Piksel ke Grid ASCII Berwarna (Ala ascii_player.py Sobel + Luminance)
    const imgData = bctx.getImageData(0, 0, COLS, ROWS).data;
    ctx.fillStyle = '#06070c';
    ctx.fillRect(0, 0, asciiCanvas.width, asciiCanvas.height);

    const cellW = asciiCanvas.width / COLS;
    const cellH = asciiCanvas.height / ROWS;
    ctx.font = `bold ${Math.floor(cellH + 1)}px "Courier Prime", monospace`;
    ctx.textBaseline = 'top';

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const idx = (y * COLS + x) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];

        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.08) continue;

        // Pilih karakter ASCII berdasarkan kecerahan & tepi sederhana
        let ch = RAMP[Math.min(RAMP.length - 1, Math.floor(lum * RAMP.length))];
        if (x > 0 && x < COLS - 1 && y > 0 && y < ROWS - 1) {
          const lumL = (imgData[(y * COLS + x - 1) * 4] + imgData[(y * COLS + x - 1) * 4 + 1] + imgData[(y * COLS + x - 1) * 4 + 2]) / 765;
          const lumR = (imgData[(y * COLS + x + 1) * 4] + imgData[(y * COLS + x + 1) * 4 + 1] + imgData[(y * COLS + x + 1) * 4 + 2]) / 765;
          const lumU = (imgData[((y - 1) * COLS + x) * 4] + imgData[((y - 1) * COLS + x) * 4 + 1] + imgData[((y - 1) * COLS + x) * 4 + 2]) / 765;
          const lumD = (imgData[((y + 1) * COLS + x) * 4] + imgData[((y + 1) * COLS + x) * 4 + 1] + imgData[((y + 1) * COLS + x) * 4 + 2]) / 765;
          const gx = lumR - lumL;
          const gy = lumD - lumU;
          const mag = Math.hypot(gx, gy);
          if (mag > 0.38) {
            const ang = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
            if (ang < 22.5 || ang >= 157.5) ch = '|';
            else if (ang < 67.5) ch = '/';
            else if (ang < 112.5) ch = '-';
            else ch = '\\';
          }
        }

        // Boost saturasi warna ala ascii_player.py agar bercahaya cantik di latar gelap
        const maxC = Math.max(r, g, b, 1);
        const fr = Math.min(255, Math.round(r * 0.45 + (r * (255 / maxC)) * 0.55));
        const fg = Math.min(255, Math.round(g * 0.45 + (g * (255 / maxC)) * 0.55));
        const fb = Math.min(255, Math.round(b * 0.45 + (b * (255 / maxC)) * 0.55));

        ctx.fillStyle = `rgb(${fr},${fg},${fb})`;
        ctx.fillText(ch, x * cellW, y * cellH);
      }
    }

    asciiRafId = requestAnimationFrame(renderAsciiFrame);
  }

  function startAsciiFlowerAnimation() {
    stopAsciiFlowerAnimation();
    asciiStartTime = performance.now();
    asciiRafId = requestAnimationFrame(renderAsciiFrame);
  }

  function stopAsciiFlowerAnimation() {
    if (asciiRafId) {
      cancelAnimationFrame(asciiRafId);
      asciiRafId = null;
    }
  }

  if (btnReplayAscii) {
    btnReplayAscii.addEventListener('click', (e) => {
      e.preventDefault();
      startAsciiFlowerAnimation();
    });
  }
});
