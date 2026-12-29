// State
let banksData = [];
let ewalletsData = [];
let allItems = [];
let activeFilter = 'all';
let isExpanded = false;
let currentPreviewItem = null;
let lastTesterJson = '';
let toastTimer = null;

const INITIAL_VISIBLE_LIMIT = 12;
const POPULAR_BICS = new Set([
  'CENAIDJA', // BCA
  'BMRIIDJA', // Mandiri
  'BRINIDJA', // BRI
  'BNINIDJA', // BNI
  'BSMDIDJA', // BSI
  'BTANIDJA', // BTN
  'BNIAIDJA', // CIMB Niaga
  'BDINIDJA', // Danamon
  'BBBAIDJA', // Permata
  'JAGBIDJA', // Bank Jago
  'SSPIIDJA', // SeaBank
  'BBLUIDJA', // BCA Digital (blu)
  'FAMAIDJ1', // Superbank
  'ALOBIDJA', // Allo Bank
  'JSABIDJ1', // Bank Saqu
  'SWAGIDJ1', // BSN
  'BDKIIDJ1', // Bank Jakarta
  'SUNIIDJA', // SMBC Indonesia
]);
const POPULAR_EWALLETS = new Set(['dana', 'shopeepay', 'gopay', 'ovo', 'linkaja']);

// Shared DOM
const toast = document.getElementById('toast');
const toastText = document.getElementById('toast-text');

// Landing DOM
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const bankGrid = document.getElementById('bank-grid');
const visibleCount = document.getElementById('visible-count');
const totalCount = document.getElementById('total-count');
const expandActions = document.getElementById('expand-actions');
const showAllBtn = document.getElementById('show-all-btn');

const heroPreview = document.getElementById('hero-preview');
const previewLogo = document.getElementById('preview-logo');
const previewShort = document.getElementById('preview-short');
const previewLegal = document.getElementById('preview-legal');
const previewCode = document.getElementById('preview-code');
const previewBic = document.getElementById('preview-bic');
const previewOffice = document.getElementById('preview-office');
const previewUrl = document.getElementById('preview-url');
const heroCopyJsonBtn = document.getElementById('hero-copy-json');
const heroCopyUrlBtn = document.getElementById('hero-copy-url');

// Init
document.addEventListener('DOMContentLoaded', () => {
  initGliderGroup('hero-switcher', 'hero-glider', '.switcher-btn', (btn) => {
    if (btn.dataset.ewallet) {
      const ew = ewalletsData.find((w) => w.code === btn.dataset.ewallet);
      if (ew) updateHeroPreview(ew, true);
    } else if (btn.dataset.bic) {
      const bank = banksData.find((b) => b.sandi_bic === btn.dataset.bic);
      if (bank) updateHeroPreview(bank, true);
    }
  });

  initGliderGroup('filter-tabs', 'filter-glider', '.filter-btn', (btn) => {
    activeFilter = btn.dataset.filter;
    isExpanded = false;
    renderDirectory();
  });

  initGliderGroup('code-tabs', 'code-glider', '.code-tab', (btn) => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.code-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `panel-${tab}`);
    });
  });

  setupAccordion();
  setupCopyHandlers();
  setupScrollReveal();
  setupDocsTester();
  setupDocsToc();
  setupCopyDocsMarkdown();

  if (bankGrid || heroPreview) {
    setupDirectoryEvents();
    fetchBanks();
  }
});

// Sliding glider pill for segmented tab groups
function initGliderGroup(containerId, gliderId, buttonSelector, onSelect) {
  const container = document.getElementById(containerId);
  const glider = document.getElementById(gliderId);
  if (!container || !glider) return;

  const buttons = Array.from(container.querySelectorAll(buttonSelector));

  const positionGlider = (target) => {
    if (!target) return;
    glider.style.width = `${target.offsetWidth}px`;
    glider.style.transform = `translateX(${target.offsetLeft}px)`;
  };

  const activeBtn = buttons.find((b) => b.classList.contains('active')) || buttons[0];
  requestAnimationFrame(() => positionGlider(activeBtn));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const current = buttons.find((b) => b.classList.contains('active')) || buttons[0];
      positionGlider(current);
    });
  }

  window.addEventListener('resize', () => {
    const current = buttons.find((b) => b.classList.contains('active')) || buttons[0];
    positionGlider(current);
  });

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('active')) return;
      buttons.forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      positionGlider(btn);
      onSelect(btn);
    });
  });
}

