// ==========================================================================
// STORY.JS — 4 Halaman Lanjutan:
// 1. Persistent Audio Sync + Auto-Play VN dengan Subtitle Typewriter Tersinkron
// 2. Kue Ulang Tahun Multi-Layer Fire + Tiup Klik & Mic
// 3. True 3D Z-Buffered Rotating Colored ASCII Flower Engine (104x132 High-Detail)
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
  // 2. AUTO-PLAY VOICE NOTE + SUBTITLE TYPEWRITER TERSINKRON DURASI SUARA
  // ------------------------------------------------------------------------
  const vnAudio1 = document.getElementById('vnAudio1');
  const vnAudio3 = document.getElementById('vnAudio3');
  const subtitlePage1 = document.getElementById('subtitlePage1');
  const subtitlePage3 = document.getElementById('subtitlePage3');

  let activeVn = null;
  let subtitleRafId = null;
  let fallbackStartTime = 0;
  let activeSubNodes = [];
  let activeTotalChars = 0;

  function stopAutoVnAndSubtitle() {
    if (subtitleRafId) {
      cancelAnimationFrame(subtitleRafId);
      subtitleRafId = null;
    }
    if (activeVn) {
      activeVn.pause();
      activeVn.currentTime = 0;
      activeVn = null;
    }
    activeSubNodes.forEach(n => n.el.classList.remove('typing-active'));
    activeSubNodes = [];
    restoreBg();
  }

  function renderSubtitleProgress(progress01) {
    const clamped = progress01 < 0 ? 0 : (progress01 > 1 ? 1 : progress01);
    const targetChars = Math.floor(clamped * activeTotalChars);
    let remaining = targetChars;
    let activeMarked = false;

    for (let i = 0; i < activeSubNodes.length; i++) {
      const node = activeSubNodes[i];
      node.el.classList.remove('typing-active');
      if (remaining >= node.text.length) {
        node.el.textContent = node.text;
        remaining -= node.text.length;
      } else if (remaining > 0) {
        node.el.textContent = node.text.slice(0, remaining);
        if (!activeMarked && clamped < 1) {
          node.el.classList.add('typing-active');
          activeMarked = true;
        }
        remaining = 0;
      } else {
        node.el.textContent = '';
      }
    }
  }

  function startAutoVnForPage(vnEl, containerEl) {
    stopAutoVnAndSubtitle();
    if (!containerEl) return;

    const els = Array.from(containerEl.querySelectorAll('[data-sub]'));
    activeSubNodes = els.map(el => {
      el.textContent = '';
      return { el, text: el.getAttribute('data-sub') || '' };
    });
    activeTotalChars = activeSubNodes.reduce((acc, n) => acc + n.text.length, 0);

    if (!vnEl) return;
    activeVn = vnEl;
    vnEl.currentTime = 0;
    duckBg(0.14);

    fallbackStartTime = performance.now();
    let audioActuallyPlaying = false;

    const tryPlay = () => {
      vnEl.play().then(() => {
        audioActuallyPlaying = true;
      }).catch(() => {
        // Jika browser meminta 1 sentuhan user, langsung play saat disentuh pertama kali
        const resumeOnce = () => {
          if (activeVn === vnEl && vnEl.paused) {
            vnEl.play().then(() => { audioActuallyPlaying = true; }).catch(() => {});
          }
          document.removeEventListener('click', resumeOnce);
          document.removeEventListener('touchstart', resumeOnce);
        };
        document.addEventListener('click', resumeOnce, { once: true });
        document.addEventListener('touchstart', resumeOnce, { once: true });
      });
    };

    tryPlay();

    vnEl.onended = () => {
      renderSubtitleProgress(1);
      restoreBg();
    };

    function tickSubtitle(now) {
      if (activeVn !== vnEl) return;

      if (audioActuallyPlaying && vnEl.duration && isFinite(vnEl.duration) && vnEl.duration > 0) {
        // Selesai mengetik di ~94% durasi audio agar kalimat terakhir pas selesai dibaca saat suara habis
        const ratio = vnEl.currentTime / (vnEl.duration * 0.94);
        renderSubtitleProgress(ratio);
        if (vnEl.ended) {
          renderSubtitleProgress(1);
          return;
        }
      } else {
        // Fallback halus sambil menunggu metadata durasi audio
        const elapsedSec = (now - fallbackStartTime) / 1000;
        const estDur = Math.max(12, activeTotalChars * 0.055);
        renderSubtitleProgress(elapsedSec / estDur);
      }

      subtitleRafId = requestAnimationFrame(tickSubtitle);
    }

    subtitleRafId = requestAnimationFrame(tickSubtitle);
  }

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
    stopAutoVnAndSubtitle();
    stopMicBlow();

    pages.forEach((p, idx) => {
      if (p) p.classList.toggle('active', idx + 1 === pageNum);
    });
    currentPage = pageNum;

    if (pageNum === 1) {
      startAutoVnForPage(vnAudio1, subtitlePage1);
    } else if (pageNum === 3) {
      startAutoVnForPage(vnAudio3, subtitlePage3);
    }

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
        stopAutoVnAndSubtitle();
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
      stopAutoVnAndSubtitle();
      stopAsciiFlowerAnimation();
      if (sharedAudio && typeof sharedAudio.navigate === 'function') {
        sharedAudio.navigate('surprise.html');
      } else {
        window.location.href = 'surprise.html';
      }
    });
  }

  // Mulai VN pertama & subtitle otomatis begitu masuk Page 1!
  startAutoVnForPage(vnAudio1, subtitlePage1);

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
  // 5. PAGE 4 (FINALE): TRUE 3D Z-BUFFERED ROTATING ASCII FLOWER BLOOM (104x132)
  //    Tetes Hujan -> Gelombang & Serpihan Percikan -> Pot Kecil Berputar ->
  //    Batang Bercabang Naik -> 8 Spesies Bunga Berbeda Mekar Menghadap Kamera
  // ------------------------------------------------------------------------
  const asciiCanvas = document.getElementById('asciiFlowerCanvas');
  const asciiCaption = document.getElementById('asciiCaption');
  const btnReplayAscii = document.getElementById('btnReplayAscii');
  let asciiRafId = null;
  let asciiStartTime = 0;

  const COLS = 104;
  const ROWS = 132;
  const SIZE = COLS * ROWS;
  const RAMP = ' .:-=+*#%@';

  const zBuf = new Float32Array(SIZE);
  const rBuf = new Uint8Array(SIZE);
  const gBuf = new Uint8Array(SIZE);
  const bBuf = new Uint8Array(SIZE);
  const chBuf = new Uint8Array(SIZE); // 0 = auto lum/edge, else charCode override

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOutCubic(t) { const u = clamp01(t); return 1 - Math.pow(1 - u, 3); }
  function easeOutBack(t) {
    const u = clamp01(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
  }

  function clearBuffers() {
    zBuf.fill(-9999);
    rBuf.fill(0);
    gBuf.fill(0);
    bBuf.fill(0);
    chBuf.fill(0);
  }

  // Proyeksi 3D -> 2D dengan rotasi Y (rotY) dan sedikit kemiringan kamera X (tiltX)
  const CAM_DIST = 115;
  const FOV = 128;
  const TILT_X = 0.22;
  const COS_TX = Math.cos(TILT_X);
  const SIN_TX = Math.sin(TILT_X);

  function plot3D(wx, wy, wz, rotY, r, g, b, radius, forceChar) {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    // Rotasi sekitar sumbu Y (pot & seluruh rangkaian ikut berputar!)
    const rx = wx * cosY + wz * sinY;
    const rz0 = -wx * sinY + wz * cosY;

    // Sedikit tilt kamera agar terlihat kedalaman 3D
    const ry = wy * COS_TX - rz0 * SIN_TX;
    const rz = wy * SIN_TX + rz0 * COS_TX;

    const depth = CAM_DIST + rz;
    if (depth < 12) return;

    const scale = FOV / depth;
    const sx = COLS * 0.5 + rx * scale;
    const sy = ROWS * 0.78 - ry * scale;

    // Pencahayaan 3D halus (lebih terang di depan/kiri-atas)
    const shade = clamp01(0.62 + (rz / 48) * 0.35 + (ry / 90) * 0.18);
    const sr = Math.min(255, Math.round(r * shade));
    const sg = Math.min(255, Math.round(g * shade));
    const sb = Math.min(255, Math.round(b * shade));

    const rad = radius || 0.75;
    const x0 = Math.max(0, Math.floor(sx - rad));
    const x1 = Math.min(COLS - 1, Math.ceil(sx + rad));
    const y0 = Math.max(0, Math.floor(sy - rad));
    const y1 = Math.min(ROWS - 1, Math.ceil(sy + rad));
    const rad2 = rad * rad;

    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = px - sx;
        const dy = py - sy;
        if (dx * dx + dy * dy > rad2) continue;
        const idx = py * COLS + px;
        if (rz > zBuf[idx]) {
          zBuf[idx] = rz;
          rBuf[idx] = sr;
          gBuf[idx] = sg;
          bBuf[idx] = sb;
          chBuf[idx] = forceChar || 0;
        }
      }
    }
  }

  // Gambar garis/tangkai 3D melengkung (Bezier kuadratik)
  function drawCurve3D(p0, p1, p2, rotY, progress, r, g, b, thickness) {
    const steps = 26;
    const maxStep = Math.floor(steps * clamp01(progress));
    for (let i = 0; i <= maxStep; i++) {
      const t = i / steps;
      const omt = 1 - t;
      const x = omt * omt * p0[0] + 2 * omt * t * p1[0] + t * t * p2[0];
      const y = omt * omt * p0[1] + 2 * omt * t * p1[1] + t * t * p2[1];
      const z = omt * omt * p0[2] + 2 * omt * t * p1[2] + t * t * p2[2];
      plot3D(x, y, z, rotY, r, g, b, thickness * (1 - t * 0.25));
    }
  }

  // Gambar pot keramik kecil estetik 3D dengan gagang melengkung yang ikut berputar
  function drawPot3D(rotY, p) {
    if (p <= 0) return;
    const ep = easeOutBack(p);
    const potH = 16.5 * ep;

    // Permukaan putar pot (Lathe 3D)
    for (let yi = 0; yi <= 22; yi++) {
      const v = yi / 22;
      const y = v * potH - 12;
      // Profil keramik estetik: alas ramping -> perut bulat anggun -> leher -> bibir mekar
      const rad = (5.4 + Math.sin(v * Math.PI * 0.92) * 3.8 + (v > 0.85 ? (v - 0.85) * 9.5 : 0)) * ep;
      const segs = 30;
      for (let si = 0; si < segs; si++) {
        const a = (si / segs) * Math.PI * 2;
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad;

        // Warna keramik estetik: gradasi ungu-terakota + garis emas di tengah & bibir
        let r = 186, g = 114, b = 152;
        if (v > 0.88) { r = 244; g = 196; b = 132; }
        else if (Math.abs(v - 0.52) < 0.06) { r = 238; g = 186; b = 122; }
        else {
          r = Math.round(145 + v * 65);
          g = Math.round(84 + Math.sin(v * 3.1) * 44);
          b = Math.round(138 + (1 - v) * 40);
        }
        plot3D(x, y, z, rotY, r, g, b, 0.95);
      }
    }

    // Dua gagang lengkung 3D di kiri & kanan pot (ikut berputar!)
    if (p > 0.35) {
      const hp = clamp01((p - 0.35) / 0.65);
      for (const side of [-1, 1]) {
        for (let i = 0; i <= 14; i++) {
          const t = (i / 14) * hp;
          const ang = -Math.PI * 0.45 + t * Math.PI * 0.9;
          const x = side * (8.4 + Math.cos(ang) * 3.1) * ep;
          const y = (-4.5 + Math.sin(ang) * 4.2) * ep;
          plot3D(x, y, 0, rotY, 240, 180, 118, 0.9);
        }
      }
    }
  }

  // Gambar daun botani estetik 3D (helai daun eucalyptus & pakis melengkung)
  function drawLeaf3D(baseX, baseY, baseZ, dirX, dirY, dirZ, rotY, p) {
    if (p <= 0) return;
    const ep = easeOutCubic(p);
    const len = 7.5 * ep;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const spread = Math.sin(t * Math.PI) * 1.9 * ep;
      const lx = baseX + dirX * len * t;
      const ly = baseY + dirY * len * t - t * t * 1.4;
      const lz = baseZ + dirZ * len * t;
      const r = Math.round(45 + t * 55);
      const g = Math.round(175 + t * 65);
      const b = Math.round(135 + t * 45);
      plot3D(lx, ly, lz, rotY, r, g, b, 0.7 + spread * 0.35);
    }
  }

  // 8 Spesies Bunga 3D Berbeda (masing-masing punya orientasi normal menghadap keluar)
  function drawFlowerSpecies3D(spec, rotY, p) {
    if (p <= 0) return;
    const ep = easeOutBack(p);
    const [fx, fy, fz] = spec.tip;
    // Arah hadap bunga (normal keluar sesuai sudut azimuth saat ia tumbuh menghadap kamera!)
    const nx = Math.sin(spec.faceAngle);
    const nz = Math.cos(spec.faceAngle);
    const ny = 0.28;
    // Basis ortonormal lokal bunga (u, v, n)
    const ux = Math.cos(spec.faceAngle);
    const uz = -Math.sin(spec.faceAngle);
    const vx = -nx * ny;
    const vy = 0.96;
    const vz = -nz * ny;

    function localPt(lu, lv, ln, r, g, b, rad, ch) {
      const wx = fx + ux * lu + vx * lv + nx * ln;
      const wy = fy + vy * lv + ny * ln;
      const wz = fz + uz * lu + vz * lv + nz * ln;
      plot3D(wx, wy, wz, rotY, r, g, b, rad, ch);
    }

    const R = spec.radius * ep;

    if (spec.type === 'hydrangea') {
      // Kubah 3D 26 kuntum bintang biru royal
      for (let i = 0; i < 26; i++) {
        const a = i * 2.39996;
        const dist = Math.sqrt(i / 26) * R;
        const dome = Math.sqrt(Math.max(0, 1 - (dist / (R + 0.1)) ** 2)) * R * 0.55;
        const lu = Math.cos(a) * dist;
        const lv = Math.sin(a) * dist;
        const c = i % 3 === 0 ? [96, 175, 255] : (i % 3 === 1 ? [48, 122, 248] : [165, 212, 255]);
        localPt(lu, lv, dome, c[0], c[1], c[2], 1.35);
      }
    } else if (spec.type === 'blueRose') {
      // Mawar biru spiral 3D berlapis mangkuk
      for (let i = 0; i < 38; i++) {
        const t = i / 38;
        const a = t * Math.PI * 5.2;
        const dist = t * R;
        const cup = (1 - t) * R * 0.45 + Math.sin(a * 2) * 0.6;
        const r = Math.round(35 + (1 - t) * 145);
        const g = Math.round(115 + (1 - t) * 115);
        const b = 255;
        localPt(Math.cos(a) * dist, Math.sin(a) * dist, cup, r, g, b, 1.25);
      }
    } else if (spec.type === 'sunflower') {
      // Bunga Matahari kuning cerah + pusat biji cokelat Fibonacci
      for (let pIdx = 0; pIdx < 16; pIdx++) {
        const a = (pIdx / 16) * Math.PI * 2;
        for (let k = 1; k <= 5; k++) {
          const d = R * (0.42 + k * 0.14);
          localPt(Math.cos(a) * d, Math.sin(a) * d, -k * 0.18, 255, 218 - k * 8, 42, 1.05);
        }
      }
      for (let i = 0; i < 16; i++) {
        const a = i * 2.39996;
        const d = Math.sqrt(i / 16) * R * 0.44;
        localPt(Math.cos(a) * d, Math.sin(a) * d, 0.9, 130, 72, 28, 1.0);
      }
    } else if (spec.type === 'blueLily') {
      // Lili biru 6 kelopak panjang melengkung ke luar + benang sari emas
      for (let pIdx = 0; pIdx < 6; pIdx++) {
        const a = (pIdx / 6) * Math.PI * 2;
        for (let k = 1; k <= 7; k++) {
          const t = k / 7;
          const d = R * t * 1.15;
          const curl = Math.sin(t * Math.PI) * 2.4 - t * t * 2.1;
          localPt(Math.cos(a) * d, Math.sin(a) * d, curl, 40 + t * 90, 165 + t * 70, 255, 1.15 - t * 0.35);
        }
      }
      for (let s = 0; s < 4; s++) {
        const a = (s / 4) * Math.PI * 2 + 0.4;
        localPt(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 2.8, 255, 232, 120, 0.85);
      }
    } else if (spec.type === 'redTulip') {
      // Tulip merah kuncup 3D melengkung ke atas
      for (let pIdx = 0; pIdx < 6; pIdx++) {
        const a = (pIdx / 6) * Math.PI * 2;
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const radRing = Math.sin(t * Math.PI * 0.85) * R * 0.62;
          const h = t * R * 1.25;
          localPt(Math.cos(a) * radRing, h - R * 0.3, Math.sin(a) * radRing * 0.8, 240, 38 + t * 55, 82 + t * 40, 1.15);
        }
      }
    } else if (spec.type === 'bellflower') {
      // Bunga lonceng biru-indigo menggantung anggun
      for (let pIdx = 0; pIdx < 5; pIdx++) {
        const a = (pIdx / 5) * Math.PI * 2;
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const flare = (0.25 + t * t * 0.95) * R * 0.85;
          const ln = t * R * 0.9;
          localPt(Math.cos(a) * flare, Math.sin(a) * flare, ln, 105 + t * 75, 130 + t * 85, 255, 1.05);
        }
      }
    } else if (spec.type === 'iceDahlia') {
      // Dahlia biru-putih geometris 2 cincin kelopak runcing
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 12 : 8;
        const rMax = ring === 0 ? R : R * 0.62;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + ring * 0.3;
          for (let k = 1; k <= 5; k++) {
            const t = k / 5;
            const c = ring === 0 ? [56, 189, 248] : [224, 244, 255];
            localPt(Math.cos(a) * rMax * t, Math.sin(a) * rMax * t, ring * 1.4, c[0], c[1], c[2], 1.0);
          }
        }
      }
    } else {
      // Peony merah-koral mekar lebar dengan pusat gelap
      for (let i = 0; i < 30; i++) {
        const t = i / 30;
        const a = i * 2.39996;
        const d = Math.sqrt(t) * R;
        const ruffle = Math.sin(a * 3) * 1.1;
        localPt(Math.cos(a) * d, Math.sin(a) * d, ruffle, 250, 74 + t * 60, 118 + t * 40, 1.2);
      }
      localPt(0, 0, 1.4, 120, 20, 40, 1.3);
    }
  }

  // Definisi 8 bunga unik pada cabang yang tumbuh naik & menghadap kamera persis saat giliran mekarnya!
  const ROT_SPEED = 0.62; // rad/detik
  const ROT_START = 1.65;

  const FLOWER_SPECS = [
    { type: 'blueRose',   spawn: 3.1, tip: [0, 36, 11],    ctrl: [0, 18, 6],    radius: 7.4 },
    { type: 'hydrangea',  spawn: 4.1, tip: [11, 31, 6],    ctrl: [6, 16, 4],    radius: 7.8 },
    { type: 'sunflower',  spawn: 5.1, tip: [-11, 39, 5],   ctrl: [-5, 20, 2],   radius: 7.6 },
    { type: 'blueLily',   spawn: 6.1, tip: [8, 45, -8],    ctrl: [4, 24, -4],   radius: 7.5 },
    { type: 'redTulip',   spawn: 7.1, tip: [-10, 29, -8],  ctrl: [-5, 14, -4],  radius: 6.8 },
    { type: 'iceDahlia',  spawn: 8.0, tip: [1, 50, 2],     ctrl: [0, 28, 1],    radius: 7.2 },
    { type: 'bellflower', spawn: 8.9, tip: [-13, 34, 1],   ctrl: [-7, 18, 1],   radius: 6.6 },
    { type: 'peony',      spawn: 9.8, tip: [13, 35, -1],   ctrl: [7, 18, -1],   radius: 6.8 }
  ].map(f => {
    // Hitung sudut hadap lokal agar tepat saat t = f.spawn, bunga menghadap langsung ke depan (+Z kamera)!
    const rotAtSpawn = (f.spawn - ROT_START) * ROT_SPEED;
    return Object.assign({}, f, { faceAngle: -rotAtSpawn });
  });

  function renderAsciiFrame(now) {
    if (!asciiCanvas) return;
    const ctx = asciiCanvas.getContext('2d');
    const elapsed = (now - asciiStartTime) / 1000;
    const rotY = elapsed > ROT_START ? (elapsed - ROT_START) * ROT_SPEED : 0;

    clearBuffers();

    // PHASE 1: Hujan Halus + Tetesan Air Hujan Jatuh & Percikan ("ngecelak")
    if (elapsed < 1.15) {
      if (asciiCaption) asciiCaption.textContent = 'tetesan air hujan jatuh perlahan...';
      // 5 garis hujan latar tipis
      for (let i = 0; i < 5; i++) {
        const rx = -22 + i * 11 + Math.sin(i * 3) * 3;
        const ry = 65 - ((elapsed * 75 + i * 23) % 78);
        plot3D(rx, ry, 0, 0, 70, 145, 210, 0.5, 124); // '|'
      }
      // Tetesan hujan utama (teardrop jatuh dengan ekor cahaya)
      const t = elapsed / 1.15;
      const dropY = 66 - t * t * 78;
      for (let tail = 0; tail < 6; tail++) {
        plot3D(0, dropY + tail * 1.8, 0, 0, 110 + tail * 10, 215, 255, 1.1 - tail * 0.14);
      }
      plot3D(0, dropY, 0, 0, 225, 248, 255, 1.5);
    } else if (elapsed < 2.25) {
      if (asciiCaption) asciiCaption.textContent = 'airnya memercik, benih kecil mulai hidup...';
      const st = (elapsed - 1.15) / 1.1;
      // 3 Gelombang riak air konsentris 3D
      for (let w = 0; w < 3; w++) {
        const wt = clamp01(st * 1.35 - w * 0.22);
        if (wt <= 0 || wt >= 1) continue;
        const rad = 2 + wt * 22;
        const alpha = 1 - wt;
        for (let s = 0; s < 32; s++) {
          const a = (s / 32) * Math.PI * 2;
          plot3D(Math.cos(a) * rad, -12, Math.sin(a) * rad, rotY, Math.round(95 * alpha), Math.round(215 * alpha), Math.round(255 * alpha), 0.75);
        }
      }
      // 18 Serpihan muncratan air balistik
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + (i % 2) * 0.2;
        const spd = 12 + (i % 4) * 4.5;
        const vy0 = 22 + (i % 3) * 6;
        const px = Math.cos(ang) * spd * st;
        const pz = Math.sin(ang) * spd * st;
        const py = -12 + vy0 * st - 34 * st * st;
        if (py >= -13) {
          const fade = 1 - st;
          plot3D(px, py, pz, rotY, Math.round(165 * fade), Math.round(235 * fade), Math.round(255 * fade), 0.9);
        }
      }
    }

    // PHASE 2: Pot Kecil Estetik Muncul & Mulai Berputar 3D
    if (elapsed >= 1.65) {
      const potP = clamp01((elapsed - 1.65) / 1.3);
      drawPot3D(rotY, potP);
    }

    // PHASE 3: Batang Utama Naik & Bercabang ke Atas + Daun Botani
    if (elapsed >= 2.4) {
      if (elapsed < 3.6 && asciiCaption) asciiCaption.textContent = 'potnya berputar, batang bercabang mulai tumbuh...';
      const trunkP = clamp01((elapsed - 2.4) / 1.2);
      // Batang utama naik tegak dari tengah pot
      drawCurve3D([0, 3, 0], [0.5, 13, 0], [0, 22, 0], rotY, trunkP, 42, 165, 118, 1.35);

      // Cabang-cabang elegan naik ke tiap bunga + helai daun
      FLOWER_SPECS.forEach((f, idx) => {
        const branchStart = f.spawn - 0.85;
        const bp = clamp01((elapsed - branchStart) / 0.95);
        if (bp <= 0) return;

        drawCurve3D([0, 11 + (idx % 3) * 3, 0], f.ctrl, f.tip, rotY, bp, 48, 185, 128, 1.05);

        // Sepasang daun estetik di tengah cabang
        if (bp > 0.45) {
          const lp = clamp01((bp - 0.45) / 0.55);
          const mx = f.ctrl[0] * 0.85;
          const my = f.ctrl[1] * 0.95;
          const mz = f.ctrl[2] * 0.85;
          drawLeaf3D(mx, my, mz, (idx % 2 === 0 ? 1 : -1) * 0.75, 0.45, 0.4, rotY, lp);
          drawLeaf3D(mx, my - 2, mz, (idx % 2 === 0 ? -1 : 1) * 0.65, 0.35, -0.5, rotY, lp);
        }
      });
    }

    // PHASE 4: 8 Varian Bunga Berbeda Mekar Satu per Satu Menghadap Kamera Saat Pot Berputar!
    if (elapsed >= 3.1) {
      if (elapsed < 10.6 && asciiCaption) {
        asciiCaption.textContent = 'berbagai bunga biru bermekaran mengikuti putaran...';
      } else if (asciiCaption) {
        asciiCaption.textContent = 'setiap sudutnya mekar khusus buat kamuu, sayangg';
      }

      FLOWER_SPECS.forEach(f => {
        const fp = clamp01((elapsed - f.spawn) / 1.15);
        if (fp > 0) {
          drawFlowerSpecies3D(f, rotY, fp);
        }
      });
    }

    // RENDER GRID BUFFER 3D -> COLORED ASCII DENGAN SOBEL EDGE GLYPHS (104x132)
    ctx.fillStyle = '#06070c';
    ctx.fillRect(0, 0, asciiCanvas.width, asciiCanvas.height);

    const cellW = asciiCanvas.width / COLS;
    const cellH = asciiCanvas.height / ROWS;
    ctx.font = `bold ${Math.max(4, Math.ceil(cellH + 0.8))}px "Courier Prime", monospace`;
    ctx.textBaseline = 'top';

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const idx = y * COLS + x;
        if (zBuf[idx] <= -9000) continue;

        const r = rBuf[idx];
        const g = gBuf[idx];
        const b = bBuf[idx];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.06) continue;

        let ch;
        if (chBuf[idx]) {
          ch = String.fromCharCode(chBuf[idx]);
        } else {
          ch = RAMP[Math.min(RAMP.length - 1, Math.floor(lum * RAMP.length))];
          if (x > 0 && x < COLS - 1 && y > 0 && y < ROWS - 1) {
            const zL = zBuf[idx - 1] > -9000 ? 1 : 0;
            const zR = zBuf[idx + 1] > -9000 ? 1 : 0;
            const zU = zBuf[idx - COLS] > -9000 ? 1 : 0;
            const zD = zBuf[idx + COLS] > -9000 ? 1 : 0;
            const gx = zR - zL;
            const gy = zD - zU;
            if (gx !== 0 || gy !== 0) {
              const ang = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
              if (ang < 22.5 || ang >= 157.5) ch = '|';
              else if (ang < 67.5) ch = '/';
              else if (ang < 112.5) ch = '-';
              else ch = '\\';
            }
          }
        }

        // Saturasi warna glowing ala ascii_player.py
        const maxC = Math.max(r, g, b, 1);
        const fr = Math.min(255, Math.round(r * 0.4 + (r * (255 / maxC)) * 0.6));
        const fg = Math.min(255, Math.round(g * 0.4 + (g * (255 / maxC)) * 0.6));
        const fb = Math.min(255, Math.round(b * 0.4 + (b * (255 / maxC)) * 0.6));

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
