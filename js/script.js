(function () {
  'use strict';

  const container = document.getElementById('cardsContainer');
  const searchInput = document.getElementById('searchInput');

  const modalOverlay = document.getElementById('modalOverlay');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalClose = document.getElementById('modalClose');

  /** @type {Array<{name:string, url:string, category:string, description:string, tags:string[], icon:string, extraButton?:{label:string,url?:string,content?:string}}>} */
  let allLinks = [];

  // 分类名和按钮文案里的 emoji 只在数据里保留（便于搜索），渲染时去掉
  const LEADING_DECORATION = /^[^\p{L}\p{N}]+/u;

  const ICON_NO_RESULT =
    '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="m13.5 8.5-5 5"/><path d="m8.5 8.5 5 5"/>' +
    '</svg>';

  const ICON_NO_DATA =
    '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>' +
    '</svg>';

  // ========== 数据加载 ==========
  async function loadLinks() {
    // 优先使用内嵌数据（避免 file:// 下 fetch 受限）
    if (window.__NAV_LINKS__ && window.__NAV_LINKS__.length) {
      allLinks = window.__NAV_LINKS__;
      render(allLinks);
      return;
    }

    // 线上部署时从 JSON 文件加载
    try {
      const res = await fetch('data/links.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      allLinks = await res.json();
      render(allLinks);
    } catch (err) {
      container.innerHTML =
        '<div class="empty-state">' + ICON_NO_DATA + '加载数据失败，请确认 data/links.json 存在</div>';
      console.error('加载 links.json 失败:', err);
    }
  }

  // ========== 渲染 ==========
  function render(links) {
    if (links.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' + ICON_NO_RESULT + '没有匹配的结果</div>';
      return;
    }

    // 按分类分组，顺序取首次出现的位置
    const groups = new Map();
    for (const link of links) {
      const category = stripDecoration(link.category);
      if (!groups.has(category)) {
        groups.set(category, []);
      }
      groups.get(category).push(link);
    }

    let html = '';
    for (const [category, groupLinks] of groups) {
      html += '<section class="category">';
      html += `<h2 class="category-title">${escapeHtml(category)}</h2>`;
      html += '<div class="card-grid">';

      for (const link of groupLinks) {
        const idx = allLinks.indexOf(link);

        const metaHtml = link.tags && link.tags.length
          ? `<span class="card-meta">${link.tags.map(escapeHtml).join(' · ')}</span>`
          : '';

        const extraHtml = link.extraButton
          ? `<span class="card-extra" data-link-index="${idx}">${escapeHtml(stripDecoration(link.extraButton.label))}</span>`
          : '';

        html += `
          <a href="${escapeHtml(link.url)}" class="card" target="_blank" rel="noopener noreferrer" data-link-index="${idx}">
            <span class="card-name">${escapeHtml(link.name)}</span>
            <span class="card-desc">${escapeHtml(link.description)}</span>
            ${metaHtml}
            ${extraHtml}
          </a>`;
      }

      html += '</div></section>';
    }

    container.innerHTML = html;
  }

  // ========== 搜索 ==========
  function filterLinks(query) {
    const q = query.trim().toLowerCase();
    if (!q) return allLinks;

    return allLinks.filter(link => {
      if (link.name.toLowerCase().includes(q)) return true;
      if (link.description.toLowerCase().includes(q)) return true;
      return Boolean(link.tags && link.tags.some(t => t.toLowerCase().includes(q)));
    });
  }

  let debounceTimer;
  function debouncedSearch() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => render(filterLinks(searchInput.value)), 120);
  }

  // ========== 快捷键 ==========
  function onKeyDown(e) {
    // Esc：先关弹窗，再清空搜索
    if (e.key === 'Escape') {
      if (modalOverlay && modalOverlay.classList.contains('active')) {
        closeModal();
        return;
      }
      if (document.activeElement === searchInput) {
        searchInput.blur();
        searchInput.value = '';
        render(allLinks);
      }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  }

  // ========== 工具函数 ==========
  function stripDecoration(str) {
    return String(str).replace(LEADING_DECORATION, '').trim();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function updateShortcutHint() {
    const hint = document.getElementById('searchHint');
    if (!hint) return;
    const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    hint.textContent = isMac ? '⌘K' : 'Ctrl+K';
  }

  // ========== 明暗模式 ==========
  const themeToggle = document.getElementById('themeToggle');
  const THEME_KEY = 'nav-theme';

  function getSystemTheme() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeToggle) {
      const label = theme === 'dark' ? '切换到亮色模式' : '切换到深色模式';
      themeToggle.setAttribute('aria-label', label);
      themeToggle.setAttribute('title', label);
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    localStorage.setItem(THEME_KEY, next);
  }

  function initTheme() {
    applyTheme(localStorage.getItem(THEME_KEY) || getSystemTheme());

    // 未手动选择过时，跟随系统切换
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!localStorage.getItem(THEME_KEY)) {
        applyTheme(e.matches ? 'dark' : 'light');
      }
    });
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
  }

  // ========== 弹窗 ==========
  function openModal(title, markdown) {
    if (!modalOverlay || !modalBody || !modalTitle) return;
    modalTitle.textContent = title;
    if (typeof marked !== 'undefined' && marked.parse) {
      modalBody.innerHTML = marked.parse(markdown);
    } else {
      modalBody.textContent = markdown;
    }
    modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modalOverlay) return;
    modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  if (modalClose) {
    modalClose.addEventListener('click', closeModal);
  }
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }

  // ========== 卡片内按钮（事件委托） ==========
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('.card-extra');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();

    const idx = parseInt(btn.getAttribute('data-link-index'), 10);
    const link = allLinks[idx];
    if (!link || !link.extraButton) return;

    if (link.extraButton.content) {
      openModal(stripDecoration(link.extraButton.label), link.extraButton.content);
      return;
    }

    const url = link.extraButton.url;
    if (url && url !== '#') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  });

  // ========== 初始化 ==========
  searchInput.addEventListener('input', debouncedSearch);
  document.addEventListener('keydown', onKeyDown);

  updateShortcutHint();
  initTheme();
  loadLinks();
})();