// Fetch bank & e-wallet JSON for landing page
async function fetchBanks() {
  try {
    const [banksRes, ewalletsRes] = await Promise.all([
      fetch('/api/banks.json'),
      fetch('/api/ewallets.json')
    ]);
    if (!banksRes.ok) throw new Error(`HTTP ${banksRes.status}`);

    const rawBanks = await banksRes.json();
    const rawEwallets = ewalletsRes.ok ? await ewalletsRes.json() : [];

    banksData = rawBanks
      .map((item) => ({ ...item, _kind: 'bank' }))
      .sort((a, b) => a.name_singkat.localeCompare(b.name_singkat, 'id'));

    ewalletsData = rawEwallets.map((item) => ({ ...item, _kind: 'ewallet' }));

    allItems = [...banksData, ...ewalletsData].sort((a, b) =>
      a.name_singkat.localeCompare(b.name_singkat, 'id')
    );

    if (totalCount) totalCount.textContent = allItems.length;

    const initialBank = banksData.find((b) => b.sandi_bic === 'CENAIDJA') || banksData[0];
    if (initialBank && heroPreview) {
      updateHeroPreview(initialBank, false);
    }

    if (bankGrid) renderDirectory();
  } catch (err) {
    console.error('Gagal memuat data:', err);
    if (bankGrid) {
      bankGrid.innerHTML = `
        <div class="empty-state">
          <i class="ph ph-warning-circle" aria-hidden="true"></i>
          <h3>Data tidak dapat dimuat</h3>
          <p>Periksa koneksi Anda atau jalankan build untuk membuat file API JSON.</p>
        </div>
      `;
    }
    if (expandActions) expandActions.classList.add('hidden');
  }
}

// Strip internal _kind before copying clean JSON
function cleanPayload(item) {
  const { _kind, ...rest } = item;
  return rest;
}

// UUS berbagi kode dengan bank induknya, jadi harus dicari lewat BIC
function bankEndpoint(item) {
  return /\bUUS$/.test(item.name_singkat)
    ? `/api/banks/bic/${encodeURIComponent(item.sandi_bic)}.json`
    : `/api/banks/code/${encodeURIComponent(item.code)}.json`;
}

// Hero Inspector update with subtle swap transition
function updateHeroPreview(item, animate) {
  currentPreviewItem = item;
  const isEwallet = item._kind === 'ewallet' || item.type === 'e-wallet';
  const localLogo = isEwallet
    ? `/logos/ewallets/${encodeURIComponent(item.code)}.png`
    : `/logos/${encodeURIComponent(item.sandi_bic)}.png`;
  const endpointPath = isEwallet
    ? `/api/ewallets/${encodeURIComponent(item.code)}.json`
    : bankEndpoint(item);

  const apply = () => {
    previewLogo.src = localLogo;
    previewLogo.alt = `Logo ${item.name_singkat}`;
    previewShort.textContent = item.name_singkat;
    previewLegal.textContent = item.name;
    previewCode.textContent = item.code;
    previewBic.textContent = item.sandi_bic || 'E-Wallet';
    previewOffice.textContent = isEwallet ? 'Dompet Digital' : item.kode_kantor;
    previewUrl.textContent = endpointPath;
  };

  if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    return;
  }

  heroPreview.classList.add('is-swapping');
  setTimeout(() => {
    apply();
    heroPreview.classList.remove('is-swapping');
  }, 150);
}

