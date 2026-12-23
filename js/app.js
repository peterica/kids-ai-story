/* ==========================================================================
   AI 탐험 이야기 — 정적 웹앱 스크립트
   - data/episodes.json: 20편 메타데이터 + 사전 렌더링된 HTML
   - videos.json: 편별 유튜브 videoId 매핑 (빈 문자열이면 "영상 준비 중")
   - 해시 라우팅: index.html#01-01
   ========================================================================== */
(() => {
  'use strict';

  const GROUPS = [
    { id: 'start', label: '시작' },
    { id: 'history', label: '역사 축' },
    { id: 'inquiry', label: '탐구 축' },
  ];

  const VIDEO_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;
  const SITE_TITLE = '패카스쿨 | Peca School';
  const HOME_TITLE = '패카스쿨 | Peca School — AI를 배우고, AI랑 영어로 떠드는 매일 10분';

  const state = {
    episodes: [],
    byId: new Map(),
    order: [],
    videos: {},
    currentId: null,
  };

  const els = {
    sidebar: document.getElementById('sidebar'),
    toc: document.getElementById('toc'),
    backdrop: document.getElementById('sidebarBackdrop'),
    menuBtn: document.getElementById('menuBtn'),
    drawerClose: document.getElementById('drawerClose'),
    epBadge: document.getElementById('epBadge'),
    epGroup: document.getElementById('epGroup'),
    epGuide: document.getElementById('epGuide'),
    epTitle: document.getElementById('epTitle'),
    epMeta: document.getElementById('epMeta'),
    videoBox: document.getElementById('videoBox'),
    articleBody: document.getElementById('articleBody'),
    prevSlot: document.getElementById('prevSlot'),
    nextSlot: document.getElementById('nextSlot'),
    topbarEp: document.getElementById('topbarEp'),
    progressBar: document.getElementById('progressBar'),
    content: document.getElementById('content'),
    hub: document.getElementById('hub'),
    episode: document.getElementById('episode'),
  };

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------------------------------------------------------------------
     Init
     --------------------------------------------------------------------- */

  async function init() {
    setupDrawer();
    setupProgress();
    setupSkipLink();

    try {
      const [epRes, vidRes] = await Promise.all([
        fetch('./data/episodes.json', { cache: 'no-store' }),
        fetch('./videos.json', { cache: 'no-store' }).catch(() => null),
      ]);

      if (!epRes.ok) {
        throw new Error('episodes.json 요청 실패: ' + epRes.status);
      }

      const payload = await epRes.json();
      state.episodes = Array.isArray(payload.episodes) ? payload.episodes : [];
      state.order = state.episodes.map((ep) => ep.id);
      state.byId = new Map(state.episodes.map((ep) => [ep.id, ep]));

      if (vidRes && vidRes.ok) {
        try {
          const videos = await vidRes.json();
          state.videos = videos && typeof videos === 'object' ? videos : {};
        } catch (err) {
          state.videos = {};
        }
      }

      if (!state.episodes.length) {
        throw new Error('episodes.json에 편이 없습니다');
      }
    } catch (err) {
      console.error(err);
      els.epTitle.textContent = '내용을 불러오지 못했어요';
      els.epMeta.textContent = '';
      els.articleBody.innerHTML =
        '<p>잠시 후 페이지를 새로고침해 주세요. 문제가 계속되면 ' +
        '<a href="https://github.com/peterica/kids-ai-story">GitHub 저장소</a>를 확인해 주세요.</p>';
      els.videoBox.innerHTML = '';
      return;
    }

    buildToc();
    window.addEventListener('hashchange', () => renderFromHash(true));
    renderFromHash(false);
  }

  /* ---------------------------------------------------------------------
     Routing
     --------------------------------------------------------------------- */

  // 해시가 편 ID(#01-01)면 그 ID를, 아니면 null을 돌려준다.
  function resolveHashId() {
    const raw = window.location.hash.replace(/^#/, '').trim();
    if (!raw) return null;
    if (state.byId.has(raw)) return raw;
    try {
      const decoded = decodeURIComponent(raw);
      if (state.byId.has(decoded)) return decoded;
    } catch (err) {
      /* ignore malformed escapes */
    }
    return null;
  }

  function renderFromHash(isNavigation) {
    const id = resolveHashId();
    if (id) {
      const ep = state.byId.get(id);
      if (!ep) return;
      showEpisode(ep, isNavigation);
      closeDrawer();
      return;
    }

    const raw = window.location.hash.replace(/^#/, '').trim();
    const isHubAnchor = raw === '' || raw === 'hub' || raw === 'starter-kit';
    // 편을 읽는 중에는 '#content' 같은 보조 앵커 해시로 편 화면을 벗어나지 않는다.
    if (!isHubAnchor && state.currentId) return;

    showHub(raw, Boolean(state.currentId));
    closeDrawer();
  }

  function showEpisode(ep, animate) {
    els.hub.hidden = true;
    els.episode.hidden = false;
    document.body.classList.remove('is-hub');
    els.topbarEp.hidden = false;
    renderEpisode(ep, animate);
  }

  function showHub(anchor, fromEpisode) {
    state.currentId = null;
    els.hub.hidden = false;
    els.episode.hidden = true;
    // 숨긴 편의 영상이 뒤에서 계속 재생되지 않도록 플레이어를 비운다. (편을 다시 열면 renderVideo가 새로 만든다)
    els.videoBox.replaceChildren();
    document.body.classList.add('is-hub');
    els.topbarEp.hidden = true;
    els.toc.querySelectorAll('.toc-item.is-active').forEach((link) => {
      link.classList.remove('is-active');
      link.removeAttribute('aria-current');
    });
    document.title = HOME_TITLE;

    if (anchor && anchor !== 'hub') {
      const target = document.getElementById(anchor);
      if (target) {
        window.requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    } else if (fromEpisode) {
      window.scrollTo(0, 0);
    }
  }

  function setupSkipLink() {
    const skip = document.querySelector('.skip-link');
    if (!skip) return;
    skip.addEventListener('click', (event) => {
      event.preventDefault();
      els.content.focus({ preventScroll: true });
      els.content.scrollIntoView({ block: 'start' });
    });
  }

  /* ---------------------------------------------------------------------
     TOC
     --------------------------------------------------------------------- */

  function buildToc() {
    const frag = document.createDocumentFragment();

    GROUPS.forEach((group) => {
      const items = state.episodes.filter((ep) => ep.group === group.id);
      if (!items.length) return;

      const section = document.createElement('div');
      section.className = 'toc-group';

      const label = document.createElement('div');
      label.className = 'toc-group-label';
      label.textContent = group.label;
      section.appendChild(label);

      items.forEach((ep) => {
        const a = document.createElement('a');
        a.className = 'toc-item';
        a.href = '#' + ep.id;
        a.dataset.id = ep.id;
        if (ep.id.includes('-')) a.classList.add('is-sub');

        const num = document.createElement('span');
        num.className = 'toc-num';
        num.textContent = ep.number;

        const title = document.createElement('span');
        title.className = 'toc-title';
        title.textContent = ep.title;

        a.appendChild(num);
        a.appendChild(title);

        if (ep.isGuide) {
          const tag = document.createElement('span');
          tag.className = 'toc-tag';
          tag.textContent = '가이드';
          a.appendChild(tag);
        }

        section.appendChild(a);
      });

      frag.appendChild(section);
    });

    els.toc.replaceChildren(frag);
  }

  function markActiveToc(id) {
    els.toc.querySelectorAll('.toc-item').forEach((link) => {
      const active = link.dataset.id === id;
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    const activeLink = els.toc.querySelector('.toc-item.is-active');
    if (activeLink) {
      const tocRect = els.toc.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      if (linkRect.top < tocRect.top + 8) {
        els.toc.scrollTop -= tocRect.top + 8 - linkRect.top;
      } else if (linkRect.bottom > tocRect.bottom - 8) {
        els.toc.scrollTop += linkRect.bottom - (tocRect.bottom - 8);
      }
    }
  }

  /* ---------------------------------------------------------------------
     Episode rendering
     --------------------------------------------------------------------- */

  function renderEpisode(ep, animate) {
    const index = state.order.indexOf(ep.id);
    const total = state.order.length;

    els.epBadge.textContent = 'EP ' + ep.number;
    els.epGroup.textContent = ep.groupLabel || '';
    els.epGuide.hidden = !ep.isGuide;

    els.epTitle.textContent = ep.title;
    els.epMeta.textContent = `${total}편 중 ${index + 1}번째 이야기`;
    els.topbarEp.textContent = 'EP ' + ep.number;

    els.articleBody.innerHTML = ep.html || '';

    renderVideo(ep);
    renderNav(index, total);

    document.title = `${ep.number}. ${ep.title} — ${SITE_TITLE}`;

    markActiveToc(ep.id);

    const sameEpisode = state.currentId === ep.id;
    state.currentId = ep.id;

    if (!sameEpisode) {
      window.scrollTo(0, 0);
      if (animate) {
        els.content.classList.remove('ep-enter');
        // force reflow so the animation can replay
        void els.content.offsetWidth;
        els.content.classList.add('ep-enter');
        els.content.focus({ preventScroll: true });
      }
      updateProgress();
    }
  }

  function renderVideo(ep) {
    const raw = state.videos[ep.id];
    const videoId = typeof raw === 'string' ? raw.trim() : '';

    if (VIDEO_ID_RE.test(videoId)) {
      const frame = document.createElement('div');
      frame.className = 'video-frame';

      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`;
      iframe.title = `${ep.number}. ${ep.title} 영상`;
      iframe.loading = 'lazy';
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;

      frame.appendChild(iframe);
      els.videoBox.replaceChildren(frame);
      return;
    }

    els.videoBox.innerHTML = `
      <div class="video-frame video-placeholder" role="note" aria-label="영상 준비 중">
        <div class="video-placeholder-inner">
          <div class="vp-icon" aria-hidden="true">🎬</div>
          <p class="vp-title">🎬 영상 준비 중입니다</p>
          <p class="vp-sub">유튜브에 영상이 올라오면 이곳에서 바로 재생돼요. 그동안 아래 글을 먼저 읽어 보세요!</p>
        </div>
      </div>`;
  }

  function navCardHtml(kind, ep) {
    const isPrev = kind === 'prev';
    const dir = isPrev ? '← 이전 편' : '다음 편 →';
    return `
      <a class="nav-card nav-${kind}" href="#${esc(ep.id)}">
        <span class="nav-dir">${dir}</span>
        <span class="nav-name"><span class="nav-num">${esc(ep.number)}</span>${esc(ep.title)}</span>
      </a>`;
  }

  function navDisabledHtml(kind) {
    const isPrev = kind === 'prev';
    return `
      <span class="nav-card is-disabled" aria-disabled="true">
        <span class="nav-dir">${isPrev ? '← 이전 편' : '다음 편 →'}</span>
        <span class="nav-name">${isPrev ? '첫 번째 이야기예요' : '마지막 이야기예요'}</span>
      </span>`;
  }

  function renderNav(index, total) {
    const prev = index > 0 ? state.byId.get(state.order[index - 1]) : null;
    const next = index < total - 1 ? state.byId.get(state.order[index + 1]) : null;

    els.prevSlot.innerHTML = prev ? navCardHtml('prev', prev) : navDisabledHtml('prev');
    els.nextSlot.innerHTML = next ? navCardHtml('next', next) : navDisabledHtml('next');
  }

  /* ---------------------------------------------------------------------
     Drawer (mobile)
     --------------------------------------------------------------------- */

  function openDrawer() {
    els.sidebar.classList.add('is-open');
    els.backdrop.hidden = false;
    document.body.classList.add('drawer-open');
    els.menuBtn.setAttribute('aria-expanded', 'true');
    const active = els.toc.querySelector('.toc-item.is-active');
    (active || els.drawerClose).focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (!els.sidebar.classList.contains('is-open')) return;
    els.sidebar.classList.remove('is-open');
    els.backdrop.hidden = true;
    document.body.classList.remove('drawer-open');
    els.menuBtn.setAttribute('aria-expanded', 'false');
  }

  function setupDrawer() {
    els.menuBtn.addEventListener('click', () => {
      if (els.sidebar.classList.contains('is-open')) {
        closeDrawer();
      } else {
        openDrawer();
      }
    });

    els.drawerClose.addEventListener('click', () => {
      closeDrawer();
      els.menuBtn.focus({ preventScroll: true });
    });

    els.backdrop.addEventListener('click', closeDrawer);

    els.toc.addEventListener('click', (event) => {
      const link = event.target.closest('a.toc-item');
      if (link) closeDrawer();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (els.sidebar.classList.contains('is-open')) {
          closeDrawer();
          els.menuBtn.focus({ preventScroll: true });
        }
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth >= 768) closeDrawer();
    });
  }

  /* ---------------------------------------------------------------------
     Reading progress
     --------------------------------------------------------------------- */

  function updateProgress() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    els.progressBar.style.transform = `scaleX(${ratio})`;
  }

  function setupProgress() {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        updateProgress();
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  /* ---------------------------------------------------------------------
     Go
     --------------------------------------------------------------------- */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
