(function () {
  'use strict';

  // --- Configuration ---
  const PLAYLIST_LOCAL = 'playlist.json';

  // --- Option A: Load playlist from API (uncomment when API is ready and comment Option B below) ---
  // const PLAYLIST_API_URL = 'https://your-api.example.com/playlist.json';
  // function loadPlaylist() {
  //   return fetch(PLAYLIST_API_URL)
  //     .then(function (res) {
  //       if (!res.ok) throw new Error('Failed to load playlist');
  //       return res.json();
  //     })
  //     .then(function (data) {
  //       if (Array.isArray(data)) {
  //         return { tracks: data, thikrToday: null };
  //       }
  //       return {
  //         tracks: data.tracks || data.items || [],
  //         thikrToday: data.thikrToday || null
  //       };
  //     });
  // }

  function loadPlaylistLocal() {
    return fetch(PLAYLIST_LOCAL)
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load playlist');
        return res.json();
      })
      .then(function (data) {
        if (Array.isArray(data)) {
          return { tracks: data, thikrToday: null };
        }
        return {
          tracks: data.tracks || data.items || [],
          thikrToday: data.thikrToday || null
        };
      });
  }

  // --- Option B: Load from local file (default; comment this when using Option A) ---
  function loadPlaylist() {
    return loadPlaylistLocal();
  }

  // --- DOM ---
  var audio = document.getElementById('audio');
  var trackTitleEl = document.getElementById('trackTitle');
  var btnPlay = document.getElementById('btnPlay');
  var btnPrev = document.getElementById('btnPrev');
  var btnNext = document.getElementById('btnNext');
  var progressEl = document.getElementById('progress');
  var progressWrap = document.getElementById('progressWrap');
  var playlistEl = document.getElementById('playlist');
  var playlistLoading = document.getElementById('playlistLoading');
  var playlistError = document.getElementById('playlistError');

  var playlist = [];
  var currentIndex = -1;

  function showLoading(show) {
    playlistLoading.hidden = !show;
    if (show) {
      playlistError.hidden = true;
      playlistEl.innerHTML = '';
    }
  }

  function showError(message) {
    playlistError.hidden = false;
    playlistError.textContent = message || 'حدث خطأ في تحميل القائمة';
    playlistEl.innerHTML = '';
  }

  function hideError() {
    playlistError.hidden = true;
  }

  function renderPlaylist() {
    playlistEl.innerHTML = '';
    playlist.forEach(function (item, index) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'playlist-item' + (index === currentIndex ? ' current' : '');
      btn.textContent = item.title || 'Track ' + (index + 1);
      btn.setAttribute('data-index', String(index));
      btn.addEventListener('click', function () {
        playIndex(index);
      });
      li.appendChild(btn);
      playlistEl.appendChild(li);
    });
  }

  function updatePlaylistCurrent() {
    var items = playlistEl.querySelectorAll('.playlist-item');
    items.forEach(function (el, i) {
      el.classList.toggle('current', i === currentIndex);
    });
  }

  function playIndex(index) {
    if (index < 0 || index >= playlist.length) return;
    var item = playlist[index];
    if (!item || !item.url) return;
    currentIndex = index;
    audio.src = item.url;
    audio.load();
    audio.play().catch(function () {});
    trackTitleEl.textContent = item.title || '—';
    updatePlaylistCurrent();
    updateMediaSessionMetadata(item);
  }

  function updateMediaSessionMetadata(item) {
    if (!navigator.mediaSession) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: item.title || 'أذكار',
      artist: 'أذكار',
      album: ''
    });
  }

  function setupMediaSession() {
    if (!navigator.mediaSession) return;

    navigator.mediaSession.setActionHandler('play', function () {
      audio.play().catch(function () {});
    });
    navigator.mediaSession.setActionHandler('pause', function () {
      audio.pause();
    });
    navigator.mediaSession.setActionHandler('previoustrack', function () {
      if (currentIndex <= 0) {
        audio.currentTime = 0;
        return;
      }
      playIndex(currentIndex - 1);
    });
    navigator.mediaSession.setActionHandler('nexttrack', function () {
      if (currentIndex < 0 || currentIndex >= playlist.length - 1) return;
      playIndex(currentIndex + 1);
    });
  }

  function nextTrack() {
    if (currentIndex < playlist.length - 1) {
      playIndex(currentIndex + 1);
    } else {
      audio.pause();
      audio.currentTime = 0;
      btnPlay.classList.remove('playing');
      btnPlay.setAttribute('aria-label', 'تشغيل / إيقاف');
      trackTitleEl.textContent = '—';
      currentIndex = -1;
      updatePlaylistCurrent();
    }
  }

  function prevTrack() {
    if (audio.currentTime > 2) {
      audio.currentTime = 0;
      return;
    }
    if (currentIndex > 0) {
      playIndex(currentIndex - 1);
    } else {
      audio.currentTime = 0;
    }
  }

  function updateProgress() {
    if (!progressEl || !audio.duration || !isFinite(audio.duration)) return;
    var pct = (audio.currentTime / audio.duration) * 100;
    progressEl.value = pct;
  }

  function init() {
    showLoading(true);
    hideError();

    loadPlaylist()
      .then(function (data) {
        playlist = (data.tracks || data).filter(function (item) {
          return item && item.url;
        });
        var thikrTodayEl = document.getElementById('thikrToday');
        if (thikrTodayEl && data.thikrToday) {
          thikrTodayEl.textContent = data.thikrToday;
        }
        showLoading(false);
        if (playlist.length === 0) {
          showError('لا توجد عناصر في القائمة');
          return;
        }
        renderPlaylist();
        setupMediaSession();

        btnPlay.addEventListener('click', function () {
          if (audio.paused) {
            if (currentIndex < 0) playIndex(0);
            else audio.play().catch(function () {});
          } else {
            audio.pause();
          }
        });

        btnPrev.addEventListener('click', prevTrack);
        btnNext.addEventListener('click', function () {
          if (currentIndex < playlist.length - 1) {
            playIndex(currentIndex + 1);
          }
        });

        audio.addEventListener('play', function () {
          btnPlay.classList.add('playing');
          btnPlay.textContent = '❚❚';
          btnPlay.setAttribute('aria-label', 'إيقاف');
        });
        audio.addEventListener('pause', function () {
          btnPlay.classList.remove('playing');
          btnPlay.textContent = '▶';
          btnPlay.setAttribute('aria-label', 'تشغيل / إيقاف');
        });
        audio.addEventListener('ended', nextTrack);
        audio.addEventListener('timeupdate', updateProgress);
        audio.addEventListener('loadedmetadata', updateProgress);
        audio.addEventListener('error', function () {
          if (currentIndex >= 0 && currentIndex < playlist.length) {
            trackTitleEl.textContent = 'تعذر تحميل المقطع';
            setTimeout(function () {
              nextTrack();
            }, 1500);
          }
        });

        function seekFromEvent(e) {
          if (!audio.duration || !isFinite(audio.duration)) return;
          var target = progressWrap || progressEl;
          var rect = target.getBoundingClientRect();
          var x = e.clientX - rect.left;
          var pct = Math.max(0, Math.min(1, x / rect.width));
          audio.currentTime = pct * audio.duration;
          updateProgress();
        }
        if (progressWrap) {
          progressWrap.addEventListener('click', seekFromEvent);
        } else {
          progressEl.addEventListener('click', seekFromEvent);
        }
      })
      .catch(function (err) {
        showLoading(false);
        showError(err.message || 'فشل تحميل القائمة');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