// Directory filtering & rendering
function getFilteredBanks() {
  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

  return allItems.filter((item) => {
    const isEwallet = item._kind === 'ewallet';

    if (activeFilter === 'ewallet' && !isEwallet) {
      return false;
    }
    if (activeFilter === 'popular') {
      if (isEwallet && !POPULAR_EWALLETS.has(item.code)) return false;
      if (!isEwallet && !POPULAR_BICS.has(item.sandi_bic)) return false;
    }
    if (activeFilter === 'syariah') {
      if (isEwallet) return false;
      const text = `${item.name} ${item.name_singkat}`.toLowerCase();
      if (!text.includes('syariah') && !text.includes('uus') && item.sandi_bic !== 'BSMDIDJA' && item.sandi_bic !== 'SWAGIDJ1' && item.sandi_bic !== 'MUABIDJA') {
        return false;
      }
    }
    if (activeFilter === 'bpd') {
      if (isEwallet) return false;
      const text = `${item.name} ${item.name_singkat}`.toLowerCase();
      const isBpd =
        text.includes('bpd') ||
        text.includes('pembangunan daerah') ||
        ['BDKIIDJ1', 'SYDKIDJ1', 'PDSBIDJ1', 'SYSBIDJ1', 'PDWSIDJ1', 'SYWSIDJ1', 'SYACIDJ1', 'SYJBIDJ1'].includes(item.sandi_bic);
      if (!isBpd) return false;
    }

    if (!query) return true;
    const bicText = (item.sandi_bic || '').toLowerCase();
    return (
      item.name.toLowerCase().includes(query) ||
      item.name_singkat.toLowerCase().includes(query) ||
      item.code.toLowerCase().includes(query) ||
      bicText.includes(query) ||
      (isEwallet && 'ewallet e-wallet dompet digital'.includes(query))
    );
  });
}

