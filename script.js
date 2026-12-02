// ==========================================================================
// SCRAPBOOK INTERACTION SCRIPT (Terhubung ke Persistent Audio Shell)
// ==========================================================================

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

document.addEventListener('DOMContentLoaded', () => {
  const sharedAudio = getSharedAudio();

  // 1. Interaksi Tombol Amplop (Hero Section) Menuju surprise.html
  const envelopeBtn = document.getElementById('envelopeBtn');
  if (envelopeBtn) {
    envelopeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetUrl = envelopeBtn.getAttribute('href');

      // Animasi klik sebelum navigasi
      envelopeBtn.classList.add('clicked');

      setTimeout(() => {
        if (sharedAudio && typeof sharedAudio.navigate === 'function') {
          sharedAudio.navigate(targetUrl);
        } else {
          window.location.href = targetUrl;
        }
      }, 450);
    });
  }

  // 2. Interaksi Musik & Piringan Hitam Vinyl (Section 2)
  const vinylBtn = document.getElementById('vinylBtn');
  const vinylRecord = document.getElementById('vinylRecord');
  const bgMusic = document.getElementById('bgMusic');

  let isPlaying = sharedAudio ? sharedAudio.isPlaying() : false;
  if (vinylRecord) {
    vinylRecord.classList.add('spinning');
  }

  if (sharedAudio) {
    // Sinkronkan piringan hitam dengan status audio global
    sharedAudio.subscribe((playing) => {
      isPlaying = playing;
      if (vinylRecord) {
        vinylRecord.classList.toggle('spinning', playing || true);
      }
    });

    if (vinylBtn) {
      vinylBtn.addEventListener('click', () => {
        sharedAudio.toggle().then((playing) => {
          isPlaying = playing;
          if (vinylRecord) {
            vinylRecord.classList.toggle('spinning', playing);
          }
        });
      });
    }
  } else if (vinylBtn && bgMusic) {
    vinylBtn.addEventListener('click', () => {
      if (isPlaying) {
        bgMusic.pause();
        isPlaying = false;
        if (vinylRecord) vinylRecord.classList.remove('spinning');
      } else {
        bgMusic.play().then(() => {
          isPlaying = true;
          if (vinylRecord) vinylRecord.classList.add('spinning');
        }).catch(() => {
          isPlaying = !isPlaying;
          if (vinylRecord) {
            vinylRecord.classList.toggle('spinning', isPlaying);
          }
        });
      }
    });

    bgMusic.addEventListener('play', () => {
      isPlaying = true;
      if (vinylRecord) vinylRecord.classList.add('spinning');
    });

    bgMusic.addEventListener('pause', () => {
      isPlaying = false;
    });
  }

  // 3. Interaksi Video Polaroid (Section 3 - Landscape vlog.mp4)
  const birthdayVideo = document.getElementById('birthdayVideo');
  const videoPlaceholder = document.getElementById('videoPlaceholder');

  function duckBgForVideo() {
    if (sharedAudio) {
      sharedAudio.duck(0.12);
    } else if (bgMusic) {
      bgMusic.volume = 0.12;
    }
  }

  function restoreBgAfterVideo() {
    if (sharedAudio) {
      sharedAudio.restore();
    } else if (bgMusic) {
      bgMusic.volume = 1.0;
    }
  }

  if (videoPlaceholder && birthdayVideo) {
    videoPlaceholder.addEventListener('click', () => {
      birthdayVideo.muted = false;
      birthdayVideo.play().then(() => {
        videoPlaceholder.classList.add('hidden');
        duckBgForVideo();
      }).catch(() => {
        videoPlaceholder.classList.add('hidden');
      });
    });

    birthdayVideo.addEventListener('play', () => {
      videoPlaceholder.classList.add('hidden');
      duckBgForVideo();
    });

    birthdayVideo.addEventListener('pause', () => {
      restoreBgAfterVideo();
      if (birthdayVideo.currentTime === 0) {
        videoPlaceholder.classList.remove('hidden');
      }
    });

    birthdayVideo.addEventListener('ended', () => {
      restoreBgAfterVideo();
    });
  }

  // 4. Parallax Halus saat Scroll (Hormati prefers-reduced-motion)
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    window.addEventListener('scroll', () => {
      const scrollY = window.scrollY;
      const filmstrip = document.querySelector('.filmstrip-wrapper');
      if (filmstrip && scrollY > 200 && scrollY < 1200) {
        const offset = (scrollY - 400) * 0.04;
        filmstrip.style.transform = `rotate(${-3.5 + offset * 0.08}deg) translateY(${offset}px)`;
      }
    }, { passive: true });
  }
});
