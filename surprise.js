// ==========================================================================
// SURPRISE.JS — Fairytale Scrapbook Multi-Scene Interactive Script
// Menggunakan Anime.js, Push Notification WA di Atas Layar, & Audio Ducking
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {

  // ------------------------------------------------------------------------
  // 1. INISIALISASI ANIMASI IDLE DONGENG (SETELAH STOP-MOTION ENTRANCE CSS)
  // ------------------------------------------------------------------------
  if (typeof anime !== 'undefined') {

    // Animasi Goyang Kanan-Kiri pada Gambar Kado (tanpa mengganggu wrapper entrance)
    anime({
      targets: '.gift-asset-wrap',
      rotate: function(el, i) {
        return i % 2 === 0 ? [-4, 4] : [4, -4];
      },
      translateX: function(el, i) {
        return i % 2 === 0 ? [-3, 3] : [3, -3];
      },
      direction: 'alternate',
      loop: true,
      easing: 'easeInOutSine',
      delay: function(el, i) {
        return 1150 + i * 250;
      },
      duration: function(el, i) {
        return 2800 + i * 400;
      }
    });

    // Animasi Dua Burung Melayang Halus pada img-nya (agar tidak bentrok dengan entrance wrapper)
    anime({
      targets: '.fairytale-bird-right .bird-img',
      translateY: [-8, 8],
      translateX: [-4, 4],
      rotate: [-3, 3],
      direction: 'alternate',
      loop: true,
      easing: 'easeInOutQuad',
      delay: 1000,
      duration: 3800
    });

    anime({
      targets: '.fairytale-bird-left .bird-img',
      translateY: [8, -8],
      translateX: [4, -4],
      rotate: [3, -3],
      direction: 'alternate',
      loop: true,
      easing: 'easeInOutQuad',
      delay: 1000,
      duration: 4200
    });

    // Animasi Pernapasan Awan Halus (Cloud Breathing)
    anime({
      targets: '.fairytale-clouds',
      scale: [1, 1.02],
      direction: 'alternate',
      loop: true,
      easing: 'easeInOutSine',
      delay: 750,
      duration: 6000
    });

  }

  // ------------------------------------------------------------------------
  // 2. AUDIO LENGKAP: PERSISTENT GLOBAL AUDIO + SOUND EFFECT YIPPIE (AMAN DI FILE://)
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
  const surpriseAudio = document.getElementById('surpriseAudio');
  const yippieAudio = document.getElementById('yippieAudio');
  const printerAudio = document.getElementById('printerAudio');
  const musicToggleBtn = document.getElementById('musicToggleBtn');
  let isAudioPlaying = sharedAudio ? sharedAudio.isPlaying() : false;
  let duckRestoreTimer = null;

  function restoreBgVolume() {
    if (duckRestoreTimer) {
      clearTimeout(duckRestoreTimer);
      duckRestoreTimer = null;
    }
    if (sharedAudio) {
      sharedAudio.restore();
    } else if (surpriseAudio) {
      surpriseAudio.volume = 1.0;
    }
  }

  function playYippieOnce() {
    if (!yippieAudio) return;

    yippieAudio.loop = false;
    yippieAudio.pause();
    yippieAudio.currentTime = 0;

    if (sharedAudio && sharedAudio.isPlaying()) {
      sharedAudio.duck(0.2);
    } else if (surpriseAudio && isAudioPlaying) {
      surpriseAudio.volume = 0.2;
    }

    if (duckRestoreTimer) clearTimeout(duckRestoreTimer);

    yippieAudio.play().then(() => {
      duckRestoreTimer = setTimeout(restoreBgVolume, 10500);
    }).catch(() => {
      restoreBgVolume();
    });
  }

  function stopYippie() {
    if (yippieAudio) {
      yippieAudio.pause();
      yippieAudio.currentTime = 0;
    }
    restoreBgVolume();
  }

  function playPrinterOnce() {
    if (!printerAudio) return;

    printerAudio.loop = false;
    printerAudio.pause();
    printerAudio.currentTime = 0;
    printerAudio.volume = 1.0;

    if (sharedAudio && sharedAudio.isPlaying()) {
      sharedAudio.duck(0.35);
    } else if (surpriseAudio && isAudioPlaying) {
      surpriseAudio.volume = 0.35;
    }

    if (duckRestoreTimer) clearTimeout(duckRestoreTimer);

    printerAudio.play().then(() => {
      duckRestoreTimer = setTimeout(restoreBgVolume, 5300);
    }).catch(() => {
      restoreBgVolume();
    });
  }

  function stopPrinter() {
    if (printerAudio) {
      printerAudio.pause();
      printerAudio.currentTime = 0;
    }
    restoreBgVolume();
  }

  if (yippieAudio) {
    yippieAudio.addEventListener('ended', restoreBgVolume);
  }

  if (printerAudio) {
    printerAudio.addEventListener('ended', restoreBgVolume);
  }

  if (sharedAudio && musicToggleBtn) {
    sharedAudio.subscribe((playing) => {
      isAudioPlaying = playing;
      musicToggleBtn.classList.toggle('playing', playing);
    });

    musicToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sharedAudio.toggle();
    });
  } else if (musicToggleBtn && surpriseAudio) {
    const startAudioOnFirstTouch = () => {
      if (!isAudioPlaying) {
        surpriseAudio.play().then(() => {
          isAudioPlaying = true;
          musicToggleBtn.classList.add('playing');
        }).catch(() => {});
      }
      document.removeEventListener('click', startAudioOnFirstTouch);
      document.removeEventListener('touchstart', startAudioOnFirstTouch);
    };

    document.addEventListener('click', startAudioOnFirstTouch, { once: true });
    document.addEventListener('touchstart', startAudioOnFirstTouch, { once: true });

    musicToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isAudioPlaying) {
        surpriseAudio.pause();
        isAudioPlaying = false;
        musicToggleBtn.classList.remove('playing');
      } else {
        surpriseAudio.play().then(() => {
          isAudioPlaying = true;
          musicToggleBtn.classList.add('playing');
        }).catch(() => {
          isAudioPlaying = false;
        });
      }
    });

    surpriseAudio.addEventListener('pause', () => {
      isAudioPlaying = false;
      musicToggleBtn.classList.remove('playing');
    });

    surpriseAudio.addEventListener('play', () => {
      isAudioPlaying = true;
      musicToggleBtn.classList.add('playing');
    });
  }

  // Navigasi ke Beranda (jika dibuka standalone tanpa shell, arahkan ke index.html)
  const btnBackHome = document.getElementById('btnBackHome');
  if (btnBackHome && !sharedAudio) {
    btnBackHome.setAttribute('href', 'index.html');
  }

  // ------------------------------------------------------------------------
  // 3. NOTIFIKASI WHATSAPP DI ATAS HALAMAN (PURE CSS KEYFRAME OTOMATIS SAAT ACTIVE)
  // ------------------------------------------------------------------------
  const waNotificationCard = document.getElementById('waNotificationCard');

  function showWaTopBanner() {
    if (!waNotificationCard) return;
    // Restart pure CSS keyframe animation cleanly every time celebration opens
    waNotificationCard.style.animation = 'none';
    void waNotificationCard.offsetWidth;
    waNotificationCard.style.animation = '';
  }

  function hideWaTopBanner() {
    // Otomatis tersembunyi karena berada di dalam #quizStepCelebration
  }

  // ------------------------------------------------------------------------
  // 4. MANAJEMEN SCENE (PILIHAN MENU, SURAT, PHOTOBOOTH, KUIS)
  // ------------------------------------------------------------------------
  const scenes = {
    menu: document.getElementById('sceneMenu'),
    letter: document.getElementById('sceneLetter'),
    photobooth: document.getElementById('scenePhotobooth'),
    quiz: document.getElementById('sceneQuiz')
  };

  const surpriseApp = document.getElementById('surpriseApp');

  function switchScene(targetSceneKey) {
    Object.values(scenes).forEach(scene => {
      if (scene) scene.classList.remove('active');
    });

    if (surpriseApp) {
      surpriseApp.classList.toggle('photobooth-active', targetSceneKey === 'photobooth');
    }

    // Sembunyikan banner WA & hentikan sound effect (yippie / printer) saat berpindah scene
    hideWaTopBanner();
    stopYippie();
    stopPrinter();

    // Restart animasi kartu keluar dari garis hitam & putar sound printer 1x (5 detik) tiap buka Photobooth
    if (targetSceneKey === 'photobooth') {
      const stripEl = document.getElementById('photoboothStripEmerge');
      if (stripEl) {
        stripEl.style.animation = 'none';
        void stripEl.offsetWidth;
        stripEl.style.animation = '';
      }
      playPrinterOnce();
    }

    const target = scenes[targetSceneKey];
    if (target) {
      target.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (typeof anime !== 'undefined') {
        anime({
          targets: target,
          opacity: [0, 1],
          translateY: [16, 0],
          easing: 'easeOutCubic',
          duration: 450
        });
      }
    }
  }

  const btnOpenLetter = document.getElementById('btnOpenLetter');
  const btnOpenPhotobooth = document.getElementById('btnOpenPhotobooth');
  const btnOpenQuiz = document.getElementById('btnOpenQuiz');

  if (btnOpenLetter) {
    btnOpenLetter.addEventListener('click', () => switchScene('letter'));
  }

  if (btnOpenPhotobooth) {
    btnOpenPhotobooth.addEventListener('click', () => switchScene('photobooth'));
  }

  if (btnOpenQuiz) {
    btnOpenQuiz.addEventListener('click', () => {
      switchScene('quiz');
      showQuizStep('quizStepQuestion');
    });
  }

  const backToMenuButtons = document.querySelectorAll('.btn-back-to-menu');
  backToMenuButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      switchScene('menu');
      resetLetterState();
    });
  });

  // ------------------------------------------------------------------------
  // 5. INTERAKSI SURAT CINTA (ENVELOPE -> OPEN ENVELOPE + TYPEWRITER KIRI KE KANAN)
  // ------------------------------------------------------------------------
  const letterClosedView = document.getElementById('letterClosedView');
  const letterOpenedView = document.getElementById('letterOpenedView');
  const btnOpenClosedEnvelope = document.getElementById('btnOpenClosedEnvelope');
  const letterOpenCursive = document.getElementById('letterOpenCursive');
  const letterWrittenContent = document.getElementById('letterWrittenContent');
  const letterNextLink = document.getElementById('letterNextLink');
  const letterTtdImg = document.getElementById('letterTtdImg');
  let typewriterTimers = [];

  function clearTypewriter() {
    typewriterTimers.forEach(t => clearTimeout(t));
    typewriterTimers = [];
  }

  function startLetterTypewriter() {
    if (!letterWrittenContent) return;
    clearTypewriter();
    if (letterNextLink) letterNextLink.classList.remove('ready');
    if (letterTtdImg) letterTtdImg.classList.remove('visible');

    const textTargets = Array.from(letterWrittenContent.querySelectorAll('[data-type]'));
    textTargets.forEach(el => {
      el.textContent = '';
    });

    let currentDelay = 500;
    const charInterval = 28;

    textTargets.forEach((el, idx) => {
      const fullText = el.getAttribute('data-type') || '';
      if (idx === textTargets.length - 1 && letterTtdImg) {
        const ttdTimer = setTimeout(() => {
          letterTtdImg.classList.add('visible');
        }, Math.max(400, currentDelay - 150));
        typewriterTimers.push(ttdTimer);
      }
      for (let i = 0; i < fullText.length; i++) {
        const char = fullText[i];
        const timerId = setTimeout(() => {
          el.textContent += char;
        }, currentDelay);
        typewriterTimers.push(timerId);
        currentDelay += charInterval;
      }
      currentDelay += 160;
    });

    // Munculkan text link "Next →" setelah surat dibuka
    if (letterNextLink) {
      const showNextTimer = setTimeout(() => {
        letterNextLink.classList.add('ready');
      }, Math.min(currentDelay, 1600));
      typewriterTimers.push(showNextTimer);
    }
  }

  function openLetter() {
    if (letterClosedView) letterClosedView.classList.remove('active');
    if (letterOpenedView) letterOpenedView.classList.add('active');
    startLetterTypewriter();
  }

  function resetLetterState() {
    clearTypewriter();
    if (letterNextLink) letterNextLink.classList.remove('ready');
    if (letterTtdImg) letterTtdImg.classList.remove('visible');
    if (letterOpenedView) letterOpenedView.classList.remove('active');
    if (letterClosedView) letterClosedView.classList.add('active');
    if (letterWrittenContent) {
      letterWrittenContent.querySelectorAll('[data-type]').forEach(el => {
        el.textContent = '';
      });
    }
  }

  if (btnOpenClosedEnvelope) {
    btnOpenClosedEnvelope.addEventListener('click', openLetter);
  }

  if (letterOpenCursive) {
    letterOpenCursive.addEventListener('click', openLetter);
  }

  // ------------------------------------------------------------------------
  // 6. INTERAKSI KUIS HADIAH ([ ✓ ] SUKA vs [ ✗ ] SALAH PENCET)
  // ------------------------------------------------------------------------
  const quizSteps = {
    quizStepQuestion: document.getElementById('quizStepQuestion'),
    quizStepWrong: document.getElementById('quizStepWrong'),
    quizStepCelebration: document.getElementById('quizStepCelebration')
  };

  function showQuizStep(stepId) {
    Object.values(quizSteps).forEach(step => {
      if (step) step.classList.remove('active');
    });

    if (scenes.quiz) {
      scenes.quiz.classList.toggle('celebration-active', stepId === 'quizStepCelebration');
    }

    if (stepId !== 'quizStepCelebration') {
      hideWaTopBanner();
      stopYippie();
    }

    const activeStep = quizSteps[stepId];
    if (activeStep) {
      activeStep.classList.add('active');

      if (typeof anime !== 'undefined' && stepId !== 'quizStepCelebration') {
        anime({
          targets: activeStep,
          opacity: [0, 1],
          scale: [0.95, 1],
          easing: 'easeOutCubic',
          duration: 400
        });
      }
    }
  }

  const btnQuizYes = document.getElementById('btnQuizYes');
  const btnQuizNo = document.getElementById('btnQuizNo');
  const btnRetryQuiz = document.getElementById('btnRetryQuiz');
  const heartsContainer = document.getElementById('heartsContainer');

  if (btnQuizNo) {
    btnQuizNo.addEventListener('click', () => {
      showQuizStep('quizStepWrong');
      if (typeof anime !== 'undefined') {
        anime({
          targets: '.wrong-paper-stage',
          translateX: [-10, 10, -8, 8, -4, 4, 0],
          easing: 'easeInOutSine',
          duration: 550
        });
      }
    });
  }

  if (btnRetryQuiz) {
    btnRetryQuiz.addEventListener('click', () => {
      showQuizStep('quizStepQuestion');
    });
  }

  if (btnQuizYes) {
    btnQuizYes.addEventListener('click', () => {
      showQuizStep('quizStepCelebration');
      playYippieOnce();
      spawnCelebrationVectorHearts();
      showWaTopBanner();
    });
  }

  // Efek Hati Melayang Berbasis Vector SVG Murni (Tanpa Emoji)
  function spawnCelebrationVectorHearts() {
    if (!heartsContainer) return;
    heartsContainer.innerHTML = '';
    const heartColors = ['#d32032', '#f6c0c8', '#faedd9', '#e63946', '#ff758f'];

    for (let i = 0; i < 20; i++) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'floating-vector-heart');
      
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z');
      svg.appendChild(path);

      svg.style.left = `${Math.random() * 80 + 10}%`;
      svg.style.top = `${Math.random() * 30 + 55}%`;
      svg.style.fill = heartColors[Math.floor(Math.random() * heartColors.length)];
      heartsContainer.appendChild(svg);

      if (typeof anime !== 'undefined') {
        anime({
          targets: svg,
          translateY: -(180 + Math.random() * 140),
          translateX: (Math.random() - 0.5) * 80,
          scale: [0.5, 1.3],
          opacity: [0.95, 0],
          rotate: (Math.random() - 0.5) * 60,
          duration: 2200 + Math.random() * 900,
          easing: 'easeOutCubic',
          complete: () => svg.remove()
        });
      } else {
        setTimeout(() => svg.remove(), 2500);
      }
    }
  }

});
