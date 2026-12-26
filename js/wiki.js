/* =====================================================
   wiki 主题交互脚本
   ===================================================== */
(function () {
  'use strict';

  /* ---------- 1. 目录树折叠 ---------- */
  document.querySelectorAll('.tree-dir > .tree-label').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var li = btn.parentElement;
      li.classList.toggle('open');
    });
  });

  /* 自动展开当前文章所在目录（服务端已标 open，这里补一层兜底） */
  var active = document.querySelector('.tree-link.active');
  if (active) {
    var el = active.parentElement;
    while (el && el !== document.body) {
      if (el.classList && el.classList.contains('tree-dir')) el.classList.add('open');
      el = el.parentElement;
    }
    var sidebar = document.getElementById('wikiSidebar');
    if (sidebar) {
      /* 让高亮项保持在可视范围中部 */
      var offset = active.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
      if (offset > sidebar.clientHeight * 0.6 || offset < 60) {
        sidebar.scrollTop += offset - sidebar.clientHeight * 0.35;
      }
    }
  }

  /* ---------- 2. 移动端抽屉 ---------- */
  var drawerBtn = document.getElementById('drawerBtn');
  var sidebarClose = document.getElementById('sidebarClose');
  var backdrop = document.createElement('div');
  backdrop.className = 'sidebar-backdrop';
  document.body.appendChild(backdrop);

  function closeDrawer() {
    document.body.classList.remove('drawer-open');
  }
  if (drawerBtn) {
    drawerBtn.addEventListener('click', function () {
      document.body.classList.toggle('drawer-open');
    });
  }
  if (sidebarClose) sidebarClose.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawer();
  });

  /* ---------- 3. 搜索 ---------- */
  var overlay = document.getElementById('searchOverlay');
  var input = document.getElementById('searchInput');
  var resultsBox = document.getElementById('searchResults');
  var trigger = document.getElementById('searchTrigger');
  var closeBtn = document.getElementById('searchClose');
  var searchData = null;
  var searchLoading = false;
  var matches = [];
  var cursor = -1;

  function loadData() {
    if (searchData || searchLoading) return Promise.resolve();
    searchLoading = true;
    return fetch('/search.json')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        searchData = data;
        searchLoading = false;
      })
      .catch(function () {
        searchData = [];
        searchLoading = false;
      });
  }

  function openSearch() {
    if (!overlay) return;
    overlay.hidden = false;
    loadData();
    setTimeout(function () { input.focus(); }, 10);
  }

  function closeSearch() {
    if (!overlay) return;
    overlay.hidden = true;
    input.value = '';
    resultsBox.innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
    matches = [];
    cursor = -1;
  }

  function highlight(text, kw) {
    if (!kw) return escapeHtml(text);
    var idx = text.toLowerCase().indexOf(kw.toLowerCase());
    if (idx < 0) return escapeHtml(text);
    return (
      escapeHtml(text.slice(0, idx)) +
      '<mark>' + escapeHtml(text.slice(idx, idx + kw.length)) + '</mark>' +
      escapeHtml(text.slice(idx + kw.length))
    );
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function render(list, kw) {
    if (!list.length) {
      resultsBox.innerHTML = '<div class="search-empty">没有匹配的文档</div>';
      return;
    }
    resultsBox.innerHTML = list
      .map(function (item, i) {
        var snipIdx = item.text ? item.text.toLowerCase().indexOf(kw.toLowerCase()) : -1;
        var snip = '';
        if (snipIdx >= 0) {
          var start = Math.max(0, snipIdx - 24);
          snip = '…' + item.text.slice(start, start + 90) + '…';
        } else {
          snip = item.text ? item.text.slice(0, 80) + '…' : '';
        }
        return (
          '<a class="search-item' + (i === cursor ? ' active' : '') + '" href="' + item.path + '">' +
          '<div class="si-title">' + highlight(item.title, kw) + '</div>' +
          '<div class="si-meta">' + escapeHtml(item.dir || '未归类') + ' · ' + escapeHtml(item.date || '') + '</div>' +
          (snip ? '<div class="si-snippet">' + escapeHtml(snip) + '</div>' : '') +
          '</a>'
        );
      })
      .join('');
  }

  function search(kw) {
    kw = String(kw || '').trim();
    if (!kw) {
      resultsBox.innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
      matches = [];
      cursor = -1;
      return;
    }
    var lower = kw.toLowerCase();
    matches = (searchData || [])
      .filter(function (item) {
        return (
          (item.title && item.title.toLowerCase().indexOf(lower) >= 0) ||
          (item.dir && item.dir.toLowerCase().indexOf(lower) >= 0) ||
          (item.text && item.text.toLowerCase().indexOf(lower) >= 0)
        );
      })
      .slice(0, 30);
    cursor = matches.length ? 0 : -1;
    render(matches, kw);
  }

  if (trigger) trigger.addEventListener('click', openSearch);
  if (closeBtn) closeBtn.addEventListener('click', closeSearch);
  if (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeSearch();
    });
  }
  if (input) {
    input.addEventListener('input', function () { search(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!matches.length) return;
        cursor = (cursor + 1) % matches.length;
        render(matches, input.value);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!matches.length) return;
        cursor = (cursor - 1 + matches.length) % matches.length;
        render(matches, input.value);
      } else if (e.key === 'Enter') {
        if (cursor >= 0 && matches[cursor]) window.location.href = matches[cursor].path;
      } else if (e.key === 'Escape') {
        closeSearch();
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    var isK = e.key === 'k' || e.key === 'K';
    if ((e.ctrlKey || e.metaKey) && isK) {
      e.preventDefault();
      openSearch();
      return;
    }
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      var tag = document.activeElement.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        openSearch();
      }
    }
  });

  /* ---------- 4. 右侧 TOC 高亮 ---------- */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc-body a[href^="#"]'));
  if (tocLinks.length) {
    var idMap = {};
    var headings = [];
    tocLinks.forEach(function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      var el = document.getElementById(id);
      if (el) {
        idMap[id] = a;
        headings.push(el);
      }
    });

    function setActive(id) {
      tocLinks.forEach(function (a) { a.classList.remove('active'); });
      var link = idMap[id];
      if (link) {
        link.classList.add('active');
        var box = link.closest('.toc-body');
        if (box) {
          var top = link.getBoundingClientRect().top - box.getBoundingClientRect().top;
          if (top < 0 || top > box.clientHeight - 40) {
            link.parentElement.scrollIntoView({ block: 'center' });
          }
        }
      }
    }

    if ('IntersectionObserver' in window) {
      var visible = [];
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            var id = entry.target.id;
            if (entry.isIntersecting) {
              if (visible.indexOf(id) < 0) visible.push(id);
            } else {
              visible = visible.filter(function (x) { return x !== id; });
            }
          });
          if (visible.length) {
            visible.sort(function (a, b) {
              return headings.indexOf(document.getElementById(a)) - headings.indexOf(document.getElementById(b));
            });
            setActive(visible[0]);
          }
        },
        { rootMargin: '-70px 0px -70% 0px', threshold: 0 }
      );
      headings.forEach(function (h) { observer.observe(h); });
    }
  }

  /* ---------- 5. 外链新窗口 ---------- */
  document.querySelectorAll('.doc-body a[href^="http"]').forEach(function (a) {
    if (a.hostname && a.hostname !== window.location.hostname) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
  });
})();
