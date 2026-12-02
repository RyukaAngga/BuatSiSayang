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
  // 5. PAGE 4 (FINALE): TRUE 3D Z-BUFFERED 30s BOTANICAL ASCII ENGINE (104x132)
  //    - Rintik hujan terus menerus dari awal sampai akhir
  //    - Tetesan hujan utama + percikan & gelombang air mengecil perlahan
  //    - 30 detik pertumbuhan: Pot Kecil -> Pot Sedang -> Pot Besar (16 bunga populer + rumput/pakis/sulur)
  //    - Setelah 30 detik: Looping mulus Pot Besar -> Gugur ke Pot Sedang -> Tumbuh ke Pot Besar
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
  const chBuf = new Uint8Array(SIZE);

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function lerp(a, b, t) { return a + (b - a) * clamp01(t); }
  function easeOutCubic(t) { const u = clamp01(t); return 1 - Math.pow(1 - u, 3); }
  function easeInOutSine(t) { const u = clamp01(t); return -(Math.cos(Math.PI * u) - 1) / 2; }
  function easeOutBack(t) {
    const u = clamp01(t);
    const c1 = 1.5;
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

  const CAM_DIST = 122;
  const FOV = 130;
  const TILT_X = 0.21;
  const COS_TX = Math.cos(TILT_X);
  const SIN_TX = Math.sin(TILT_X);

  function plot3D(wx, wy, wz, rotY, r, g, b, radius, forceChar) {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    const rx = wx * cosY + wz * sinY;
    const rz0 = -wx * sinY + wz * cosY;

    const ry = wy * COS_TX - rz0 * SIN_TX;
    const rz = wy * SIN_TX + rz0 * COS_TX;

    const depth = CAM_DIST + rz;
    if (depth < 12) return;

    const scale = FOV / depth;
    const sx = COLS * 0.5 + rx * scale;
    const sy = ROWS * 0.80 - ry * scale;

    const shade = clamp01(0.62 + (rz / 52) * 0.34 + (ry / 96) * 0.16);
    const sr = Math.min(255, Math.round(r * shade));
    const sg = Math.min(255, Math.round(g * shade));
    const sb = Math.min(255, Math.round(b * shade));

    const rad = radius || 0.72;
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

  function drawCurve3D(p0, p1, p2, rotY, progress, r, g, b, thickness) {
    const steps = 24;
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

  // Rintik hujan kontinu dari awal sampai akhir (latar belakang 3D)
  function drawAmbientRain(elapsed) {
    for (let i = 0; i < 16; i++) {
      const seed = i * 17.31;
      const rx = -34 + ((i * 23) % 68) + Math.sin(seed) * 2.5;
      const rz = -18 + ((i * 13) % 36);
      const speed = 52 + (i % 4) * 14;
      const ry = 76 - ((elapsed * speed + i * 19.7) % 96);
      if (ry > -16) {
        plot3D(rx, ry, rz, 0, 75, 165, 235, 0.45, 124); // '|'
        plot3D(rx, ry + 2.2, rz, 0, 45, 105, 165, 0.4, 58); // ':'
      }
    }
  }

  // Pot Keramik Estetik 3D yang Tumbuh Bertahap (Kecil -> Sedang -> Besar) & Berputar
  function drawPot3D(rotY, potScale) {
    if (potScale <= 0.02) return;
    const potH = 17.5 * potScale;

    for (let yi = 0; yi <= 22; yi++) {
      const v = yi / 22;
      const y = v * potH - 13;
      const rad = (5.2 + Math.sin(v * Math.PI * 0.92) * 4.2 + (v > 0.84 ? (v - 0.84) * 10.0 : 0)) * potScale;
      const segs = 30;
      for (let si = 0; si < segs; si++) {
        const a = (si / segs) * Math.PI * 2;
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad;

        let r = 186, g = 114, b = 152;
        if (v > 0.88) { r = 246; g = 200; b = 136; }
        else if (Math.abs(v - 0.52) < 0.06) { r = 240; g = 188; b = 124; }
        else {
          r = Math.round(142 + v * 68);
          g = Math.round(82 + Math.sin(v * 3.1) * 46);
          b = Math.round(142 + (1 - v) * 44);
        }
        plot3D(x, y, z, rotY, r, g, b, 0.92);
      }
    }

    // Gagang lengkung 3D kiri-kanan
    if (potScale > 0.25) {
      for (const side of [-1, 1]) {
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const ang = -Math.PI * 0.45 + t * Math.PI * 0.9;
          const x = side * (8.6 + Math.cos(ang) * 3.3) * potScale;
          const y = (-13 + potH * 0.52 + Math.sin(ang) * 4.2 * potScale);
          plot3D(x, y, 0, rotY, 242, 184, 120, 0.85);
        }
      }
    }
  }

  // Rumput Hias, Pakis, & Sulur Menjuntai di Sekitar Pot Sedang & Besar
  function drawOrnamentalGrassAndVines(rotY, potScale, stage2P, stage3P, elapsed) {
    const potTopY = -13 + 17.5 * potScale;
    const sway = Math.sin(elapsed * 1.8) * 1.4;

    // 1. Rumput hias melengkung ramping (ornamental grass blades)
    if (stage2P > 0) {
      const grassCount = 10;
      for (let i = 0; i < grassCount; i++) {
        const gp = clamp01((stage2P - i * 0.05) / 0.55);
        if (gp <= 0) continue;
        const a = (i / grassCount) * Math.PI * 2 + 0.2;
        const r0 = 4.2 * potScale;
        const rOut = (12.5 + (i % 3) * 4.5) * potScale;
        const h = (14 + (i % 4) * 5.5) * gp;
        const p0 = [Math.cos(a) * r0, potTopY - 0.5, Math.sin(a) * r0];
        const p1 = [Math.cos(a) * (r0 + rOut * 0.45), potTopY + h * 0.95, Math.sin(a) * (r0 + rOut * 0.45)];
        const p2 = [Math.cos(a) * rOut + sway * 0.4, potTopY + h * 0.55, Math.sin(a) * rOut];
        drawCurve3D(p0, p1, p2, rotY, gp, 54, 198, 134, 0.72);
      }
    }

    // 2. Sulur menjuntai & ranting pakis rimbun saat Pot Besar (Stage 3)
    if (stage3P > 0) {
      for (let i = 0; i < 6; i++) {
        const vp = clamp01((stage3P - i * 0.08) / 0.55);
        if (vp <= 0) continue;
        const a = (i / 6) * Math.PI * 2 + 0.5;
        const rimR = 8.4 * potScale;
        const p0 = [Math.cos(a) * rimR, potTopY - 0.4, Math.sin(a) * rimR];
        const p1 = [Math.cos(a) * (rimR + 4.2), potTopY - 5.0 * vp, Math.sin(a) * (rimR + 4.2)];
        const p2 = [Math.cos(a) * (rimR + 2.8) + sway * 0.5, potTopY - 12.5 * vp, Math.sin(a) * (rimR + 2.8)];
        drawCurve3D(p0, p1, p2, rotY, vp, 42, 178, 122, 0.75);

        // Daun kecil di sepanjang sulur
        for (let k = 1; k <= 4; k++) {
          const t = (k / 4.5) * vp;
          const omt = 1 - t;
          const lx = omt * omt * p0[0] + 2 * omt * t * p1[0] + t * t * p2[0];
          const ly = omt * omt * p0[1] + 2 * omt * t * p1[1] + t * t * p2[1];
          const lz = omt * omt * p0[2] + 2 * omt * t * p1[2] + t * t * p2[2];
          plot3D(lx + 0.9, ly, lz, rotY, 92, 232, 168, 0.85);
        }
      }
    }
  }

  function drawLeaf3D(baseX, baseY, baseZ, dirX, dirY, dirZ, rotY, p) {
    if (p <= 0) return;
    const ep = easeOutCubic(p);
    const len = 7.2 * ep;
    for (let i = 1; i <= 9; i++) {
      const t = i / 9;
      const spread = Math.sin(t * Math.PI) * 1.7 * ep;
      plot3D(
        baseX + dirX * len * t,
        baseY + dirY * len * t - t * t * 1.3,
        baseZ + dirZ * len * t,
        rotY,
        Math.round(42 + t * 58),
        Math.round(176 + t * 66),
        Math.round(132 + t * 48),
        0.65 + spread * 0.34
      );
    }
  }

  // 11 Spesies Bunga Populer Dunia dalam 3D (Dominan Biru + Warna Memikat)
  function drawFlowerSpecies3D(spec, rotY, p, potScale) {
    if (p <= 0.01) return;
    const ep = easeOutBack(p);
    const yShift = -13 + 17.5 * potScale;
    const fx = spec.tip[0] * (0.72 + potScale * 0.28);
    const fy = yShift + spec.tip[1] * (0.78 + potScale * 0.22);
    const fz = spec.tip[2] * (0.72 + potScale * 0.28);

    const nx = Math.sin(spec.faceAngle);
    const nz = Math.cos(spec.faceAngle);
    const ny = 0.26;
    const ux = Math.cos(spec.faceAngle);
    const uz = -Math.sin(spec.faceAngle);
    const vx = -nx * ny;
    const vy = 0.96;
    const vz = -nz * ny;

    function localPt(lu, lv, ln, r, g, b, rad, ch) {
      plot3D(
        fx + ux * lu + vx * lv + nx * ln,
        fy + vy * lv + ny * ln,
        fz + uz * lu + vz * lv + nz * ln,
        rotY, r, g, b, rad, ch
      );
    }

    const R = spec.radius * ep;

    if (spec.type === 'hydrangea') {
      for (let i = 0; i < 28; i++) {
        const a = i * 2.39996;
        const dist = Math.sqrt(i / 28) * R;
        const dome = Math.sqrt(Math.max(0, 1 - (dist / (R + 0.1)) ** 2)) * R * 0.55;
        const c = i % 3 === 0 ? [96, 178, 255] : (i % 3 === 1 ? [42, 118, 250] : [172, 218, 255]);
        localPt(Math.cos(a) * dist, Math.sin(a) * dist, dome, c[0], c[1], c[2], 1.25);
      }
    } else if (spec.type === 'blueRose') {
      for (let i = 0; i < 36; i++) {
        const t = i / 36;
        const a = t * Math.PI * 5.2;
        const dist = t * R;
        const cup = (1 - t) * R * 0.45 + Math.sin(a * 2) * 0.55;
        localPt(Math.cos(a) * dist, Math.sin(a) * dist, cup, Math.round(35 + (1 - t) * 145), Math.round(115 + (1 - t) * 115), 255, 1.18);
      }
    } else if (spec.type === 'sunflower') {
      for (let pIdx = 0; pIdx < 16; pIdx++) {
        const a = (pIdx / 16) * Math.PI * 2;
        for (let k = 1; k <= 5; k++) {
          const d = R * (0.42 + k * 0.14);
          localPt(Math.cos(a) * d, Math.sin(a) * d, -k * 0.18, 255, 220 - k * 8, 40, 1.0);
        }
      }
      for (let i = 0; i < 16; i++) {
        const a = i * 2.39996;
        const d = Math.sqrt(i / 16) * R * 0.44;
        localPt(Math.cos(a) * d, Math.sin(a) * d, 0.9, 130, 72, 28, 0.95);
      }
    } else if (spec.type === 'blueLily') {
      for (let pIdx = 0; pIdx < 6; pIdx++) {
        const a = (pIdx / 6) * Math.PI * 2;
        for (let k = 1; k <= 7; k++) {
          const t = k / 7;
          const d = R * t * 1.18;
          const curl = Math.sin(t * Math.PI) * 2.4 - t * t * 2.1;
          localPt(Math.cos(a) * d, Math.sin(a) * d, curl, 42 + t * 92, 168 + t * 68, 255, 1.1 - t * 0.32);
        }
      }
      for (let s = 0; s < 4; s++) {
        const a = (s / 4) * Math.PI * 2 + 0.4;
        localPt(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 2.8, 255, 232, 120, 0.8);
      }
    } else if (spec.type === 'redTulip') {
      for (let pIdx = 0; pIdx < 6; pIdx++) {
        const a = (pIdx / 6) * Math.PI * 2;
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const radRing = Math.sin(t * Math.PI * 0.85) * R * 0.62;
          localPt(Math.cos(a) * radRing, t * R * 1.25 - R * 0.3, Math.sin(a) * radRing * 0.8, 242, 38 + t * 55, 84 + t * 40, 1.1);
        }
      }
    } else if (spec.type === 'lavender') {
      // Menara bunga lavender ungu-biru tinggi vertikal
      for (let i = 0; i < 20; i++) {
        const t = i / 20;
        const a = i * 2.1;
        const rad = (1 - t * 0.65) * R * 0.38;
        localPt(Math.cos(a) * rad, (t - 0.3) * R * 2.1, Math.sin(a) * rad, 155 + t * 55, 115 + t * 70, 255, 0.95);
      }
    } else if (spec.type === 'sakura') {
      // Sakura 5 kelopak merah muda lembut dengan inti merah delima
      for (let pIdx = 0; pIdx < 5; pIdx++) {
        const a = (pIdx / 5) * Math.PI * 2 - Math.PI / 2;
        for (let k = 1; k <= 5; k++) {
          const t = k / 5;
          localPt(Math.cos(a) * R * t, Math.sin(a) * R * t, Math.sin(t * Math.PI) * 1.1, 255, 182 + t * 45, 212 + t * 25, 1.05);
        }
      }
      localPt(0, 0, 1.4, 225, 48, 96, 1.05);
    } else if (spec.type === 'orchid') {
      // Anggrek kupu-kupu biru-putih anggun
      const wings = [[-0.85, 0.2], [0.85, 0.2], [0, 0.85], [-0.55, -0.7], [0.55, -0.7]];
      wings.forEach(([wx, wy]) => {
        for (let k = 1; k <= 5; k++) {
          const t = k / 5;
          localPt(wx * R * t, wy * R * t, 0.4, 145 + t * 90, 205 + t * 45, 255, 1.05);
        }
      });
      localPt(0, -0.1, 1.3, 255, 195, 65, 1.15);
    } else if (spec.type === 'iceDahlia') {
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 12 : 8;
        const rMax = ring === 0 ? R : R * 0.62;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + ring * 0.3;
          for (let k = 1; k <= 5; k++) {
            const t = k / 5;
            const c = ring === 0 ? [56, 192, 252] : [228, 246, 255];
            localPt(Math.cos(a) * rMax * t, Math.sin(a) * rMax * t, ring * 1.3, c[0], c[1], c[2], 0.96);
          }
        }
      }
    } else if (spec.type === 'babysBreath') {
      // Taburan bintang putih-biru kecil (Gypsophila)
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39996;
        const d = Math.sqrt(i / 12) * R * 1.25;
        localPt(Math.cos(a) * d, Math.sin(a) * d, (i % 3 - 1) * 1.8, 232, 245, 255, 0.8, 42); // '*'
      }
    } else {
      // Peony merah-koral rimbun
      for (let i = 0; i < 30; i++) {
        const t = i / 30;
        const a = i * 2.39996;
        const d = Math.sqrt(t) * R;
        localPt(Math.cos(a) * d, Math.sin(a) * d, Math.sin(a * 3) * 1.0, 250, 74 + t * 65, 122 + t * 42, 1.15);
      }
      localPt(0, 0, 1.4, 130, 22, 46, 1.2);
    }
  }

  // 16 Bunga Beragam dalam 3 Gelombang Pertumbuhan (0s -> 30s)
  // Stage 1 (Pot Kecil: 3s-10s), Stage 2 (Pot Sedang: 10.5s-19.5s), Stage 3 (Pot Besar: 20s-29.5s)
  const ROT_SPEED = 0.56;
  const ROT_START = 1.9;

  const FLOWER_SPECS = [
    // --- STAGE 1 (Pot Kecil) ---
    { stage: 1, type: 'blueRose',    spawn: 3.4,  tip: [0, 22, 8],     ctrl: [0, 11, 4],     radius: 6.4 },
    { stage: 1, type: 'hydrangea',   spawn: 5.0,  tip: [9, 19, 4],     ctrl: [5, 10, 2],     radius: 6.6 },
    { stage: 1, type: 'blueLily',    spawn: 6.6,  tip: [-9, 21, 3],    ctrl: [-4, 10, 2],    radius: 6.5 },
    { stage: 1, type: 'sakura',      spawn: 8.1,  tip: [5, 25, -7],    ctrl: [3, 12, -3],    radius: 6.2 },
    { stage: 1, type: 'redTulip',    spawn: 9.4,  tip: [-6, 18, -7],   ctrl: [-3, 9, -3],    radius: 6.0 },
    // --- STAGE 2 (Pot Sedang) ---
    { stage: 2, type: 'sunflower',   spawn: 11.4, tip: [-13, 30, 5],   ctrl: [-6, 16, 2],    radius: 7.4 },
    { stage: 2, type: 'lavender',    spawn: 13.0, tip: [12, 34, -3],   ctrl: [6, 18, -1],    radius: 6.8 },
    { stage: 2, type: 'iceDahlia',   spawn: 14.8, tip: [1, 36, 4],     ctrl: [0, 19, 2],     radius: 7.2 },
    { stage: 2, type: 'orchid',      spawn: 16.5, tip: [-11, 27, -9],  ctrl: [-5, 14, -4],   radius: 6.8 },
    { stage: 2, type: 'peony',       spawn: 18.2, tip: [13, 24, 7],    ctrl: [6, 13, 3],     radius: 6.9 },
    // --- STAGE 3 (Pot Besar — Ikut Gugur & Tumbuh Ulang saat Looping!) ---
    { stage: 3, type: 'hydrangea',   spawn: 20.6, tip: [-4, 44, -2],   ctrl: [-2, 24, -1],   radius: 8.0 },
    { stage: 3, type: 'blueRose',    spawn: 22.1, tip: [15, 36, 4],    ctrl: [7, 20, 2],     radius: 7.6 },
    { stage: 3, type: 'sunflower',   spawn: 23.6, tip: [8, 42, -10],   ctrl: [4, 23, -5],    radius: 7.5 },
    { stage: 3, type: 'blueLily',    spawn: 25.1, tip: [-16, 36, -2],  ctrl: [-8, 19, -1],   radius: 7.4 },
    { stage: 3, type: 'sakura',      spawn: 26.6, tip: [-9, 43, 9],    ctrl: [-4, 23, 4],    radius: 6.8 },
    { stage: 3, type: 'babysBreath', spawn: 28.0, tip: [10, 47, 3],    ctrl: [5, 25, 1],     radius: 7.8 }
  ].map(f => {
    const rotAtSpawn = (f.spawn - ROT_START) * ROT_SPEED;
    return Object.assign({}, f, { faceAngle: -rotAtSpawn });
  });

  // Kelopak gugur saat fase Pot Besar -> Pot Sedang
  function drawFallingPetals(rotY, shedT) {
    if (shedT <= 0 || shedT >= 1) return;
    const petalCols = [
      [96, 178, 255], [56, 192, 252], [255, 220, 48],
      [255, 185, 215], [248, 86, 130], [224, 244, 255]
    ];
    for (let i = 0; i < 22; i++) {
      const pt = clamp01(shedT * 1.4 - (i % 6) * 0.09);
      if (pt <= 0 || pt >= 1) continue;
      const ang = (i / 22) * Math.PI * 2 + pt * 2.4;
      const rad = 10 + (i % 5) * 3.5 + Math.sin(pt * 6 + i) * 2.5;
      const py = 36 - pt * 52;
      const col = petalCols[i % petalCols.length];
      const fade = 1 - pt * 0.85;
      plot3D(Math.cos(ang) * rad, py, Math.sin(ang) * rad, rotY, Math.round(col[0] * fade), Math.round(col[1] * fade), Math.round(col[2] * fade), 0.9, 42);
    }
  }

  function renderAsciiFrame(now) {
    if (!asciiCanvas) return;
    const ctx = asciiCanvas.getContext('2d');
    const elapsed = (now - asciiStartTime) / 1000;
    const rotY = elapsed > ROT_START ? (elapsed - ROT_START) * ROT_SPEED : 0;

    clearBuffers();

    // 1. RINTIK HUJAN TERUS-MENERUS DARI AWAL SAMPAI AKHIR
    drawAmbientRain(elapsed);

    // 2. TETESAN HUJAN UTAMA (0s - 1.2s)
    if (elapsed < 1.2) {
      if (asciiCaption) asciiCaption.textContent = 'tetesan air hujan jatuh perlahan...';
      const t = elapsed / 1.2;
      const dropY = 68 - t * t * 81;
      for (let tail = 0; tail < 6; tail++) {
        plot3D(0, dropY + tail * 1.8, 0, 0, 110 + tail * 10, 215, 255, 1.1 - tail * 0.14);
      }
      plot3D(0, dropY, 0, 0, 230, 250, 255, 1.55);
    }

    // 3. PERCIKAN AIR & GELOMBANG AIR YANG TERUS ADA LALU MENGECIL PERLAHAN (1.2s - 8.5s)
    if (elapsed >= 1.2 && elapsed < 8.5) {
      const splashT = elapsed - 1.2;
      // Serpihan muncratan air di 1.3s pertama
      if (splashT < 1.3) {
        if (elapsed < 2.2 && asciiCaption) asciiCaption.textContent = 'airnya memercik dan bergelombang...';
        const st = splashT / 1.3;
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2 + (i % 2) * 0.18;
          const spd = 12 + (i % 4) * 4.2;
          const vy0 = 22 + (i % 3) * 6;
          const py = -13 + vy0 * st - 34 * st * st;
          if (py >= -13.5) {
            const fade = 1 - st;
            plot3D(Math.cos(ang) * spd * st, py, Math.sin(ang) * spd * st, rotY, Math.round(168 * fade), Math.round(236 * fade), Math.round(255 * fade), 0.9);
          }
        }
      }

      // Gelombang air konsentris mengecil perlahan sampai 8.5s (tidak tiba-tiba hilang saat pot muncul!)
      const lifeRatio = clamp01(1 - splashT / 7.3); // 1 -> 0 pelan-pelan
      for (let w = 0; w < 3; w++) {
        const cycle = (splashT * 0.72 + w * 0.33) % 1;
        const maxRad = 22 * lifeRatio + 3.5; // Makin lama gelombang makin mengecil perlahan
        const rad = 2.5 + cycle * maxRad;
        const alpha = (1 - cycle) * lifeRatio * 0.95;
        if (alpha > 0.05) {
          for (let s = 0; s < 34; s++) {
            const a = (s / 34) * Math.PI * 2;
            plot3D(Math.cos(a) * rad, -13, Math.sin(a) * rad, rotY, Math.round(95 * alpha), Math.round(215 * alpha), Math.round(255 * alpha), 0.72);
          }
        }
      }
    }

    // 4. HITUNG SKALA POT & FASE PERTUMBUHAN (0-30s Tumbuh -> 30s+ Loop Besar <-> Sedang)
    let potScale = 0;
    let stage2Factor = 0;
    let stage3Factor = 0;
    let shedFactor = 0;

    if (elapsed < 30.0) {
      // 0s -> 30s: Pertumbuhan 3 Tahap (Kecil 0.62 -> Sedang 0.84 -> Besar 1.08)
      if (elapsed >= 1.8) {
        const smallP = easeOutCubic((elapsed - 1.8) / 2.2);
        const medP = easeInOutSine((elapsed - 10.0) / 3.2);
        const bigP = easeInOutSine((elapsed - 19.5) / 3.5);
        potScale = smallP * 0.62 + medP * 0.22 + bigP * 0.24;
      }
      stage2Factor = clamp01((elapsed - 10.4) / 4.0);
      stage3Factor = clamp01((elapsed - 19.8) / 4.5);

      if (elapsed >= 2.2 && elapsed < 10.0 && asciiCaption) {
        asciiCaption.textContent = 'pot kecil mulai berputar, bunga pertama tumbuh...';
      } else if (elapsed >= 10.0 && elapsed < 19.5 && asciiCaption) {
        asciiCaption.textContent = 'pot membesar, beragam bunga dunia bermekaran...';
      } else if (elapsed >= 19.5 && asciiCaption) {
        asciiCaption.textContent = 'pot penuh mekar dengan bunga & tumbuhan indah...';
      }
    } else {
      // LOOPING SETELAH 30 DETIK (Siklus 18 detik: Besar -> Gugur ke Sedang -> Tumbuh ke Besar)
      const cyc = (elapsed - 30.0) % 18.0;
      stage2Factor = 1;

      if (cyc < 4.0) {
        // Bertahan di Pot Besar sambil berputar & hujan rintik
        potScale = 1.08;
        stage3Factor = 1;
        if (asciiCaption) asciiCaption.textContent = 'mekar sempurna khusus buat kamuu, sayangg';
      } else if (cyc < 9.0) {
        // Gugur perlahan: bunga Stage 3 gugur, pot mengecil ke Sedang
        const t = (cyc - 4.0) / 5.0;
        potScale = lerp(1.08, 0.84, easeInOutSine(t));
        stage3Factor = 1 - easeInOutSine(t);
        shedFactor = t;
        if (asciiCaption) asciiCaption.textContent = 'kelopak berguguran pelan di tengah rintik hujan...';
      } else if (cyc < 12.0) {
        // Pot Sedang sambil terus berputar & hujan rintik
        potScale = 0.84;
        stage3Factor = 0;
        if (asciiCaption) asciiCaption.textContent = 'berputar tenang menunggu mekar kembali...';
      } else {
        // Tumbuh kembali dari Pot Sedang ke Pot Besar
        const t = (cyc - 12.0) / 6.0;
        potScale = lerp(0.84, 1.08, easeInOutSine(t));
        stage3Factor = easeOutCubic(t);
        if (asciiCaption) asciiCaption.textContent = 'tumbuh dan bermekaran lagi buat kamuu...';
      }
    }

    // 5. GAMBAR POT 3D + RUMPUT HIAS & SULUR
    if (potScale > 0.02) {
      drawPot3D(rotY, potScale);
      drawOrnamentalGrassAndVines(rotY, potScale, stage2Factor, stage3Factor, elapsed);
    }

    // 6. BATANG BERCABANG NAIK + DAUN + 16 BUNGA BERAGAM
    if (elapsed >= 2.6) {
      const potTopY = -13 + 17.5 * potScale;
      const trunkP = clamp01((elapsed - 2.6) / 1.4);
      const trunkTop = potTopY + 18 * potScale;
      drawCurve3D([0, potTopY - 0.5, 0], [0.4, (potTopY + trunkTop) * 0.5, 0], [0, trunkTop, 0], rotY, trunkP, 42, 165, 118, 1.3);

      FLOWER_SPECS.forEach((f, idx) => {
        let bloomP = 0;
        let branchP = 0;

        if (elapsed < 30.0) {
          branchP = clamp01((elapsed - (f.spawn - 0.9)) / 1.0);
          bloomP = clamp01((elapsed - f.spawn) / 1.25);
        } else {
          if (f.stage < 3) {
            branchP = 1;
            bloomP = 1;
          } else {
            // Stage 3 mengikuti siklus loop Pot Besar <-> Pot Sedang secara bergantian!
            const stagger = (idx - 10) * 0.1;
            branchP = clamp01((stage3Factor - stagger * 0.5) / 0.65);
            bloomP = clamp01((stage3Factor - stagger) / 0.55);
          }
        }

        if (branchP <= 0.01) return;

        const tx = f.tip[0] * (0.72 + potScale * 0.28);
        const ty = potTopY + f.tip[1] * (0.78 + potScale * 0.22);
        const tz = f.tip[2] * (0.72 + potScale * 0.28);
        const cx = f.ctrl[0] * (0.72 + potScale * 0.28);
        const cy = potTopY + f.ctrl[1] * (0.78 + potScale * 0.22);
        const cz = f.ctrl[2] * (0.72 + potScale * 0.28);

        drawCurve3D([0, potTopY + 6 * potScale, 0], [cx, cy, cz], [tx, ty, tz], rotY, branchP, 48, 188, 128, 1.0);

        if (branchP > 0.45) {
          const lp = clamp01((branchP - 0.45) / 0.55);
          drawLeaf3D(cx * 0.9, cy * 0.95, cz * 0.9, (idx % 2 === 0 ? 1 : -1) * 0.72, 0.45, 0.35, rotY, lp);
          drawLeaf3D(cx * 0.85, cy - 2.2, cz * 0.85, (idx % 2 === 0 ? -1 : 1) * 0.65, 0.35, -0.45, rotY, lp);
        }

        if (bloomP > 0.01) {
          drawFlowerSpecies3D(f, rotY, bloomP, potScale);
        }
      });
    }

    // 7. KELOPAK BERGUGURAN SAAT POT BESAR -> SEDANG
    if (shedFactor > 0) {
      drawFallingPetals(rotY, shedFactor);
    }

    // 8. RENDER Z-BUFFER 3D -> COLORED ASCII DENGAN SOBEL EDGE GLYPHS (104x132)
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