function renderDirectory() {
  if (!bankGrid) return;
  const matches = getFilteredBanks();
  const query = searchInput ? searchInput.value.trim() : '';

  if (visibleCount) visibleCount.textContent = matches.length;

  if (matches.length === 0) {
    bankGrid.innerHTML = `
      <div class="empty-state">
        <i class="ph ph-magnifying-glass" aria-hidden="true"></i>
        <h3>Entitas tidak ditemukan</h3>
        <p>Tidak ada hasil untuk "${escapeHTML(query)}". Coba cari BCA, DANA, ShopeePay, kode 3 digit, atau sandi BIC.</p>
      </div>
    `;
    if (expandActions) expandActions.classList.add('hidden');
    return;
  }

  const showAll = isExpanded || query.length > 0 || activeFilter !== 'all';
  const items = showAll ? matches : matches.slice(0, INITIAL_VISIBLE_LIMIT);

  bankGrid.innerHTML = items.map((item) => {
    const isEwallet = item._kind === 'ewallet';
    const logoSrc = isEwallet
      ? `/logos/ewallets/${encodeURIComponent(item.code)}.png`
      : `/logos/${encodeURIComponent(item.sandi_bic)}.png`;
    const subCode = isEwallet ? (item.sandi_bic || 'E-Wallet') : item.sandi_bic;
    const itemKey = isEwallet ? `ew:${item.code}` : `bk:${item.sandi_bic}`;

    return `
      <article class="bank-card">
        <div class="bank-card-main">
          <div class="bank-logo-box">
            <img
              src="${logoSrc}"
              alt="Logo ${escapeHTML(item.name_singkat)}"
              class="bank-logo"
              width="38"
              height="38"
              loading="lazy"
              decoding="async"
            >
          </div>
          <div class="bank-titles">
            <h3 class="bank-short" title="${escapeHTML(item.name_singkat)}">${escapeHTML(item.name_singkat)}</h3>
            <p class="bank-full" title="${escapeHTML(item.name)}">${escapeHTML(item.name)}</p>
          </div>
        </div>

        <div class="bank-card-foot">
          <div class="bank-codes">
            <span class="code-chip" title="Kode">${escapeHTML(item.code)}</span>
            <span class="bic-text">${escapeHTML(subCode)}</span>
          </div>
          <div class="bank-card-actions">
            <button type="button" class="card-btn copy-code-btn" data-code="${escapeHTML(item.code)}" data-name="${escapeHTML(item.name_singkat)}" title="Salin kode ${escapeHTML(item.code)}">
              <i class="ph ph-copy" aria-hidden="true"></i>
              <span>Kode</span>
            </button>
            <button type="button" class="card-btn copy-json-btn" data-key="${escapeHTML(itemKey)}" title="Salin JSON ${escapeHTML(item.name_singkat)}">
              <span>JSON</span>
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  if (expandActions && showAllBtn) {
    if (query.length === 0 && activeFilter === 'all' && matches.length > INITIAL_VISIBLE_LIMIT) {
      expandActions.classList.remove('hidden');
      showAllBtn.innerHTML = isExpanded
        ? `<span>Tampilkan lebih ringkas</span><i class="ph ph-caret-up" aria-hidden="true"></i>`
        : `<span>Tampilkan semua ${matches.length} bank &amp; e-wallet</span><i class="ph ph-caret-down" aria-hidden="true"></i>`;
    } else {
      expandActions.classList.add('hidden');
    }
  }
}

function setupDirectoryEvents() {
  if (searchInput && clearSearchBtn) {
    searchInput.addEventListener('input', () => {
      clearSearchBtn.classList.toggle('hidden', searchInput.value.trim().length === 0);
      renderDirectory();
    });

    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearSearchBtn.classList.add('hidden');
      renderDirectory();
      searchInput.focus();
    });
  }

  if (showAllBtn) {
    showAllBtn.addEventListener('click', () => {
      isExpanded = !isExpanded;
      renderDirectory();
      if (!isExpanded) {
        document.getElementById('directory').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  if (bankGrid) {
    bankGrid.addEventListener('click', (e) => {
      const codeBtn = e.target.closest('.copy-code-btn');
      if (codeBtn) {
        copyText(codeBtn.dataset.code, `Kode ${codeBtn.dataset.name} (${codeBtn.dataset.code}) disalin`);
        return;
      }

      const jsonBtn = e.target.closest('.copy-json-btn');
      if (jsonBtn) {
        const key = jsonBtn.dataset.key;
        const found = allItems.find((item) => {
          const k = item._kind === 'ewallet' ? `ew:${item.code}` : `bk:${item.sandi_bic}`;
          return k === key;
        });
        if (found) {
          copyText(JSON.stringify(cleanPayload(found), null, 2), `JSON ${found.name_singkat} disalin`);
        }
      }
    });
  }
}

// Docs Page: Live Interactive Endpoint Tester
function setupDocsTester() {
  const form = document.getElementById('api-tester-form');
  if (!form) return;

  const modeEl = document.getElementById('tester-mode');
  const valueEl = document.getElementById('tester-value');
  const resolvedUrlEl = document.getElementById('tester-resolved-url');
  const statusEl = document.getElementById('tester-status');
  const previewWrap = document.getElementById('tester-logo-preview');
  const logoImg = document.getElementById('tester-logo-img');
  const shortEl = document.getElementById('tester-bank-short');
  const nameEl = document.getElementById('tester-bank-name');
  const outputEl = document.getElementById('tester-output');
  const copyJsonBtn = document.getElementById('tester-copy-json');

  lastTesterJson = outputEl.textContent.trim();

  modeEl.addEventListener('change', () => {
    const mode = modeEl.value;
    if (mode === 'all' || mode === 'ewallets') {
      valueEl.disabled = true;
      valueEl.value = '';
      valueEl.placeholder = 'Tidak perlu parameter';
    } else if (mode === 'ewallet') {
      valueEl.disabled = false;
      if (!valueEl.value || /^\d+$/.test(valueEl.value) || valueEl.value === 'SWAGIDJ1') valueEl.value = 'dana';
      valueEl.placeholder = 'Cth: dana, shopeepay, gopay, ovo';
    } else if (mode === 'bic') {
      valueEl.disabled = false;
      if (!valueEl.value || /^\d+$/.test(valueEl.value) || valueEl.value === 'dana') valueEl.value = 'SWAGIDJ1';
      valueEl.placeholder = 'Cth: CENAIDJA atau SWAGIDJ1';
    } else {
      valueEl.disabled = false;
      if (!valueEl.value || !/^\d+$/.test(valueEl.value)) valueEl.value = '014';
      valueEl.placeholder = 'Cth: 014, 008, 405';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mode = modeEl.value;
    const rawVal = valueEl.value.trim();

    let path = '/api/banks.json';
    if (mode === 'ewallets') {
      path = '/api/ewallets.json';
    } else if (mode === 'ewallet') {
      const slug = rawVal.toLowerCase().replace(/[^a-z0-9]/g, '');
      valueEl.value = slug;
      path = `/api/ewallets/${encodeURIComponent(slug)}.json`;
    } else if (mode === 'code') {
      const code = rawVal.replace(/[^0-9]/g, '').padStart(3, '0');
      valueEl.value = code;
      path = `/api/banks/code/${encodeURIComponent(code)}.json`;
    } else if (mode === 'bic') {
      const bic = rawVal.toUpperCase().replace(/[^A-Z0-9]/g, '');
      valueEl.value = bic;
      path = `/api/banks/bic/${encodeURIComponent(bic)}.json`;
    }

    resolvedUrlEl.textContent = path;
    statusEl.classList.remove('is-error');
    statusEl.textContent = 'Memuat...';

    try {
      const res = await fetch(path);
      if (!res.ok) {
        statusEl.textContent = `${res.status} Tidak ditemukan`;
        statusEl.classList.add('is-error');
        previewWrap.classList.add('hidden');
        const errPayload = JSON.stringify({ error: 'Data tidak ditemukan', path }, null, 2);
        lastTesterJson = errPayload;
        outputEl.textContent = errPayload;
        return;
      }

      const data = await res.json();
      statusEl.textContent = '200 OK';

      if (Array.isArray(data)) {
        previewWrap.classList.add('hidden');
        const previewSlice = data.slice(0, 3);
        const formatted = JSON.stringify(previewSlice, null, 2) + `\n// ...total ${data.length} entitas di ${path}`;
        lastTesterJson = JSON.stringify(data, null, 2);
        outputEl.textContent = formatted;
      } else {
        previewWrap.classList.remove('hidden');
        const isEw = data.type === 'e-wallet';
        logoImg.src = isEw
          ? `/logos/ewallets/${encodeURIComponent(data.code)}.png`
          : `/logos/${encodeURIComponent(data.sandi_bic)}.png`;
        logoImg.alt = `Logo ${data.name_singkat}`;
        shortEl.textContent = `${data.name_singkat} (${data.code})`;
        nameEl.textContent = data.name;
        const formatted = JSON.stringify(data, null, 2);
        lastTesterJson = formatted;
        outputEl.textContent = formatted;
      }
    } catch (err) {
      statusEl.textContent = 'Gagal memuat';
      statusEl.classList.add('is-error');
      previewWrap.classList.add('hidden');
      outputEl.textContent = String(err);
    }
  });

  if (copyJsonBtn) {
    copyJsonBtn.addEventListener('click', () => {
      if (lastTesterJson) copyText(lastTesterJson, 'Respons JSON disalin');
    });
  }
}

