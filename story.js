// ==========================================================================
// STORY.JS — 4 Halaman Lanjutan:
// 1. Safe Persistent Audio Sync (file:// & Vercel) + Auto-Play VN dengan Volume Boost 50x
// 2. Canvas Api Lilin Realistis Multi-Layer + Kepulan Asap Natural 7 Detik
// 3. Ultra-Detailed 148x186 Shaded 3D Rotating Colored ASCII Flower Engine
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  // ------------------------------------------------------------------------
  // 1. PERSISTENT GLOBAL AUDIO SYNC (AMAN DI LOCAL FILE:// DAN VERCEL)
  // ------------------------------------------------------------------------
  function getSharedAudio() {
    try {
      if (window.parent && window.parent !== window && window.parent.BirthdayAudio) {
        return window.parent.BirthdayAudio;
      }
    } catch (_) {}

    // Fallback postMessage bridge saat dijalankan di dalam iframe index.html pada file://
    if (window.parent && window.parent !== window) {
      let playingState = false;
      const subs = new Set();
      const send = (action, value) => {
        try {
          window.parent.postMessage({ type: 'BIRTHDAY_AUDIO', action, value }, '*');
        } catch (_) {}
      };
      window.addEventListener('message', (event) => {
        const data = event && event.data;
        if (data && data.type === 'BIRTHDAY_AUDIO_STATE') {
          playingState = !!data.playing;
          subs.forEach(fn => { try { fn(playingState); } catch (_) {} });
        }
      });
      send('sync');
      return {
        play: () => { send('play'); return Promise.resolve(true); },
        pause: () => { send('pause'); },
        toggle: () => { send('toggle'); return Promise.resolve(!playingState); },
        isPlaying: () => playingState,
        duck: (vol) => send('duck', vol),
        restore: () => send('restore'),
        subscribe: (fn) => {
          subs.add(fn);
          fn(playingState);
          send('sync');
          return () => subs.delete(fn);
        },
        navigate: (url) => send('navigate', url)
      };
    }
    return null;
  }

  const sharedAudio = getSharedAudio();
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
  // 2. WEB AUDIO VOLUME BOOSTER (GAIN 50x + BRICKWALL LIMITER) + AUTO-PLAY VN SUBTITLES
  // ------------------------------------------------------------------------
  const vnAudio1 = document.getElementById('vnAudio1');
  const vnAudio3 = document.getElementById('vnAudio3');
  const subtitlePage1 = document.getElementById('subtitlePage1');
  const subtitlePage3 = document.getElementById('subtitlePage3');

  let vnAudioCtx = null;
  const boostedAudios = new WeakSet();

  function boostVnVolume(audioEl) {
    if (!audioEl) return;
    audioEl.volume = 1.0;
    // Hanya aktifkan Web Audio GainNode pada http/https (di file:// sebagian browser mute CORS)
    if (window.location.protocol === 'file:') return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!vnAudioCtx) {
        vnAudioCtx = new AudioCtx();
      }
      if (vnAudioCtx.state === 'suspended') {
        vnAudioCtx.resume().catch(() => {});
      }
      if (!boostedAudios.has(audioEl)) {
        const src = vnAudioCtx.createMediaElementSource(audioEl);
        const gainNode = vnAudioCtx.createGain();
        // Boost ekstrem 50x sesuai permintaan user untuk rekaman VN HP yang sangat pelan
        gainNode.gain.value = 50.0;

        // Brickwall limiter agar suara 50x naik penuh tanpa jebol/pecah parah di speaker HP
        const compressor = vnAudioCtx.createDynamicsCompressor();
        compressor.threshold.value = -2;
        compressor.knee.value = 4;
        compressor.ratio.value = 20;
        compressor.attack.value = 0.002;
        compressor.release.value = 0.12;

        src.connect(gainNode);
        gainNode.connect(compressor);
        compressor.connect(vnAudioCtx.destination);
        boostedAudios.add(audioEl);
      }
    } catch (_) {
      audioEl.volume = 1.0;
    }
  }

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
    boostVnVolume(vnEl);
    duckBg(0.12); // Musik latar konsisten mengecil saat VN menyala, lalu kembali 1.0 saat selesai

    fallbackStartTime = performance.now();
    let audioActuallyPlaying = false;

    const tryPlay = () => {
      boostVnVolume(vnEl);
      vnEl.play().then(() => {
        audioActuallyPlaying = true;
      }).catch(() => {
        const resumeOnce = () => {
          if (activeVn === vnEl && vnEl.paused) {
            boostVnVolume(vnEl);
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
        const ratio = vnEl.currentTime / (vnEl.duration * 0.94);
        renderSubtitleProgress(ratio);
        if (vnEl.ended) {
          renderSubtitleProgress(1);
          return;
        }
      } else {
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

    if (pageNum === 2) {
      startCandleCanvasLoop();
    } else {
      stopCandleCanvasLoop();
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
        stopCandleCanvasLoop();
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
      stopCandleCanvasLoop();
      stopAsciiFlowerAnimation();
      if (sharedAudio && typeof sharedAudio.navigate === 'function') {
        sharedAudio.navigate('surprise.html');
      } else {
        window.location.href = 'surprise.html';
      }
    });
  }

  startAutoVnForPage(vnAudio1, subtitlePage1);

  // ------------------------------------------------------------------------
  // 4. PAGE 2: CANVAS API LILIN REALISTIS + KEPULAN ASAP NATURAL 7 DETIK
  // ------------------------------------------------------------------------
  const candleCanvas = document.getElementById('candleFxCanvas');
  const cakeControls = document.getElementById('cakeControls');
  const cakeAfterBlow = document.getElementById('cakeAfterBlow');
  const cakeTitle = document.getElementById('cakeTitle');
  const cakeSub = document.getElementById('cakeSub');
  const btnBlowClick = document.getElementById('btnBlowClick');
  const btnBlowMic = document.getElementById('btnBlowMic');
  const micStatus = document.getElementById('micStatus');

  let isBlownOut = false;
  let blowTimeMs = 0;
  let candleRafId = null;
  const smokeParticles = [];

  let micStream = null;
  let micAudioCtx = null;
  let micRafId = null;

  function drawFlameShape(ctx, cx, baseY, width, height, leanX, tipWave) {
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.bezierCurveTo(
      cx - width * 1.05, baseY - height * 0.25,
      cx - width * 0.65 + leanX * 0.5, baseY - height * 0.72,
      cx + leanX + tipWave, baseY - height
    );
    ctx.bezierCurveTo(
      cx + width * 0.65 + leanX * 0.5, baseY - height * 0.72,
      cx + width * 1.05, baseY - height * 0.25,
      cx, baseY
    );
    ctx.closePath();
  }

  function renderCandleFx(now) {
    if (!candleCanvas) return;
    const ctx = candleCanvas.getContext('2d');
    const W = candleCanvas.width;
    const H = candleCanvas.height;
    const wickX = W * 0.5;
    const wickY = H * 0.88;
    const t = now * 0.001;

    ctx.clearRect(0, 0, W, H);

    if (!isBlownOut) {
      // Gerakan angin & turbulensi organik api nyata
      const sway = Math.sin(t * 5.2) * 2.4 + Math.sin(t * 11.7) * 1.1 + Math.cos(t * 17.3) * 0.5;
      const stretch = 1 + Math.sin(t * 8.4) * 0.06 + Math.cos(t * 14.1) * 0.03;
      const fH = 44 * stretch;
      const fW = 13.5 * (2 - stretch);

      // Layer 1: Pendaran cahaya hangat atmosferik di sekitar api
      const haloR = 72 + Math.sin(t * 9.5) * 6;
      const haloGrad = ctx.createRadialGradient(wickX + sway * 0.3, wickY - fH * 0.45, 4, wickX, wickY - fH * 0.45, haloR);
      haloGrad.addColorStop(0, 'rgba(255, 210, 110, 0.50)');
      haloGrad.addColorStop(0.38, 'rgba(255, 130, 32, 0.22)');
      haloGrad.addColorStop(0.72, 'rgba(255, 80, 15, 0.06)');
      haloGrad.addColorStop(1, 'rgba(255, 80, 15, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(wickX, wickY - fH * 0.45, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Layer 2: Lidah api luar (oranye-merah hangat)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const outerGrad = ctx.createLinearGradient(wickX, wickY, wickX + sway, wickY - fH);
      outerGrad.addColorStop(0, 'rgba(255, 110, 15, 0.72)');
      outerGrad.addColorStop(0.55, 'rgba(255, 148, 28, 0.88)');
      outerGrad.addColorStop(1, 'rgba(255, 72, 12, 0.15)');
      ctx.fillStyle = outerGrad;
      drawFlameShape(ctx, wickX, wickY + 2, fW * 1.15, fH * 1.06, sway, Math.sin(t * 15) * 1.4);
      ctx.fill();

      // Layer 3: Inti api tengah (kuning emas terang)
      const midGrad = ctx.createLinearGradient(wickX, wickY, wickX + sway * 0.7, wickY - fH * 0.8);
      midGrad.addColorStop(0, 'rgba(255, 225, 100, 0.95)');
      midGrad.addColorStop(0.65, 'rgba(255, 200, 55, 0.9)');
      midGrad.addColorStop(1, 'rgba(255, 145, 20, 0.05)');
      ctx.fillStyle = midGrad;
      drawFlameShape(ctx, wickX, wickY + 1, fW * 0.72, fH * 0.78, sway * 0.75, Math.cos(t * 13) * 0.9);
      ctx.fill();

      // Layer 4: Dasar api putih-biru super panas tepat di ujung sumbu
      const baseGrad = ctx.createRadialGradient(wickX, wickY - 4, 1, wickX, wickY - 6, 12);
      baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      baseGrad.addColorStop(0.45, 'rgba(130, 205, 255, 0.85)');
      baseGrad.addColorStop(1, 'rgba(70, 150, 255, 0)');
      ctx.fillStyle = baseGrad;
      drawFlameShape(ctx, wickX, wickY + 1, fW * 0.44, fH * 0.36, sway * 0.35, 0);
      ctx.fill();

      // Ujung sumbu membara
      ctx.fillStyle = 'rgba(255, 120, 40, 0.85)';
      ctx.beginPath();
      ctx.arc(wickX, wickY, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const sinceBlowSec = (now - blowTimeMs) / 1000;

      // 0.0s - 0.18s: Api tersapu miring ke samping lalu padam
      if (sinceBlowSec < 0.18) {
        const bp = 1 - sinceBlowSec / 0.18;
        ctx.fillStyle = `rgba(255, 165, 50, ${bp * 0.85})`;
        drawFlameShape(ctx, wickX, wickY, 10 * bp, 28 * bp, 18 * (1 - bp), 4);
        ctx.fill();
      }

      // 0.0s - 2.4s: Bara abu merah-oranye redup perlahan di ujung sumbu
      if (sinceBlowSec < 2.4) {
        const ep = 1 - sinceBlowSec / 2.4;
        const emberGrad = ctx.createRadialGradient(wickX, wickY, 0.5, wickX, wickY, 7);
        emberGrad.addColorStop(0, `rgba(255, 150, 65, ${ep})`);
        emberGrad.addColorStop(0.5, `rgba(210, 50, 15, ${ep * 0.7})`);
        emberGrad.addColorStop(1, 'rgba(210, 50, 15, 0)');
        ctx.fillStyle = emberGrad;
        ctx.beginPath();
        ctx.arc(wickX, wickY, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 0.05s - 5.2s: Terus hasilkan kepulan asap halus (hilang total di sekitar 7 detik!)
      if (sinceBlowSec >= 0.05 && sinceBlowSec < 5.2) {
        const emissionStrength = Math.max(0, 1 - sinceBlowSec / 5.2);
        if (Math.random() < 0.58 * emissionStrength + 0.14) {
          smokeParticles.push({
            x: wickX + (Math.random() - 0.5) * 3,
            y: wickY - 2,
            vx: (Math.random() - 0.5) * 0.25 + 0.12,
            vy: -(0.75 + Math.random() * 0.65),
            radius: 3.5 + Math.random() * 3,
            age: 0,
            maxAge: 2.0 + Math.random() * 1.4, // Partikel terakhir (lahir di ~5.2s) pudar tuntas di ~7.0s
            phase: Math.random() * Math.PI * 2,
            amp: 0.35 + Math.random() * 0.55,
            baseAlpha: (0.22 + Math.random() * 0.11) * (0.45 + 0.55 * emissionStrength)
          });
        }
      }

      // Pita asap tipis meliuk-liuk (realistic candle smoke ribbon) di 0.08s - 4.8s
      if (sinceBlowSec >= 0.08 && sinceBlowSec < 4.8) {
        const ribAlpha = Math.sin(Math.min(1, sinceBlowSec / 0.4) * Math.PI * 0.5) * Math.max(0, 1 - sinceBlowSec / 4.8);
        ctx.save();
        ctx.strokeStyle = `rgba(215, 220, 230, ${ribAlpha * 0.24})`;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.filter = 'blur(2.5px)';
        ctx.beginPath();
        const segs = 26;
        const maxH = Math.min(185, sinceBlowSec * 85);
        for (let i = 0; i <= segs; i++) {
          const f = i / segs;
          const ry = wickY - f * maxH;
          const rx = wickX + Math.sin(f * 5.5 - t * 2.8) * (3 + f * 18) + f * 10;
          if (i === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Update & gambar semua partikel asap natural (abu-perak tipis, tidak pekat)
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const p = smokeParticles[i];
        p.age += 0.016;
        if (p.age >= p.maxAge || sinceBlowSec > 7.4) {
          smokeParticles.splice(i, 1);
          continue;
        }
        const life = p.age / p.maxAge;
        p.x += p.vx + Math.sin(p.age * 3.1 + p.phase) * p.amp;
        p.y += p.vy;
        const curR = p.radius + life * 24;
        // Fade masuk cepat -> melayang lembut -> pudar pelan
        const fade = life < 0.15 ? (life / 0.15) : Math.pow(1 - (life - 0.15) / 0.85, 1.4);
        const globalFade = sinceBlowSec > 5.5 ? Math.max(0, 1 - (sinceBlowSec - 5.5) / 1.8) : 1;
        const alpha = p.baseAlpha * fade * globalFade;

        if (alpha > 0.005) {
          const sg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, curR);
          sg.addColorStop(0, `rgba(226, 230, 238, ${alpha})`);
          sg.addColorStop(0.5, `rgba(186, 194, 206, ${alpha * 0.55})`);
          sg.addColorStop(1, 'rgba(165, 174, 188, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, curR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    candleRafId = requestAnimationFrame(renderCandleFx);
  }

  function startCandleCanvasLoop() {
    stopCandleCanvasLoop();
    candleRafId = requestAnimationFrame(renderCandleFx);
  }

  function stopCandleCanvasLoop() {
    if (candleRafId) {
      cancelAnimationFrame(candleRafId);
      candleRafId = null;
    }
  }

  function extinguishCandle() {
    if (isBlownOut) return;
    isBlownOut = true;
    blowTimeMs = performance.now();
    stopMicBlow();

    if (cakeControls) cakeControls.classList.add('hidden');
    if (cakeTitle) cakeTitle.textContent = 'lilinnya sudah padam';
    if (cakeSub) cakeSub.textContent = '';

    setTimeout(() => {
      if (cakeAfterBlow) cakeAfterBlow.classList.add('visible');
    }, 900);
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
  // 5. PAGE 4 (FINALE): ULTRA-DETAILED 148x186 SHADED 3D ASCII FLOWER ENGINE
  //    - Fine high-density ASCII grid (27,528 cells) dengan gradasi warna,
  //      shadow shading, urat kelopak, color blending, & starlight dust
  //    - Rintik hujan kontinu + gelombang riak mengecil perlahan
  //    - 30 detik pertumbuhan (Pot Kecil -> Sedang -> Besar) + Loop Besar <-> Sedang
  // ------------------------------------------------------------------------
  const asciiCanvas = document.getElementById('asciiFlowerCanvas');
  const asciiCaption = document.getElementById('asciiCaption');
  const btnReplayAscii = document.getElementById('btnReplayAscii');
  let asciiRafId = null;
  let asciiStartTime = 0;

  const COLS = 148;
  const ROWS = 186;
  const SIZE = COLS * ROWS;
  // Ramp densitas tinggi ala ASCII art fotografi detail
  const RAMP = " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";

  const zBuf = new Float32Array(SIZE);
  const rBuf = new Uint8Array(SIZE);
  const gBuf = new Uint8Array(SIZE);
  const bBuf = new Uint8Array(SIZE);
  const chBuf = new Uint8Array(SIZE);

  // Bintang-bintang kecil lembut di langit gelap (seperti referensi)
  const BG_STARS = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 47 + 13) % COLS,
    y: (i * 61 + 7) % Math.floor(ROWS * 0.84),
    phase: i * 1.37
  }));

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function lerp(a, b, t) { return a + (b - a) * clamp01(t); }
  function mixRgb(c1, c2, t) {
    const u = clamp01(t);
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * u),
      Math.round(c1[1] + (c2[1] - c1[1]) * u),
      Math.round(c1[2] + (c2[2] - c1[2]) * u)
    ];
  }
  function easeOutCubic(t) { const u = clamp01(t); return 1 - Math.pow(1 - u, 3); }
  function easeInOutSine(t) { const u = clamp01(t); return -(Math.cos(Math.PI * u) - 1) / 2; }
  function easeOutBack(t) {
    const u = clamp01(t);
    const c1 = 1.45;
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
  const FOV = 185;
  const TILT_X = 0.21;
  const COS_TX = Math.cos(TILT_X);
  const SIN_TX = Math.sin(TILT_X);

  // Proyeksi 3D dengan Directional + Rim Lighting & Shadow Shading
  function plot3D(wx, wy, wz, rotY, r, g, b, radius, forceChar, ao) {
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

    // Pencahayaan 3D bertingkat: cahaya utama dari depan-atas-kiri + rim glow + ambient occlusion
    const keyLight = clamp01(0.56 + (rz / 46) * 0.36 + (ry / 92) * 0.18 - (rx / 120) * 0.12);
    const occ = ao !== undefined ? ao : 1.0;
    const shade = clamp01(keyLight * occ);
    const sr = Math.min(255, Math.round(r * shade));
    const sg = Math.min(255, Math.round(g * shade));
    const sb = Math.min(255, Math.round(b * shade));

    const rad = radius || 0.85;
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

  function drawCurve3D(p0, p1, p2, rotY, progress, cStart, cEnd, thickness) {
    const steps = 32;
    const maxStep = Math.floor(steps * clamp01(progress));
    for (let i = 0; i <= maxStep; i++) {
      const t = i / steps;
      const omt = 1 - t;
      const x = omt * omt * p0[0] + 2 * omt * t * p1[0] + t * t * p2[0];
      const y = omt * omt * p0[1] + 2 * omt * t * p1[1] + t * t * p2[1];
      const z = omt * omt * p0[2] + 2 * omt * t * p1[2] + t * t * p2[2];
      const c = mixRgb(cStart, cEnd, t);
      plot3D(x, y, z, rotY, c[0], c[1], c[2], thickness * (1 - t * 0.22));
    }
  }

  function drawAmbientRain(elapsed) {
    for (let i = 0; i < 20; i++) {
      const seed = i * 17.31;
      const rx = -35 + ((i * 21) % 70) + Math.sin(seed) * 2.4;
      const rz = -18 + ((i * 13) % 36);
      const speed = 50 + (i % 4) * 14;
      const ry = 76 - ((elapsed * speed + i * 19.7) % 96);
      if (ry > -16) {
        plot3D(rx, ry, rz, 0, 82, 178, 245, 0.55, 124);
        plot3D(rx, ry + 2.0, rz, 0, 48, 112, 175, 0.45, 58);
      }
    }
  }

  // Pot Keramik 3D dengan Gradasi Shading Halus, Rim Specular, & Gagang Lengkung
  function drawPot3D(rotY, potScale) {
    if (potScale <= 0.02) return;
    const potH = 17.5 * potScale;

    for (let yi = 0; yi <= 30; yi++) {
      const v = yi / 30;
      const y = v * potH - 13;
      const rad = (5.2 + Math.sin(v * Math.PI * 0.92) * 4.3 + (v > 0.84 ? (v - 0.84) * 10.2 : 0)) * potScale;
      const segs = 44;
      for (let si = 0; si < segs; si++) {
        const a = (si / segs) * Math.PI * 2;
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad;

        // Shading silinder 3D + gradasi keramik plum-rosewood-gold
        const normDot = Math.cos(a + rotY - 0.55); // arah cahaya utama
        const spec = Math.pow(Math.max(0, normDot), 5) * 65;
        let base;
        if (v > 0.88) base = [245, 202, 138];
        else if (Math.abs(v - 0.52) < 0.055) base = [236, 184, 122];
        else base = mixRgb([92, 52, 98], [208, 128, 154], Math.sin(v * Math.PI * 0.85));

        const ao = 0.65 + 0.35 * clamp01(v + 0.25);
        plot3D(
          x, y, z, rotY,
          Math.min(255, base[0] + spec),
          Math.min(255, base[1] + spec * 0.85),
          Math.min(255, base[2] + spec * 0.7),
          0.95, 0, ao
        );
      }
    }

    if (potScale > 0.25) {
      for (const side of [-1, 1]) {
        for (let i = 0; i <= 18; i++) {
          const t = i / 18;
          const ang = -Math.PI * 0.45 + t * Math.PI * 0.9;
          const x = side * (8.7 + Math.cos(ang) * 3.3) * potScale;
          const y = (-13 + potH * 0.52 + Math.sin(ang) * 4.2 * potScale);
          const c = mixRgb([195, 132, 92], [250, 210, 145], Math.sin(t * Math.PI));
          plot3D(x, y, 0, rotY, c[0], c[1], c[2], 0.92);
        }
      }
    }
  }

  function drawOrnamentalGrassAndVines(rotY, potScale, stage2P, stage3P, elapsed) {
    const potTopY = -13 + 17.5 * potScale;
    const sway = Math.sin(elapsed * 1.8) * 1.3;

    if (stage2P > 0) {
      const grassCount = 12;
      for (let i = 0; i < grassCount; i++) {
        const gp = clamp01((stage2P - i * 0.045) / 0.55);
        if (gp <= 0) continue;
        const a = (i / grassCount) * Math.PI * 2 + 0.2;
        const r0 = 4.2 * potScale;
        const rOut = (13.0 + (i % 3) * 4.5) * potScale;
        const h = (14.5 + (i % 4) * 5.2) * gp;
        const p0 = [Math.cos(a) * r0, potTopY - 0.5, Math.sin(a) * r0];
        const p1 = [Math.cos(a) * (r0 + rOut * 0.45), potTopY + h * 0.95, Math.sin(a) * (r0 + rOut * 0.45)];
        const p2 = [Math.cos(a) * rOut + sway * 0.4, potTopY + h * 0.55, Math.sin(a) * rOut];
        drawCurve3D(p0, p1, p2, rotY, gp, [26, 118, 72], [116, 232, 156], 0.85);
      }
    }

    if (stage3P > 0) {
      for (let i = 0; i < 7; i++) {
        const vp = clamp01((stage3P - i * 0.07) / 0.55);
        if (vp <= 0) continue;
        const a = (i / 7) * Math.PI * 2 + 0.5;
        const rimR = 8.5 * potScale;
        const p0 = [Math.cos(a) * rimR, potTopY - 0.4, Math.sin(a) * rimR];
        const p1 = [Math.cos(a) * (rimR + 4.3), potTopY - 5.2 * vp, Math.sin(a) * (rimR + 4.3)];
        const p2 = [Math.cos(a) * (rimR + 2.9) + sway * 0.5, potTopY - 12.8 * vp, Math.sin(a) * (rimR + 2.9)];
        drawCurve3D(p0, p1, p2, rotY, vp, [24, 110, 68], [88, 218, 146], 0.82);

        for (let k = 1; k <= 5; k++) {
          const t = (k / 5.5) * vp;
          const omt = 1 - t;
          const lx = omt * omt * p0[0] + 2 * omt * t * p1[0] + t * t * p2[0];
          const ly = omt * omt * p0[1] + 2 * omt * t * p1[1] + t * t * p2[1];
          const lz = omt * omt * p0[2] + 2 * omt * t * p1[2] + t * t * p2[2];
          const c = mixRgb([45, 168, 102], [148, 245, 182], t);
          plot3D(lx + 0.9, ly, lz, rotY, c[0], c[1], c[2], 0.95);
        }
      }
    }
  }

  function drawLeaf3D(baseX, baseY, baseZ, dirX, dirY, dirZ, rotY, p) {
    if (p <= 0) return;
    const ep = easeOutCubic(p);
    const len = 7.8 * ep;
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const spread = Math.sin(t * Math.PI) * 1.9 * ep;
      const c = mixRgb([22, 112, 64], [128, 238, 164], t);
      plot3D(
        baseX + dirX * len * t,
        baseY + dirY * len * t - t * t * 1.3,
        baseZ + dirZ * len * t,
        rotY, c[0], c[1], c[2], 0.72 + spread * 0.36
      );
    }
  }

  // Helper kelopak 3D bergradasi halus (shadowed throat -> vibrant body -> bright tip + urat tengah)
  function drawShadedPetal(localPt, angle, length, maxWidth, curlZ, colThroat, colMid, colTip) {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const stepsL = 10;
    for (let i = 1; i <= stepsL; i++) {
      const t = i / stepsL;
      const w = Math.sin(Math.pow(t, 0.75) * Math.PI) * maxWidth;
      const dist = t * length;
      const zBend = Math.sin(t * Math.PI) * curlZ - t * t * curlZ * 0.65;
      const col = t < 0.45 ? mixRgb(colThroat, colMid, t / 0.45) : mixRgb(colMid, colTip, (t - 0.45) / 0.55);
      const ao = 0.55 + 0.45 * t; // Pusat bunga lebih gelap (shadow shading!), tepi lebih terang!

      const stepsW = Math.max(1, Math.round(w * 1.25));
      for (let j = -stepsW; j <= stepsW; j++) {
        const s = stepsW === 0 ? 0 : j / stepsW;
        const off = s * w;
        const edgeHighlight = 1 + Math.abs(s) * 0.14;
        // Sedikit gelap di garis urat tengah (midrib) seperti kelopak bunga lili asli
        const veinFactor = Math.abs(s) < 0.18 && t > 0.2 && t < 0.85 ? 0.84 : 1.0;
        const pr = Math.min(255, Math.round(col[0] * edgeHighlight * veinFactor));
        const pg = Math.min(255, Math.round(col[1] * edgeHighlight * veinFactor));
        const pb = Math.min(255, Math.round(col[2] * edgeHighlight * veinFactor));
        localPt(cosA * dist - sinA * off, sinA * dist + cosA * off, zBend - Math.abs(s) * 0.55, pr, pg, pb, 0.92, 0, ao);
      }
    }
  }

  // 11 Spesies Bunga 3D Bergradasi & Shadow Shading Halus (Ala Referensi Foto ASCII)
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

    function localPt(lu, lv, ln, r, g, b, rad, ch, ao) {
      plot3D(
        fx + ux * lu + vx * lv + nx * ln,
        fy + vy * lv + ny * ln,
        fz + uz * lu + vz * lv + nz * ln,
        rotY, r, g, b, rad, ch, ao
      );
    }

    const R = spec.radius * ep;

    if (spec.type === 'blueLily') {
      // Lili Biru 6 kelopak penuh dengan shadow throat biru dongker -> biru safir -> biru es bercahaya
      for (let i = 0; i < 6; i++) {
        drawShadedPetal(localPt, (i / 6) * Math.PI * 2, R * 1.25, R * 0.36, 2.6, [18, 42, 130], [38, 142, 252], [195, 236, 255]);
      }
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 + 0.3;
        localPt(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 2.7, 255, 232, 128, 0.95);
      }
    } else if (spec.type === 'crimsonLily') {
      // Lili Merah Delima (seperti puncak merah di referensi!)
      for (let i = 0; i < 6; i++) {
        drawShadedPetal(localPt, (i / 6) * Math.PI * 2 + 0.25, R * 1.22, R * 0.35, 2.4, [92, 8, 18], [222, 28, 44], [255, 118, 124]);
      }
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        localPt(Math.cos(a) * 1.4, Math.sin(a) * 1.4, 2.4, 255, 215, 95, 0.9);
      }
    } else if (spec.type === 'hydrangea') {
      // Kubah 3D 38 kuntum biru royal dengan shadow dasar & highlight atas
      for (let i = 0; i < 38; i++) {
        const a = i * 2.39996;
        const frac = Math.sqrt(i / 38);
        const dist = frac * R;
        const dome = Math.sqrt(Math.max(0, 1 - frac * frac)) * R * 0.62;
        const c = mixRgb([195, 230, 255], [32, 95, 235], frac);
        localPt(Math.cos(a) * dist, Math.sin(a) * dist, dome, c[0], c[1], c[2], 1.25, 0, 0.72 + 0.28 * (1 - frac * 0.5));
      }
    } else if (spec.type === 'blueRose') {
      // Mawar biru spiral 3D halus dengan shadow pusat biru tua ke ujung biru langit pucat
      for (let i = 0; i < 56; i++) {
        const t = i / 56;
        const a = t * Math.PI * 6.0;
        const dist = t * R;
        const cup = (1 - t) * R * 0.48 + Math.sin(a * 2) * 0.55;
        const c = mixRgb([18, 48, 148], [168, 224, 255], Math.pow(t, 0.75));
        localPt(Math.cos(a) * dist, Math.sin(a) * dist, cup, c[0], c[1], c[2], 1.15, 0, 0.6 + 0.4 * t);
      }
    } else if (spec.type === 'sunflower') {
      for (let i = 0; i < 16; i++) {
        drawShadedPetal(localPt, (i / 16) * Math.PI * 2, R * 1.12, R * 0.19, 0.8, [196, 128, 12], [252, 206, 28], [255, 244, 140]);
      }
      for (let i = 0; i < 24; i++) {
        const a = i * 2.39996;
        const frac = Math.sqrt(i / 24);
        const d = frac * R * 0.45;
        const c = mixRgb([68, 34, 12], [156, 92, 34], frac);
        localPt(Math.cos(a) * d, Math.sin(a) * d, 1.0, c[0], c[1], c[2], 0.95);
      }
    } else if (spec.type === 'sakura') {
      // Sakura merah muda dengan gradasi magenta -> pink lembut -> putih puncak (ala referensi!)
      for (let i = 0; i < 5; i++) {
        drawShadedPetal(localPt, (i / 5) * Math.PI * 2 - Math.PI / 2, R * 1.12, R * 0.4, 1.5, [168, 28, 92], [238, 118, 182], [255, 218, 236]);
      }
      localPt(0, 0, 1.5, 255, 235, 165, 1.05);
    } else if (spec.type === 'lavender') {
      for (let i = 0; i < 28; i++) {
        const t = i / 28;
        const a = i * 2.1;
        const rad = (1 - t * 0.62) * R * 0.4;
        const c = mixRgb([88, 56, 178], [198, 172, 255], t);
        localPt(Math.cos(a) * rad, (t - 0.3) * R * 2.2, Math.sin(a) * rad, c[0], c[1], c[2], 1.0);
      }
    } else if (spec.type === 'orchid') {
      const angles = [-0.15, Math.PI + 0.15, Math.PI * 0.5, -Math.PI * 0.35, -Math.PI * 0.65];
      angles.forEach(a => {
        drawShadedPetal(localPt, a, R * 1.05, R * 0.36, 1.2, [72, 125, 215], [162, 212, 255], [242, 248, 255]);
      });
      localPt(0, -0.1, 1.4, 255, 198, 72, 1.15);
    } else if (spec.type === 'iceDahlia') {
      for (let i = 0; i < 10; i++) {
        drawShadedPetal(localPt, (i / 10) * Math.PI * 2, R * 1.08, R * 0.24, 1.2, [24, 88, 165], [76, 192, 252], [230, 248, 255]);
      }
      for (let i = 0; i < 7; i++) {
        drawShadedPetal(localPt, (i / 7) * Math.PI * 2 + 0.35, R * 0.68, R * 0.2, 1.6, [95, 175, 240], [200, 238, 255], [255, 255, 255]);
      }
    } else if (spec.type === 'babysBreath') {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.39996;
        const d = Math.sqrt(i / 16) * R * 1.25;
        localPt(Math.cos(a) * d, Math.sin(a) * d, (i % 3 - 1) * 1.8, 235, 246, 255, 0.85, 42);
      }
    } else {
      // Peony krem-peach/koral lembut (ala bunga ivory-peach di referensi!)
      for (let i = 0; i < 7; i++) {
        drawShadedPetal(localPt, (i / 7) * Math.PI * 2, R * 1.12, R * 0.36, 1.8, [145, 76, 52], [232, 176, 132], [255, 235, 212]);
      }
      localPt(0, 0, 1.6, 135, 48, 32, 1.15);
    }
  }

  const ROT_SPEED = 0.54;
  const ROT_START = 1.9;

  const FLOWER_SPECS = [
    // --- STAGE 1 (Pot Kecil) ---
    { stage: 1, type: 'blueLily',    spawn: 3.4,  tip: [0, 22, 8],     ctrl: [0, 11, 4],     radius: 6.8 },
    { stage: 1, type: 'hydrangea',   spawn: 5.0,  tip: [9, 19, 4],     ctrl: [5, 10, 2],     radius: 6.8 },
    { stage: 1, type: 'blueRose',    spawn: 6.6,  tip: [-9, 21, 3],    ctrl: [-4, 10, 2],    radius: 6.6 },
    { stage: 1, type: 'sakura',      spawn: 8.1,  tip: [5, 25, -7],    ctrl: [3, 12, -3],    radius: 6.6 },
    { stage: 1, type: 'crimsonLily', spawn: 9.4,  tip: [-6, 18, -7],   ctrl: [-3, 9, -3],    radius: 6.6 },
    // --- STAGE 2 (Pot Sedang) ---
    { stage: 2, type: 'sunflower',   spawn: 11.4, tip: [-13, 30, 5],   ctrl: [-6, 16, 2],    radius: 7.5 },
    { stage: 2, type: 'lavender',    spawn: 13.0, tip: [12, 34, -3],   ctrl: [6, 18, -1],    radius: 6.9 },
    { stage: 2, type: 'iceDahlia',   spawn: 14.8, tip: [1, 36, 4],     ctrl: [0, 19, 2],     radius: 7.4 },
    { stage: 2, type: 'orchid',      spawn: 16.5, tip: [-11, 27, -9],  ctrl: [-5, 14, -4],   radius: 7.0 },
    { stage: 2, type: 'peony',       spawn: 18.2, tip: [13, 24, 7],    ctrl: [6, 13, 3],     radius: 7.2 },
    // --- STAGE 3 (Pot Besar — Ikut Gugur & Tumbuh Ulang saat Looping!) ---
    { stage: 3, type: 'hydrangea',   spawn: 20.6, tip: [-4, 44, -2],   ctrl: [-2, 24, -1],   radius: 8.2 },
    { stage: 3, type: 'blueLily',    spawn: 22.1, tip: [15, 36, 4],    ctrl: [7, 20, 2],     radius: 7.8 },
    { stage: 3, type: 'crimsonLily', spawn: 23.6, tip: [8, 42, -10],   ctrl: [4, 23, -5],    radius: 7.8 },
    { stage: 3, type: 'blueRose',    spawn: 25.1, tip: [-16, 36, -2],  ctrl: [-8, 19, -1],   radius: 7.5 },
    { stage: 3, type: 'sakura',      spawn: 26.6, tip: [-9, 43, 9],    ctrl: [-4, 23, 4],    radius: 7.2 },
    { stage: 3, type: 'babysBreath', spawn: 28.0, tip: [10, 47, 3],    ctrl: [5, 25, 1],     radius: 8.0 }
  ].map(f => {
    const rotAtSpawn = (f.spawn - ROT_START) * ROT_SPEED;
    return Object.assign({}, f, { faceAngle: -rotAtSpawn });
  });

  function drawFallingPetals(rotY, shedT) {
    if (shedT <= 0 || shedT >= 1) return;
    const petalCols = [
      [96, 178, 255], [56, 192, 252], [255, 220, 48],
      [255, 185, 215], [248, 86, 130], [224, 244, 255]
    ];
    for (let i = 0; i < 26; i++) {
      const pt = clamp01(shedT * 1.4 - (i % 6) * 0.09);
      if (pt <= 0 || pt >= 1) continue;
      const ang = (i / 26) * Math.PI * 2 + pt * 2.4;
      const rad = 10 + (i % 5) * 3.5 + Math.sin(pt * 6 + i) * 2.5;
      const py = 36 - pt * 52;
      const col = petalCols[i % petalCols.length];
      const fade = 1 - pt * 0.85;
      plot3D(Math.cos(ang) * rad, py, Math.sin(ang) * rad, rotY, Math.round(col[0] * fade), Math.round(col[1] * fade), Math.round(col[2] * fade), 0.95, 42);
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
      for (let tail = 0; tail < 7; tail++) {
        plot3D(0, dropY + tail * 1.6, 0, 0, 110 + tail * 10, 215, 255, 1.15 - tail * 0.12);
      }
      plot3D(0, dropY, 0, 0, 232, 250, 255, 1.6);
    }

    // 3. PERCIKAN AIR & GELOMBANG AIR MENGECIL PERLAHAN (1.2s - 8.5s)
    if (elapsed >= 1.2 && elapsed < 8.5) {
      const splashT = elapsed - 1.2;
      if (splashT < 1.3) {
        if (elapsed < 2.2 && asciiCaption) asciiCaption.textContent = 'airnya memercik dan bergelombang...';
        const st = splashT / 1.3;
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2 + (i % 2) * 0.18;
          const spd = 12 + (i % 4) * 4.2;
          const vy0 = 22 + (i % 3) * 6;
          const py = -13 + vy0 * st - 34 * st * st;
          if (py >= -13.5) {
            const fade = 1 - st;
            plot3D(Math.cos(ang) * spd * st, py, Math.sin(ang) * spd * st, rotY, Math.round(168 * fade), Math.round(236 * fade), Math.round(255 * fade), 0.95);
          }
        }
      }

      const lifeRatio = clamp01(1 - splashT / 7.3);
      for (let w = 0; w < 3; w++) {
        const cycle = (splashT * 0.72 + w * 0.33) % 1;
        const maxRad = 22 * lifeRatio + 3.5;
        const rad = 2.5 + cycle * maxRad;
        const alpha = (1 - cycle) * lifeRatio * 0.95;
        if (alpha > 0.05) {
          for (let s = 0; s < 42; s++) {
            const a = (s / 42) * Math.PI * 2;
            plot3D(Math.cos(a) * rad, -13, Math.sin(a) * rad, rotY, Math.round(95 * alpha), Math.round(215 * alpha), Math.round(255 * alpha), 0.8);
          }
        }
      }
    }

    // 4. SKALA POT & FASE PERTUMBUHAN (0-30s Tumbuh -> 30s+ Loop Besar <-> Sedang)
    let potScale = 0;
    let stage2Factor = 0;
    let stage3Factor = 0;
    let shedFactor = 0;

    if (elapsed < 30.0) {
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
      const cyc = (elapsed - 30.0) % 18.0;
      stage2Factor = 1;

      if (cyc < 4.0) {
        potScale = 1.08;
        stage3Factor = 1;
        if (asciiCaption) asciiCaption.textContent = 'mekar sempurna khusus buat kamuu, sayangg';
      } else if (cyc < 9.0) {
        const t = (cyc - 4.0) / 5.0;
        potScale = lerp(1.08, 0.84, easeInOutSine(t));
        stage3Factor = 1 - easeInOutSine(t);
        shedFactor = t;
        if (asciiCaption) asciiCaption.textContent = 'kelopak berguguran pelan di tengah rintik hujan...';
      } else if (cyc < 12.0) {
        potScale = 0.84;
        stage3Factor = 0;
        if (asciiCaption) asciiCaption.textContent = 'berputar tenang menunggu mekar kembali...';
      } else {
        const t = (cyc - 12.0) / 6.0;
        potScale = lerp(0.84, 1.08, easeInOutSine(t));
        stage3Factor = easeOutCubic(t);
        if (asciiCaption) asciiCaption.textContent = 'tumbuh dan bermekaran lagi buat kamuu...';
      }
    }

    if (potScale > 0.02) {
      drawPot3D(rotY, potScale);
      drawOrnamentalGrassAndVines(rotY, potScale, stage2Factor, stage3Factor, elapsed);
    }

    if (elapsed >= 2.6) {
      const potTopY = -13 + 17.5 * potScale;
      const trunkP = clamp01((elapsed - 2.6) / 1.4);
      const trunkTop = potTopY + 18 * potScale;
      drawCurve3D([0, potTopY - 0.5, 0], [0.4, (potTopY + trunkTop) * 0.5, 0], [0, trunkTop, 0], rotY, trunkP, [22, 108, 62], [68, 192, 118], 1.4);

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

        drawCurve3D([0, potTopY + 6 * potScale, 0], [cx, cy, cz], [tx, ty, tz], rotY, branchP, [26, 122, 72], [86, 212, 134], 1.08);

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

    if (shedFactor > 0) {
      drawFallingPetals(rotY, shedFactor);
    }

    // 8. RENDER HIGH-DENSITY 148x186 SHADED COLORED ASCII + TWINKLING STARLIGHT
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, asciiCanvas.width, asciiCanvas.height);

    const cellW = asciiCanvas.width / COLS;
    const cellH = asciiCanvas.height / ROWS;
    ctx.font = `bold ${Math.max(4, Math.ceil(cellH + 0.5))}px "Courier Prime", monospace`;
    ctx.textBaseline = 'top';

    // Taburan bintang halus latar (seperti referensi)
    for (let i = 0; i < BG_STARS.length; i++) {
      const s = BG_STARS[i];
      if (zBuf[s.y * COLS + s.x] > -9000) continue;
      const tw = 0.35 + 0.65 * Math.sin(elapsed * 2.2 + s.phase);
      ctx.fillStyle = `rgba(215, 228, 255, ${tw * 0.65})`;
      ctx.fillText(tw > 0.75 ? '+' : '.', s.x * cellW, s.y * cellH);
    }

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const idx = y * COLS + x;
        if (zBuf[idx] <= -9000) continue;

        const r = rBuf[idx];
        const g = gBuf[idx];
        const b = bBuf[idx];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.04) continue;

        let ch;
        if (chBuf[idx]) {
          ch = String.fromCharCode(chBuf[idx]);
        } else {
          // Pilih karakter ASCII super-halus dari 70-level density ramp + Sobel tepi tipis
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

        // Color blending & shadow shading: pertahankan bayangan gelap sambil tetap membuat warna kaya!
        const maxC = Math.max(r, g, b, 1);
        const boost = 0.28 + 0.42 * lum;
        const fr = Math.min(255, Math.round(r * (1 - boost) + (r * (255 / maxC)) * boost));
        const fg = Math.min(255, Math.round(g * (1 - boost) + (g * (255 / maxC)) * boost));
        const fb = Math.min(255, Math.round(b * (1 - boost) + (b * (255 / maxC)) * boost));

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