// Docs Page: Active Table of Contents scroll spy
function setupDocsToc() {
  const toc = document.getElementById('docs-toc');
  if (!toc || !('IntersectionObserver' in window)) return;

  const links = Array.from(toc.querySelectorAll('.toc-link'));
  const sections = links
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = `#${entry.target.id}`;
        links.forEach((l) => l.classList.toggle('active', l.getAttribute('href') === id));
      });
    },
    { rootMargin: '-20% 0px -65% 0px', threshold: 0 }
  );

  sections.forEach((sec) => observer.observe(sec));
}

// Docs Page: Copy entire documentation page as clean GitHub-Flavored Markdown
function setupCopyDocsMarkdown() {
  const btn = document.getElementById('copy-page-md');
  if (!btn) return;

  let resetTimer = null;
  const labelEl = btn.querySelector('span');
  const iconEl = btn.querySelector('i');

  btn.addEventListener('click', () => {
    const markdown = buildDocsMarkdown();
    copyText(markdown, 'Dokumentasi disalin sebagai Markdown');

    btn.classList.add('is-copied');
    if (labelEl) labelEl.textContent = 'Tersalin';
    if (iconEl) iconEl.className = 'ph ph-check';

    if (resetTimer) clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      btn.classList.remove('is-copied');
      if (labelEl) labelEl.textContent = 'Salin Markdown';
      if (iconEl) iconEl.className = 'ph ph-copy';
    }, 2000);
  });
}

function normalizeInlineText(el) {
  return (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
}

function buildDocsMarkdown() {
  const lines = [];
  const baseUrl = 'https://list-bank-indonesia.vercel.app';

  const title = normalizeInlineText(document.querySelector('.docs-title'));
  const lead = normalizeInlineText(document.querySelector('.docs-lead'));

  lines.push(`# ${title}`);
  lines.push('');
  lines.push(lead);
  lines.push('');
  lines.push(`- **Base URL:** \`${baseUrl}\``);
  lines.push(`- **Dokumentasi:** ${baseUrl}/docs/`);
  lines.push('');

  // 1. Mulai cepat
  const quickstart = document.getElementById('quickstart');
  if (quickstart) {
    lines.push(`## ${normalizeInlineText(quickstart.querySelector('.docs-h2'))}`);
    lines.push('');
    lines.push(normalizeInlineText(quickstart.querySelector('.docs-p')));
    lines.push('');
    const resolvedPath = normalizeInlineText(document.getElementById('tester-resolved-url'));
    const output = (document.getElementById('tester-output')?.textContent || '').trim();
    if (resolvedPath) {
      lines.push(`Contoh request: \`GET ${baseUrl}${resolvedPath}\``);
      lines.push('');
    }
    if (output) {
      lines.push('```json');
      lines.push(output);
      lines.push('```');
      lines.push('');
    }
  }

  // 2. Daftar endpoint
  const endpoints = document.getElementById('endpoints');
  if (endpoints) {
    lines.push(`## ${normalizeInlineText(endpoints.querySelector('.docs-h2'))}`);
    lines.push('');
    lines.push(normalizeInlineText(endpoints.querySelector('.docs-p')));
    lines.push('');

    endpoints.querySelectorAll('.endpoint-row').forEach((row) => {
      const method = normalizeInlineText(row.querySelector('.method-pill'));
      const path = normalizeInlineText(row.querySelector('.endpoint-path'));
      const summary = normalizeInlineText(row.querySelector('.endpoint-summary'));
      const note = normalizeInlineText(row.querySelector('.drawer-note'));
      const copyUrl = row.querySelector('[data-copy]')?.getAttribute('data-copy');
      const code = (row.querySelector('.drawer-code')?.textContent || '').trim();
      const lang = code.startsWith('<') ? 'html' : 'json';

      lines.push(`### \`${method} ${path}\``);
      lines.push('');
      lines.push(note || summary);
      if (copyUrl) {
        lines.push('');
        lines.push(`- **Contoh URL:** ${copyUrl}`);
      }
      if (code) {
        lines.push('');
        lines.push(`\`\`\`${lang}`);
        lines.push(code);
        lines.push('```');
      }
      lines.push('');
    });
  }

  // 3. Skema data JSON
  const schema = document.getElementById('schema');
  if (schema) {
    lines.push(`## ${normalizeInlineText(schema.querySelector('.docs-h2'))}`);
    lines.push('');
    lines.push(normalizeInlineText(schema.querySelector('.docs-p')));
    lines.push('');
    lines.push('| Field | Tipe | Deskripsi |');
    lines.push('| :--- | :--- | :--- |');
    schema.querySelectorAll('.schema-item').forEach((item) => {
      const key = normalizeInlineText(item.querySelector('.schema-key'));
      const type = normalizeInlineText(item.querySelector('.schema-type'));
      const desc = normalizeInlineText(item.querySelector('.schema-desc')).replace(/\|/g, '\\|');
      lines.push(`| \`${key}\` | \`${type}\` | ${desc} |`);
    });
    lines.push('');
  }

  // 4. Panduan penggunaan logo
  const logos = document.getElementById('logos');
  if (logos) {
    lines.push(`## ${normalizeInlineText(logos.querySelector('.docs-h2'))}`);
    lines.push('');
    lines.push(normalizeInlineText(logos.querySelector('.docs-p')));
    lines.push('');
    lines.push('| Bank | URL Logo |');
    lines.push('| :--- | :--- |');
    logos.querySelectorAll('.logo-sample-card').forEach((card) => {
      const bank = normalizeInlineText(card.querySelector('strong'));
      const url = card.querySelector('[data-copy]')?.getAttribute('data-copy') || '';
      lines.push(`| ${bank} | ${url} |`);
    });
    lines.push('');
    logos.querySelectorAll('.guide-block').forEach((block) => {
      lines.push(`### ${normalizeInlineText(block.querySelector('.docs-h3'))}`);
      lines.push('');
      lines.push(normalizeInlineText(block.querySelector('.docs-p')));
      lines.push('');
    });
  }

  // 5. Contoh integrasi
  const examples = document.getElementById('examples');
  if (examples) {
    const langMap = {
      js: 'javascript',
      react: 'jsx',
      logo: 'html',
      flutter: 'dart',
      python: 'python',
      php: 'php',
      curl: 'bash',
    };

    lines.push(`## ${normalizeInlineText(examples.querySelector('.docs-h2'))}`);
    lines.push('');
    lines.push(normalizeInlineText(examples.querySelector('.docs-p')));
    lines.push('');

    examples.querySelectorAll('.code-tab').forEach((tab) => {
      const key = tab.dataset.tab;
      const tabTitle = normalizeInlineText(tab);
      const panel = document.getElementById(`panel-${key}`);
      const code = (panel?.textContent || '').trim();
      if (!code) return;

      lines.push(`### ${tabTitle}`);
      lines.push('');
      lines.push(`\`\`\`${langMap[key] || ''}`);
      lines.push(code);
      lines.push('```');
      lines.push('');
    });
  }

  // 6. CORS, performa, dan lisensi
  const notes = document.getElementById('notes');
  if (notes) {
    lines.push(`## ${normalizeInlineText(notes.querySelector('.docs-h2'))}`);
    lines.push('');
    notes.querySelectorAll('.note-row').forEach((row) => {
      const heading = normalizeInlineText(row.querySelector('strong'));
      const body = normalizeInlineText(row.querySelector('p'));
      lines.push(`- **${heading}:** ${body}`);
    });
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

// Endpoint Accordion
function setupAccordion() {
  const rows = Array.from(document.querySelectorAll('.endpoint-row'));
  rows.forEach((row) => {
    const trigger = row.querySelector('.endpoint-trigger');
    if (!trigger) return;

    trigger.addEventListener('click', () => {
      const willOpen = !row.classList.contains('open');
      rows.forEach((other) => {
        other.classList.remove('open');
        const otherTrigger = other.querySelector('.endpoint-trigger');
        if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        row.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

// Copy buttons across landing & docs
function setupCopyHandlers() {
  if (heroCopyJsonBtn) {
    heroCopyJsonBtn.addEventListener('click', () => {
      if (!currentPreviewItem) return;
      copyText(JSON.stringify(cleanPayload(currentPreviewItem), null, 2), `JSON ${currentPreviewItem.name_singkat} disalin`);
    });
  }

  if (heroCopyUrlBtn) {
    heroCopyUrlBtn.addEventListener('click', () => {
      if (!currentPreviewItem) return;
      const isEw = currentPreviewItem._kind === 'ewallet' || currentPreviewItem.type === 'e-wallet';
      const fullUrl = isEw
        ? `https://list-bank-indonesia.vercel.app/api/ewallets/${encodeURIComponent(currentPreviewItem.code)}.json`
        : `https://list-bank-indonesia.vercel.app${bankEndpoint(currentPreviewItem)}`;
      copyText(fullUrl, 'URL endpoint disalin');
    });
  }

  const copyActiveCodeBtn = document.getElementById('copy-active-code');
  if (copyActiveCodeBtn) {
    copyActiveCodeBtn.addEventListener('click', () => {
      const activePanel = document.querySelector('.code-panel.active');
      if (activePanel) {
        copyText(activePanel.textContent.trim(), 'Contoh kode disalin');
      }
    });
  }

  document.body.addEventListener('click', (e) => {
    const copyEl = e.target.closest('[data-copy]');
    if (!copyEl) return;
    copyText(copyEl.dataset.copy, 'URL disalin');
  });
}

// Scroll Reveal via IntersectionObserver (no window scroll listener)
function setupScrollReveal() {
  const sections = document.querySelectorAll('.reveal');
  if (!sections.length) return;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    sections.forEach((s) => s.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
  );

  sections.forEach((s) => observer.observe(s));
}

// Clipboard + Toast
function copyText(value, message) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(value).then(() => showToast(message)).catch(() => fallbackCopy(value, message));
  } else {
    fallbackCopy(value, message);
  }
}

function fallbackCopy(value, message) {
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
    showToast(message);
  } catch (err) {
    console.error('Gagal menyalin:', err);
  }
  document.body.removeChild(textarea);
}

function showToast(message) {
  if (!toast || !toastText) return;
  toastText.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2200);
}

function escapeHTML(str) {
  return String(str).replace(/[&<>'"]/g, (tag) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  }[tag] || tag));
}
