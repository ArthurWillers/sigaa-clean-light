(() => {
  const DEFAULTS = {
    enabled: true,
    enableCss: true,
    enableAcademicPanel: true,
    autoSync: true,
    hideNews: true,
    hideUpdates: true,
    hideEmptyPanels: true,
    hideOfficialMobile: true,
    enableFileDrop: true,
    enableCalendar: true,
    enableSchedule: true,
    enableQuickSearch: true,
  };

  let settings = { ...DEFAULTS };
  let domInitialized = false;

  const CSS_LINK_ID = "sg-clean-css";

  const isPrintablePage = () => {
    const path = (window.location.pathname || "").toLowerCase();
    if (
      !path.includes("/ava/") &&
      /(relatorio|atestado|historico|declaracao|comprovante|imprimir)/.test(path)
    ) {
      return true;
    }

    if (
      document.querySelector(
        "#relatorio, #relatorio-container, #relatorio-cabecalho, #relatorio-rodape, #cabecalhoRelatorio, #imprimir, #relatorio_cabecalho",
      )
    ) {
      return true;
    }

    for (const el of document.querySelectorAll(
      'a[onclick*="window.print"], input[onclick*="window.print"], button[onclick*="window.print"], img[src*="imprimir"]',
    )) {
      if (!el.closest("#formAcoesTurma, #cabecalho, #barraEsquerda, #barraDireita")) {
        return true;
      }
    }

    return false;
  };

  const syncCss = (active) => {
    const shouldApply = active && !isPrintablePage();
    const existing = document.getElementById(CSS_LINK_ID);
    if (shouldApply) {
      if (existing) return;
      let node;
      if (typeof SG_INLINE_CSS === "string") {
        node = document.createElement("style");
        node.textContent = SG_INLINE_CSS;
      } else {
        node = document.createElement("link");
        node.rel = "stylesheet";
        node.href = chrome.runtime.getURL("sigaa.css");
      }
      node.id = CSS_LINK_ID;
      (document.head || document.documentElement).appendChild(node);
    } else if (existing) {
      existing.remove();
    }
  };

  const MONTHS = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

  const formatFileSize = (bytes) => {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  /* ========================================================================
     1. Drag & Drop para input[type="file"]
     ======================================================================== */

  const enhanceFileInputs = () => {
    const inputs = document.querySelectorAll('input[type="file"]:not([data-sg-enhanced])');
    for (const fileInput of inputs) {
      if (!fileInput.parentNode) continue;
      fileInput.dataset.sgEnhanced = "1";

      const zone = document.createElement("div");
      zone.className = "sg-file-drop";
      zone.innerHTML = `
        <div class="sg-file-prompt">Arraste um arquivo aqui ou <span>clique para selecionar</span></div>
        <div class="sg-file-meta">
          <span class="sg-file-name">Nenhum arquivo selecionado</span>
          <button type="button" class="sg-file-clear">Remover</button>
        </div>
      `;

      const nameEl = zone.querySelector(".sg-file-name");
      const clearBtn = zone.querySelector(".sg-file-clear");

      const syncFileState = () => {
        const file = fileInput.files?.[0];
        if (file) {
          nameEl.textContent = `${file.name} (${formatFileSize(file.size)})`;
          zone.classList.add("has-file");
        } else {
          nameEl.textContent = "Nenhum arquivo selecionado";
          zone.classList.remove("has-file");
        }
      };

      clearBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        fileInput.value = "";
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      });

      fileInput.classList.add("sg-file-hidden");
      fileInput.parentNode.insertBefore(zone, fileInput);
      zone.appendChild(fileInput);

      zone.addEventListener("click", (e) => {
        if (e.target !== fileInput && e.target !== clearBtn) {
          fileInput.click();
        }
      });

      fileInput.addEventListener("change", syncFileState);

      for (const ev of ["dragenter", "dragover"]) {
        zone.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          zone.classList.add("is-dragover");
        });
      }

      for (const ev of ["dragleave", "drop"]) {
        zone.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          zone.classList.remove("is-dragover");
        });
      }

      zone.addEventListener("drop", (e) => {
        const files = e.dataTransfer?.files;
        if (!files || !files.length) return;
        const dt = new DataTransfer();
        dt.items.add(files[0]);
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      });

      syncFileState();
    }
  };

  /* ========================================================================
     2. Calendário Popover para jscalendar-DB (DD/MM/YYYY)
     ======================================================================== */

  let popover = null;
  let activeInput = null;
  let activeTrigger = null;
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();

  const pad2 = (n) => String(n).padStart(2, "0");

  const parseBrDate = (str) => {
    const m = /^\s*(\d{2})\/(\d{2})\/(\d{4})\s*$/.exec(str || "");
    if (!m) return null;
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    const year = Number(m[3]);
    const d = new Date(year, month, day);
    if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
      return null;
    }
    return d;
  };

  const formatBrDate = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;

  const setInputDate = (input, value) => {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const closePopover = () => {
    if (!popover) return;
    popover.classList.remove("is-open");
    activeInput = null;
    activeTrigger = null;
  };

  const ensurePopover = () => {
    if (popover) return popover;

    popover = document.createElement("div");
    popover.className = "sg-cal-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "Seletor de data");

    const head = document.createElement("div");
    head.className = "sg-cal-head";

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "sg-cal-nav";
    prevBtn.textContent = "‹";
    prevBtn.title = "Mês anterior";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "sg-cal-nav";
    nextBtn.textContent = "›";
    nextBtn.title = "Próximo mês";

    const selects = document.createElement("div");
    selects.className = "sg-cal-selects";

    const monthSel = document.createElement("select");
    MONTHS.forEach((name, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = name;
      monthSel.appendChild(opt);
    });

    const yearSel = document.createElement("select");
    const maxYear = new Date().getFullYear() + 10;
    for (let y = 1940; y <= maxYear; y++) {
      const opt = document.createElement("option");
      opt.value = String(y);
      opt.textContent = String(y);
      yearSel.appendChild(opt);
    }

    selects.appendChild(monthSel);
    selects.appendChild(yearSel);
    head.appendChild(prevBtn);
    head.appendChild(selects);
    head.appendChild(nextBtn);

    const weekdays = document.createElement("div");
    weekdays.className = "sg-cal-weekdays";
    for (const wd of WEEKDAYS) {
      const s = document.createElement("span");
      s.textContent = wd;
      weekdays.appendChild(s);
    }

    const grid = document.createElement("div");
    grid.className = "sg-cal-grid";

    const foot = document.createElement("div");
    foot.className = "sg-cal-foot";

    const clearAction = document.createElement("button");
    clearAction.type = "button";
    clearAction.className = "sg-cal-action is-muted";
    clearAction.textContent = "Limpar";

    const todayAction = document.createElement("button");
    todayAction.type = "button";
    todayAction.className = "sg-cal-action";
    todayAction.textContent = "Hoje";

    foot.appendChild(clearAction);
    foot.appendChild(todayAction);

    popover.appendChild(head);
    popover.appendChild(weekdays);
    popover.appendChild(grid);
    popover.appendChild(foot);
    document.body.appendChild(popover);

    const renderGrid = () => {
      monthSel.value = String(viewMonth);
      yearSel.value = String(viewYear);
      grid.innerHTML = "";

      const now = new Date();
      const selected = activeInput ? parseBrDate(activeInput.value) : null;
      const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
      const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

      for (let i = 0; i < totalCells; i++) {
        const cellDate = new Date(viewYear, viewMonth, i - firstWeekday + 1);
        const isOutside = i < firstWeekday || i >= firstWeekday + daysInMonth;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sg-cal-day";
        btn.textContent = String(
          i < firstWeekday
            ? prevMonthDays - firstWeekday + i + 1
            : cellDate.getDate(),
        );

        if (isOutside) btn.classList.add("is-outside");

        if (
          cellDate.getFullYear() === now.getFullYear() &&
          cellDate.getMonth() === now.getMonth() &&
          cellDate.getDate() === now.getDate()
        ) {
          btn.classList.add("is-today");
        }

        if (
          selected &&
          cellDate.getFullYear() === selected.getFullYear() &&
          cellDate.getMonth() === selected.getMonth() &&
          cellDate.getDate() === selected.getDate()
        ) {
          btn.classList.add("is-selected");
        }

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!activeInput) return;
          setInputDate(activeInput, formatBrDate(cellDate));
          closePopover();
        });

        grid.appendChild(btn);
      }
    };

    popover._render = renderGrid;

    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      renderGrid();
    });

    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      renderGrid();
    });

    monthSel.addEventListener("change", () => {
      viewMonth = Number(monthSel.value);
      renderGrid();
    });

    yearSel.addEventListener("change", () => {
      viewYear = Number(yearSel.value);
      renderGrid();
    });

    clearAction.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!activeInput) return;
      setInputDate(activeInput, "");
      closePopover();
    });

    todayAction.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!activeInput) return;
      setInputDate(activeInput, formatBrDate(new Date()));
      closePopover();
    });

    document.addEventListener("click", (e) => {
      if (!popover.classList.contains("is-open")) return;
      if (popover.contains(e.target) || activeTrigger?.contains(e.target)) return;
      closePopover();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePopover();
    });

    return popover;
  };

  const openPopoverFor = (input, trigger) => {
    const pop = ensurePopover();
    if (activeInput === input && pop.classList.contains("is-open")) {
      closePopover();
      return;
    }

    activeInput = input;
    activeTrigger = trigger;

    const baseDate = parseBrDate(input.value) || new Date();
    viewYear = baseDate.getFullYear();
    viewMonth = baseDate.getMonth();

    pop._render();
    pop.classList.add("is-open");

    const rect = input.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    let top = rect.bottom + 6;
    let left = rect.left;

    if (top + popRect.height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - popRect.height - 6);
    }
    if (left + popRect.width > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - popRect.width - 8);
    }

    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
  };

  const enhanceCalendars = () => {
    const imgs = document.querySelectorAll('img[src*="calendar.gif"][onclick*="_popUpCalendar"]:not([data-sg-enhanced])');
    for (const img of imgs) {
      const onclickAttr = img.getAttribute("onclick") || "";
      const match = /getElementById\(['"]([^'"]+)['"]\)/.exec(onclickAttr);
      if (!match) continue;

      const targetInput = document.getElementById(match[1]);
      if (!targetInput) continue;

      img.dataset.sgEnhanced = "1";
      img.style.display = "none";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sg-cal-btn";
      btn.title = "Selecionar data";
      btn.setAttribute("aria-label", "Abrir calendário");
      btn.innerHTML = `
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2" y="3" width="12" height="11"></rect>
          <path d="M5 1.75V4M11 1.75V4M2 6.5h12"></path>
        </svg>
      `;

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openPopoverFor(targetInput, btn);
      });

      img.parentNode.insertBefore(btn, img.nextSibling);
    }
  };

  /* ========================================================================
     3. Decodificador discreto de horários SIGAA (ex: 4N1234 -> Qua · Noite (1–4º))
     ======================================================================== */

  const DAY_NAMES = {
    2: "Seg",
    3: "Ter",
    4: "Qua",
    5: "Qui",
    6: "Sex",
    7: "Sáb",
  };
  const SHIFT_NAMES = {
    M: "Manhã",
    T: "Tarde",
    N: "Noite",
  };

  const formatSlotRange = (slots) => {
    const nums = slots.split("").map(Number);
    if (nums.length <= 1) return slots;
    const isContiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
    return isContiguous ? `${nums[0]}–${nums[nums.length - 1]}` : nums.join(",");
  };

  const decodeScheduleCode = (code) => {
    const m = /^([2-7]+)([MTN])([1-6]+)$/.exec(code);
    if (!m) return null;
    const days = [...new Set(m[1].split(""))].map((d) => DAY_NAMES[d]).join(", ");
    const shift = SHIFT_NAMES[m[2]];
    const slots = formatSlotRange(m[3]);
    return `${days} · ${shift} (${slots}º)`;
  };

  const enhanceScheduleCodes = () => {
    const cells = document.querySelectorAll("td.info:not([data-sg-schedule])");
    for (const cell of cells) {
      cell.dataset.sgSchedule = "1";
      const text = cell.textContent || "";
      const matches = text.match(/\b[2-7]+[MTN][1-6]+\b/g);
      if (!matches || !matches.length) continue;

      const decoded = [...new Set(matches)].map(decodeScheduleCode).filter(Boolean);
      if (!decoded.length) continue;

      const hint = document.createElement("div");
      hint.className = "sg-schedule-hint";
      hint.textContent = decoded.join(" | ");
      hint.title = `Horário decodificado (${matches.join(", ")})`;
      cell.appendChild(hint);
    }
  };

  /* ========================================================================
     4. Busca Rápida Global (Disciplinas, Tarefas, Turma Virtual e Menu) via Ctrl+K
     ======================================================================== */

  let cmdBackdrop = null;
  let cmdInitialized = false;
  let openQuickSearchFn = null;

  const triggerThemeOfficeItem = (tr) => {
    if (!tr) return;
    for (const type of ["mousedown", "mouseup", "click"]) {
      tr.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
    }
  };

  const buildThemeOfficeCategoryMap = (menuRoot) => {
    const catMap = new Map();
    if (!menuRoot) return catMap;
    for (const td of menuRoot.querySelectorAll("td.ThemeOfficeMainItem")) {
      const onmouseover = td.getAttribute("onmouseover") || "";
      const m = /'(cmSubMenuID\d+)'/.exec(onmouseover);
      const lbl = (td.textContent || "").replace(/\s+/g, " ").trim();
      if (m && lbl) catMap.set(m[1], lbl);
    }
    // Propaga categoria pai para submenus aninhados (cmSubMenuID2, cmSubMenuID3, etc.)
    let changed = true;
    let guard = 0;
    while (changed && guard < 8) {
      changed = false;
      guard += 1;
      for (const tr of menuRoot.querySelectorAll("tr.ThemeOfficeMenuItem[onmouseover]")) {
        const sub = tr.closest(".ThemeOfficeSubMenu");
        const parentCat = sub && catMap.get(sub.id);
        if (!parentCat) continue;
        const m = /'(cmSubMenuID\d+)'/.exec(tr.getAttribute("onmouseover") || "");
        if (m && !catMap.has(m[1])) {
          catMap.set(m[1], parentCat);
          changed = true;
        }
      }
    }
    return catMap;
  };

  const normalizeText = (str) =>
    (str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  // Prototype.js do SIGAA sobrescreve Array.prototype.reduce no contexto da página
  const sumBy = (arr, fn) => {
    let total = 0;
    for (const item of arr) total += fn(item);
    return total;
  };

  const collectCommandItems = () => {
    const items = [];
    const seen = new Set();
    const pushItem = (label, category, action) => {
      const cleanLabel = (label || "").replace(/\s+/g, " ").trim();
      if (!cleanLabel) return;
      const key = `${category}::${cleanLabel}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ label: cleanLabel, category, action });
    };

    // 1. Disciplinas no Portal do Discente
    for (const a of document.querySelectorAll("#turmas-portal td.descricao a")) {
      pushItem(a.textContent, "Disciplina", () => a.click());
    }

    // 2. Tarefas e Atividades no Portal do Discente
    for (const row of document.querySelectorAll("#avaliacao-portal tbody tr")) {
      const link = row.querySelector("a");
      if (!link) continue;
      const dateText = (row.children[1]?.textContent || "").replace(/\s+/g, " ").trim();
      const cat = dateText ? `Tarefa · ${dateText}` : "Tarefa";
      pushItem(link.textContent, cat, () => link.click());
    }

    // 3. Menu lateral e menu superior (RichFaces) da Turma Virtual
    for (const itemDiv of document.querySelectorAll("#barraEsquerda .itemMenu")) {
      const link = itemDiv.closest("a");
      if (!link) continue;
      const panel = itemDiv.closest(".rich-panelbar-interior")?.previousElementSibling;
      const sec = (panel?.textContent || "").trim();
      pushItem(itemDiv.textContent, sec ? `Turma · ${sec}` : "Turma Virtual", () => link.click());
    }

    for (const rfItem of document.querySelectorAll("#formMenuDrop .rich-menu-item[id]")) {
      const labelEl = rfItem.querySelector(".rich-menu-item-label") || rfItem;
      pushItem(labelEl.textContent, "Turma Virtual", () => rfItem.click());
    }

    for (const btn of document.querySelectorAll("#formAcoesTurma button, #formAcoesTurma a")) {
      const title = btn.getAttribute("title") || btn.textContent;
      if (title) pushItem(title, "Turma Virtual", () => btn.click());
    }

    // 4. Tópicos de aula na Turma Virtual
    for (const titleEl of document.querySelectorAll(".topico-aula .titulo")) {
      pushItem(titleEl.textContent, "Tópico da Aula", () => {
        titleEl.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    // 5. Atalhos do cabeçalho (Módulos, Caixa Postal, Menu Discente, etc.)
    for (const a of document.querySelectorAll("#menu-usuario a, #sair-sistema a")) {
      pushItem(a.textContent, "Atalho", () => a.click());
    }

    // 6. Menu principal (JSCookMenu #menu-dropdown)
    const menuRoot = document.getElementById("menu-dropdown");
    if (menuRoot) {
      const categoryMap = buildThemeOfficeCategoryMap(menuRoot);

      for (const tr of menuRoot.querySelectorAll("tr.ThemeOfficeMenuItem")) {
        const textEl = tr.querySelector(".ThemeOfficeMenuItemText");
        const label = (textEl?.textContent || "").trim();
        if (!label) continue;
        const subMenu = tr.closest(".ThemeOfficeSubMenu");
        const category = (subMenu && categoryMap.get(subMenu.id)) || "Menu";
        pushItem(label, category, () => triggerThemeOfficeItem(tr));
      }
    }

    return items;
  };

  const initQuickSearch = () => {
    if (cmdInitialized) return;
    cmdInitialized = true;

    const isSipac =
      (window.location.pathname || "").toLowerCase().includes("/sipac/") ||
      /^SIPAC\b/.test(document.title || "");
    const placeholder = isSipac
      ? "Buscar no SIPAC (ex: assinar, processos, restaurante)..."
      : "Buscar disciplina, tarefa, turma, menu (ex: notas, cálculo)...";
    cmdBackdrop = document.createElement("div");
    cmdBackdrop.className = "sg-cmd-backdrop";
    cmdBackdrop.innerHTML = `
      <div class="sg-cmd-box" role="dialog" aria-label="Busca rápida">
        <input type="text" class="sg-cmd-input" placeholder="${placeholder}">
        <div class="sg-cmd-list"></div>
      </div>
    `;
    document.body.appendChild(cmdBackdrop);

    const input = cmdBackdrop.querySelector(".sg-cmd-input");
    const list = cmdBackdrop.querySelector(".sg-cmd-list");
    let filtered = [];
    let activeIdx = 0;

    const closeCmd = () => {
      cmdBackdrop.classList.remove("is-open");
    };

    const renderList = () => {
      const q = normalizeText(input.value.trim());
      const all = collectCommandItems();
      filtered = q
        ? all.filter((it) => normalizeText(`${it.label} ${it.category}`).includes(q))
        : all.slice(0, 25);

      activeIdx = 0;
      list.innerHTML = "";

      if (!filtered.length) {
        const empty = document.createElement("div");
        empty.className = "sg-cmd-empty";
        empty.textContent = "Nenhuma opção encontrada nesta página";
        list.appendChild(empty);
        return;
      }

      filtered.slice(0, 30).forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sg-cmd-item" + (idx === 0 ? " is-active" : "");
        btn.innerHTML = `
          <span></span>
          <span class="sg-cmd-cat"></span>
        `;
        btn.children[0].textContent = item.label;
        btn.children[1].textContent = item.category;

        btn.addEventListener("click", () => {
          closeCmd();
          item.action();
        });
        list.appendChild(btn);
      });
    };

    const updateActive = () => {
      const buttons = list.querySelectorAll(".sg-cmd-item");
      buttons.forEach((b, i) => {
        b.classList.toggle("is-active", i === activeIdx);
      });
      buttons[activeIdx]?.scrollIntoView({ block: "nearest" });
    };

    input.addEventListener("input", renderList);

    input.addEventListener("keydown", (e) => {
      const count = Math.min(filtered.length, 30);
      if (e.key === "ArrowDown" && count > 0) {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % count;
        updateActive();
      } else if (e.key === "ArrowUp" && count > 0) {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + count) % count;
        updateActive();
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        const item = filtered[activeIdx];
        closeCmd();
        item.action();
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeCmd();
      }
    });

    cmdBackdrop.addEventListener("click", (e) => {
      if (e.target === cmdBackdrop) closeCmd();
    });

    const openCmd = () => {
      input.value = "";
      renderList();
      cmdBackdrop.classList.add("is-open");
      setTimeout(() => input.focus(), 0);
    };
    openQuickSearchFn = openCmd;

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (!settings.enabled || !settings.enableQuickSearch) return;
        e.preventDefault();
        if (cmdBackdrop.classList.contains("is-open")) {
          closeCmd();
        } else {
          openCmd();
        }
      }
    });
  };

  /* ========================================================================
     5. Frequência Semântica & Painel de Notas/Frequência por Turma
     ======================================================================== */

  const ACAD_CACHE_KEY = "sg_academic_cache";
  const ACAD_IDB_NAME = "sg_clean_store";
  let acadAbort = null;
  let acadBackdrop = null;

  const openAcadIdb = () => new Promise((resolve) => {
    if (typeof indexedDB === "undefined") { resolve(null); return; }
    try {
      const req = indexedDB.open(ACAD_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  const readAcadIdb = async () => {
    const db = await openAcadIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction("kv", "readonly");
        const getReq = tx.objectStore("kv").get(ACAD_CACHE_KEY);
        getReq.onsuccess = () => { db.close(); resolve(getReq.result || null); };
        getReq.onerror = () => { db.close(); resolve(null); };
      } catch {
        db.close();
        resolve(null);
      }
    });
  };

  const writeAcadIdb = async (cache) => {
    const db = await openAcadIdb();
    if (!db) return;
    try {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(cache, ACAD_CACHE_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
    }
  };

  const loadAcadCache = (cb) => {
    const readLocal = () => {
      try {
        const raw = localStorage.getItem(ACAD_CACHE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    };
    const fallbackRead = () => {
      const local = readLocal();
      if (local?.courses?.length) {
        cb(local);
        return;
      }
      readAcadIdb().then((idbVal) => {
        if (idbVal?.courses?.length) {
          try { localStorage.setItem(ACAD_CACHE_KEY, JSON.stringify(idbVal)); } catch {}
        }
        cb(idbVal || local);
      });
    };
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      try {
        chrome.storage.local.get([ACAD_CACHE_KEY], (res) => {
          const val = res?.[ACAD_CACHE_KEY];
          if (val?.courses?.length) cb(val);
          else fallbackRead();
        });
        return;
      } catch {
        // fallback para localStorage / IndexedDB
      }
    }
    if (typeof GM !== "undefined" && typeof GM.getValue === "function") {
      try {
        GM.getValue(ACAD_CACHE_KEY, null)
          .then((raw) => {
            const val = typeof raw === "string" ? JSON.parse(raw) : raw;
            if (val?.courses?.length) cb(val);
            else fallbackRead();
          })
          .catch(fallbackRead);
        return;
      } catch {
        // fallback para localStorage / IndexedDB
      }
    }
    fallbackRead();
  };

  const saveAcadCache = (cache) => {
    const serialized = JSON.stringify(cache);
    try {
      localStorage.setItem(ACAD_CACHE_KEY, serialized);
    } catch {
      // ignore quota errors
    }
    writeAcadIdb(cache);
    if (typeof GM !== "undefined" && typeof GM.setValue === "function") {
      try {
        Promise.resolve(GM.setValue(ACAD_CACHE_KEY, serialized)).catch(() => {});
      } catch {
        // ignore GM storage errors
      }
    }
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      try {
        chrome.storage.local.set({ [ACAD_CACHE_KEY]: cache });
      } catch {
        // ignore storage errors
      }
    }
  };

  const enhanceAttendanceTable = () => {
    const center = document.querySelector(".ui-layout-center");
    if (!center) return;
    const text = normalizeText(center.textContent || "");
    if (!text.includes("mapa de frequencias") && !text.includes("presencas registradas")) return;

    for (const td of center.querySelectorAll("table.listagem td:not([data-sg-att]), table.listing td:not([data-sg-att])")) {
      td.dataset.sgAtt = "1";
      const val = normalizeText(td.textContent || "");
      if (val === "presente") {
        td.classList.add("sg-att-present");
      } else if (val.includes("falta")) {
        td.classList.add("sg-att-absent");
      }
    }
  };

  const fetchDecoded = async (url, options = {}) => {
    // Timeout prevents a hung POST from leaving acadAbort pending forever.
    const timeoutSignal = AbortSignal.timeout(20000);
    const fetchSignal =
      options.signal && AbortSignal.any ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
    const res = await fetch(url, {
      credentials: "include",
      cache: "no-store",
      redirect: "follow",
      ...options,
      signal: fetchSignal,
    });
    const buf = await res.arrayBuffer();
    const ct = res.headers.get("content-type") || "";
    const charsetMatch = /charset=([^;\s]+)/i.exec(ct);
    const charset = charsetMatch ? charsetMatch[1].toLowerCase() : "utf-8";
    let html = "";
    try {
      html = new TextDecoder(charset).decode(buf);
    } catch {
      html = new TextDecoder("utf-8").decode(buf);
    }
    if (/verTelaLogin\.do|name=["']loginForm["']/i.test(html)) {
      throw new Error("Sessão do SIGAA expirou. Faça login novamente.");
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return { html, url: res.url };
  };

  const parseJsfCljsParams = (onclick) => {
    const params = {};
    const m = /jsfcljs\s*\([^,]+,\s*\{([\s\S]*?)\}\s*,/i.exec(onclick || "");
    if (!m) return params;
    for (const pair of m[1].matchAll(/'([^']+)'\s*:\s*'([^']*)'/g)) {
      params[pair[1]] = pair[2];
    }
    return params;
  };

  const postJsfForm = async (doc, formEl, extraParams, signal) => {
    const actionAttr = formEl.getAttribute("action") || window.location.pathname;
    const actionUrl = new URL(actionAttr, window.location.origin).toString();
    const body = new URLSearchParams();

    for (const input of formEl.querySelectorAll('input[type="hidden"]')) {
      const name = input.getAttribute("name");
      if (name) body.set(name, input.getAttribute("value") || "");
    }
    for (const [k, v] of Object.entries(extraParams || {})) {
      body.set(k, v == null ? "" : String(v));
    }

    return fetchDecoded(actionUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body,
      signal,
    });
  };

  const findTurmaMenuAction = (doc, keyword) => {
    const candidates = doc.querySelectorAll('#barraEsquerda a[onclick*="jsfcljs"], #formMenu a[onclick*="jsfcljs"]');
    for (const a of candidates) {
      if (normalizeText(a.textContent).includes(keyword)) {
        const form = a.closest("form");
        const params = parseJsfCljsParams(a.getAttribute("onclick"));
        if (form && Object.keys(params).length) return { form, params };
      }
    }
    const rfCandidates = doc.querySelectorAll("#formMenuDrop .rich-menu-item[id]");
    for (const item of rfCandidates) {
      if (normalizeText(item.textContent).includes(keyword)) {
        const form = item.closest("form");
        const id = item.getAttribute("id");
        if (form && id) return { form, params: { [id]: id } };
      }
    }
    return null;
  };

  const buildTrAvalTooltips = (doc) => {
    const map = new Map();
    const trAval = doc.getElementById("trAval");
    if (!trAval) return map;

    let unid = 1;
    let evals = [];

    for (const th of Array.from(trAval.children).filter((el) => el.tagName === "TH" || el.tagName === "TD")) {
      const id = th.getAttribute("id") || "";
      if (id.startsWith("aval_")) {
        const suffix = id.slice(5);
        const abrev = (doc.getElementById(`abrevAval_${suffix}`)?.getAttribute("value") || th.textContent || "").trim();
        const den = (doc.getElementById(`denAval_${suffix}`)?.getAttribute("value") || "").trim();
        const notaMax = (doc.getElementById(`notaAval_${suffix}`)?.getAttribute("value") || "").trim();
        const pesoRaw = (doc.getElementById(`pesoAval_${suffix}`)?.getAttribute("value") || "").trim();
        const tipo = (doc.getElementById(`tipoUnid${unid}`)?.getAttribute("value") || "").trim().toUpperCase();

        const parts = [];
        if (den) parts.push(den);
        else if (abrev) parts.push(abrev);
        if (notaMax) parts.push(`Máx: ${notaMax}`);
        if (tipo === "P" && pesoRaw) parts.push(`Peso: ${pesoRaw}`);
        if (parts.length) map.set(th, parts.join(" · "));

        evals.push({
          abrev: abrev || th.textContent.trim(),
          peso: Number(pesoRaw.replace(",", ".")) || 1,
        });
      } else if (id === "unid" || /^(nota)$/i.test((th.textContent || "").trim())) {
        const tipo = (doc.getElementById(`tipoUnid${unid}`)?.getAttribute("value") || "").trim().toUpperCase();
        if (evals.length) {
          let methodLabel = "";
          let formula = "";
          if (tipo === "P") {
            const somaPesos = sumBy(evals, (e) => e.peso);
            methodLabel = "Média Ponderada";
            formula = `(${evals.map((e) => `(${e.abrev} * ${e.peso})`).join(" + ")})/${somaPesos}`;
          } else if (tipo === "A") {
            methodLabel = "Média Aritmética";
            formula = `(${evals.map((e) => e.abrev).join(" + ")})/${evals.length}`;
          } else if (tipo === "S") {
            methodLabel = "Soma das Notas";
            formula = evals.map((e) => e.abrev).join(" + ");
          }
          if (methodLabel && formula) {
            map.set(th, `Método de Avaliação: ${methodLabel}\nCálculo: ${formula}`);
          }
        }
        unid += 1;
        evals = [];
      }
    }

    return map;
  };

  const extractThTooltip = (doc, th, trAvalMap) => {
    if (trAvalMap?.has(th)) return trAvalMap.get(th);
    const direct = (th.getAttribute("title") || th.querySelector("[title]")?.getAttribute("title") || "").trim();
    if (direct) return direct;
    return "";
  };

  const parseGradesReport = (html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const table = doc.querySelector("table.tabelaRelatorio");
    if (!table) return { pairs: [], summaryText: "Nenhuma nota lançada." };

    const trAvalMap = buildTrAvalTooltips(doc);
    const isCell = (el) => el.tagName === "TH" || el.tagName === "TD";
    const headRows = Array.from(table.querySelectorAll("thead tr"));
    let headers = [];
    let tooltips = [];

    if (headRows.length === 1) {
      const cells = Array.from(headRows[0].children).filter(isCell);
      headers = cells.map((th) => (th.textContent || "").replace(/\s+/g, " ").trim());
      tooltips = cells.map((th) => extractThTooltip(doc, th, trAvalMap));
    } else if (headRows.length >= 2) {
      const grid = [];
      const tipGrid = [];
      headRows.forEach((tr, r) => {
        grid[r] = grid[r] || [];
        tipGrid[r] = tipGrid[r] || [];
        let col = 0;
        for (const th of Array.from(tr.children).filter(isCell)) {
          while (grid[r][col] !== undefined) col++;
          const txt = (th.textContent || "").replace(/\s+/g, " ").trim();
          const tip = extractThTooltip(doc, th, trAvalMap);
          const rs = Number(th.getAttribute("rowspan") || 1);
          const cs = Number(th.getAttribute("colspan") || 1);
          for (let dr = 0; dr < rs; dr++) {
            grid[r + dr] = grid[r + dr] || [];
            tipGrid[r + dr] = tipGrid[r + dr] || [];
            for (let dc = 0; dc < cs; dc++) {
              grid[r + dr][col + dc] = txt;
              if (tip) tipGrid[r + dr][col + dc] = tip;
            }
          }
          col += cs;
        }
      });
      const totalCols = Math.max(...grid.map((row) => row.length));
      const lastIdx = grid.length - 1;
      for (let c = 0; c < totalCols; c++) {
        const top = grid[0]?.[c] || "";
        const bot = grid[lastIdx]?.[c] || "";
        headers.push(top && bot && bot !== top ? `${top} · ${bot}` : (bot || top));
        tooltips.push(tipGrid[lastIdx]?.[c] || tipGrid[0]?.[c] || "");
      }
    }

    const extractCellTooltip = (td) => {
      if (!td) return "";
      const direct = (td.getAttribute("title") || td.querySelector("[title]")?.getAttribute("title") || "").trim();
      if (direct) return direct;
      const tipEl = td.querySelector(".tooltip, [class*='tooltip'], [id*='tooltip']");
      if (tipEl?.textContent?.trim()) return tipEl.textContent.replace(/\s+/g, " ").trim();
      const onm = td.getAttribute("onmouseover") || td.querySelector("[onmouseover]")?.getAttribute("onmouseover") || "";
      const m = /['"]([^'"]*(?:M[ée]todo|C[áa]lculo)[^'"]*)['"]/i.exec(onm);
      if (m) return m[1].trim();
      const sib = td.nextElementSibling;
      if (sib && sib.tagName === "INPUT" && sib.type === "hidden" && /(?:M[ée]todo|C[áa]lculo)/i.test(sib.value || "")) {
        return sib.value.trim();
      }
      return "";
    };

    const bodyRow = table.querySelector("tbody tr");
    const bodyCells = bodyRow ? Array.from(bodyRow.children).filter(isCell) : [];
    const values = bodyCells.map((td) => {
      const clone = td.cloneNode(true);
      clone.querySelectorAll(".tooltip, [class*='tooltip'], [id*='tooltip']").forEach((el) => el.remove());
      return (clone.textContent || "").replace(/\s+/g, " ").trim();
    });
    const cellTooltips = bodyCells.map(extractCellTooltip);

    const dedupeVal = (raw) => {
      const parts = raw.split(/\s+/).filter(Boolean);
      if (parts.length === 2 && parts[0] === parts[1]) return parts[0];
      return raw;
    };

    const pairs = headers
      .map((h, i) => ({
        label: h,
        value: dedupeVal(values[i] ?? "-"),
        tooltip: tooltips[i] || cellTooltips[i] || "",
      }))
      .filter((p) => p.label && !/^(matr[ií]cula|nome)$/i.test(p.label));

    const hasSemesters = pairs.some((p) => /^\d+[º°]?\s*Semestre/i.test(p.label));
    const hasMultipleUnits = hasSemesters || new Set(
      pairs.map((p) => (/^Unid\.\s*(\d+)/i.exec(p.label) || [])[1]).filter(Boolean),
    ).size > 1;

    const shortLabel = (label) => {
      if (/^Exame\s*·\s*Nota$/i.test(label)) return "Exame";
      if (/^M[ée]dia\s+Anual$/i.test(label)) return "Média";
      if (/^\d+[º°]?\s*Semestre\s*·\s*/i.test(label)) {
        return label.replace(/^(\d+)[º°]?\s*Semestre\s*·\s*/i, "S$1 ").trim();
      }
      if (!hasMultipleUnits) {
        return label.replace(/^Unid\.\s*\d+\s*·\s*/i, "").trim();
      }
      return label.replace(/^Unid\.\s*(\d+)\s*·\s*/i, "U$1 ").trim();
    };

    const isFilled = (val) => val && val !== "-" && val !== "--" && /\d/.test(val);
    const isMetaCol = (label) => /^(falta|sit\.?|situa)/i.test(label);
    const isSummaryCol = (label) => /^(?:(?:unid\.\s*\d+|\d+[º°]?\s*semestre|exame)\s*·\s*)?(nota|resultado|m[ée]dia\s+anual|reposi[cç][aã]o|recupera[cç][aã]o)$/i.test(label);

    const evalPairs = pairs.filter(
      (p) => !isMetaCol(p.label) && !isSummaryCol(p.label) && !/^(?:unid\.\s*\d+|\d+[º°]?\s*semestre)$/i.test(p.label),
    );
    const filledEvals = evalPairs.filter((p) => isFilled(p.value));
    const resultPair = pairs.find((p) => /^resultado$/i.test(p.label) && isFilled(p.value))
      || pairs.find((p) => /^m[ée]dia\s+anual$/i.test(p.label) && isFilled(p.value))
      || pairs.find((p) => /(?:^|\s·\s*)nota$/i.test(p.label) && isFilled(p.value));

    let summaryText = "Notas: --";
    if (hasSemesters) {
      const semSummaries = pairs.filter((p) => /^\d+[º°]?\s*Semestre\s*·\s*Nota$/i.test(p.label));
      const parts = semSummaries.map((p) => {
        const sNum = (/^(\d+)/.exec(p.label) || [])[1];
        return `S${sNum}: ${isFilled(p.value) ? p.value : "-"}`;
      });
      if (resultPair) parts.push(`Res: ${resultPair.value}`);
      if (parts.length) summaryText = parts.join(" · ");
    } else if (evalPairs.length) {
      const shown = evalPairs
        .slice(0, 5)
        .map((p) => `${shortLabel(p.label)}: ${isFilled(p.value) ? p.value : "-"}`);
      if (resultPair && (filledEvals.length > 1 || resultPair.value !== filledEvals[0]?.value)) {
        shown.push(`Res: ${resultPair.value}`);
      }
      summaryText = shown.join(" · ");
    } else if (resultPair) {
      summaryText = `${shortLabel(resultPair.label)}: ${resultPair.value}`;
    }

    const chMatch = /\((\d+)\s*h\)/i.exec(doc.body?.textContent || "");
    const courseHours = chMatch ? Number(chMatch[1]) : null;

    return { pairs, summaryText, courseHours };
  };

  const parseAvaProgress = (doc) => {
    const text = (doc.body?.textContent || "").replace(/\s+/g, " ");
    const m = /Aulas\s*\(Ministradas\/Total\)\s*:\s*(\d+)\s*\/\s*(\d+)/i.exec(text);
    if (!m) return { taughtClasses: null, totalClasses: null };
    return { taughtClasses: Number(m[1]), totalClasses: Number(m[2]) };
  };

  const parseAttendanceReport = (html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const table = doc.querySelector(".ui-layout-center table.listagem, .ui-layout-center table.listing, table.listagem, table.listing");
    const entries = [];
    let absences = 0;

    if (table) {
      for (const tr of table.querySelectorAll("tbody tr")) {
        const tds = tr.querySelectorAll("td");
        if (tds.length < 2) continue;
        const date = (tds[0].textContent || "").replace(/\s+/g, " ").trim();
        const status = (tds[1].textContent || "").replace(/\s+/g, " ").trim();
        if (!date && !status) continue;
        entries.push({ date, status });
        const fm = /(\d+)\s*falta/i.exec(status);
        if (fm) absences += Number(fm[1]);
      }
    }

    const bodyText = (doc.body?.textContent || "").replace(/\s+/g, " ");
    const pctMatch = /Porcentagem de Frequ[eê]ncia[^:]*:\s*(\d+(?:[.,]\d+)?)\s*%/i.exec(bodyText);
    const presMatch = /Presen[cç]as Registradas\s*:\s*(\d+)/i.exec(bodyText);
    const totalMatch = /(?:Carga Hor[aá]ria|Total de Aulas|Aulas Ministradas)[^:]*:\s*(\d+)/i.exec(bodyText);

    const percent = pctMatch ? Number(pctMatch[1].replace(",", ".")) : null;
    const presences = presMatch ? Number(presMatch[1]) : null;
    const total = totalMatch ? Number(totalMatch[1]) : null;

    return { entries, absences, percent, presences, total };
  };

  const ensureAcadModal = () => {
    if (acadBackdrop && acadBackdrop.isConnected) return acadBackdrop;

    acadBackdrop = document.createElement("div");
    acadBackdrop.className = "sg-acad-backdrop";
    acadBackdrop.innerHTML = `
      <div class="sg-acad-modal" role="dialog" aria-label="Notas e Frequência">
        <div class="sg-acad-modal-head">
          <span class="sg-acad-modal-title"></span>
          <div class="sg-acad-modal-actions">
            <button type="button" class="sg-acad-btn sg-acad-modal-refresh">Atualizar</button>
            <button type="button" class="sg-acad-modal-close" aria-label="Fechar">×</button>
          </div>
        </div>
        <div class="sg-acad-modal-body"></div>
      </div>
    `;
    document.body.appendChild(acadBackdrop);

    const closeModal = (e) => {
      if (e) e.stopPropagation();
      acadBackdrop._refreshAbort?.abort();
      acadBackdrop._refreshAbort = null;
      acadBackdrop.classList.remove("is-open");
    };
    acadBackdrop.querySelector(".sg-acad-modal-close").addEventListener("click", closeModal);
    acadBackdrop.addEventListener("click", (e) => {
      if (e.target === acadBackdrop) closeModal(e);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && acadBackdrop?.classList.contains("is-open")) closeModal();
    });

    return acadBackdrop;
  };

  const openAcadModal = (course) => {
    closeMobileDrawers();
    const backdrop = ensureAcadModal();
    backdrop.querySelector(".sg-acad-modal-title").textContent = course.name;
    const refreshBtn = backdrop.querySelector(".sg-acad-modal-refresh");
    const courseLink = Array.from(
      document.querySelectorAll('#turmas-portal td.descricao a[onclick*="jsfcljs"]'),
    ).find((a) => normalizeText(a.textContent) === normalizeText(course.name));
    refreshBtn.style.display = courseLink ? "inline-block" : "none";
    refreshBtn.disabled = Boolean(acadAbort);
    refreshBtn.textContent = "Atualizar";
    refreshBtn.onclick = async () => {
      if (!courseLink || acadAbort) return;
      backdrop._refreshAbort?.abort();
      const ctrl = new AbortController();
      backdrop._refreshAbort = ctrl;
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Atualizando...";
      try {
        const updated = await collectCourse(courseLink, ctrl.signal);
        if (!updated || ctrl.signal.aborted) return;
        loadAcadCache((prev) => {
          const list = Array.isArray(prev?.courses) ? [...prev.courses] : [];
          const idx = list.findIndex((c) => normalizeText(c.name) === normalizeText(updated.name));
          if (idx >= 0) list[idx] = updated;
          else list.push(updated);
          const nextCache = { updatedAt: new Date().toISOString(), courses: list };
          saveAcadCache(nextCache);
          renderAcadBadges(nextCache);
        });
        if (backdrop.classList.contains("is-open")) {
          openAcadModal(updated);
        }
      } catch (err) {
        if (err?.name !== "AbortError") {
          refreshBtn.textContent = "Erro ao atualizar";
          setTimeout(() => {
            if (refreshBtn.textContent === "Erro ao atualizar") refreshBtn.textContent = "Atualizar";
          }, 2000);
        }
      } finally {
        if (backdrop._refreshAbort === ctrl) backdrop._refreshAbort = null;
        refreshBtn.disabled = Boolean(acadAbort);
        if (refreshBtn.textContent === "Atualizando...") refreshBtn.textContent = "Atualizar";
      }
    };
    const body = backdrop.querySelector(".sg-acad-modal-body");
    body.innerHTML = "";
    body.scrollTop = 0;

    // Seção 1: Notas
    const secGrades = document.createElement("div");
    secGrades.className = "sg-acad-section";
    secGrades.innerHTML = "<h5>Notas (Turma Virtual)</h5>";

    if (course.grades?.pairs?.length) {
      const tbl = document.createElement("table");
      tbl.className = "sg-acad-table sg-acad-grades-table";
      const thead = document.createElement("thead");
      const trH = document.createElement("tr");
      const tbody = document.createElement("tbody");
      const trB = document.createElement("tr");

      const mobList = document.createElement("div");
      mobList.className = "sg-acad-grades-mobile";

      for (const pair of course.grades.pairs) {
        const th = document.createElement("th");
        th.textContent = pair.label;
        if (pair.tooltip) {
          th.title = pair.tooltip;
          th.classList.add("sg-acad-has-tip");
        }
        const td = document.createElement("td");
        td.textContent = pair.value;
        trH.appendChild(th);
        trB.appendChild(td);

        const row = document.createElement("div");
        row.className = "sg-acad-grade-row";
        const left = document.createElement("div");
        left.className = "sg-acad-grade-meta";
        const lbl = document.createElement("div");
        lbl.className = "sg-acad-grade-label";
        lbl.textContent = pair.label;
        left.appendChild(lbl);
        if (pair.tooltip) {
          const sub = document.createElement("div");
          sub.className = "sg-acad-grade-sub";
          sub.textContent = pair.tooltip.replace(/\s*\n\s*/g, " · ");
          left.appendChild(sub);
        }
        const val = document.createElement("div");
        val.className = "sg-acad-grade-val";
        val.textContent = pair.value && pair.value.trim() ? pair.value.trim() : "—";
        row.appendChild(left);
        row.appendChild(val);
        mobList.appendChild(row);
      }
      thead.appendChild(trH);
      tbody.appendChild(trB);
      tbl.appendChild(thead);
      tbl.appendChild(tbody);
      secGrades.appendChild(tbl);
      secGrades.appendChild(mobList);

      // Cálculo oficial (NFSA >= 7,0 e exame NFPE = NFSA*0,6 + NE*0,4 >= 5,0)
      const parseBrNum = (v) => {
        if (!v || v === "-" || v === "--") return null;
        const n = Number(String(v).replace(",", ".").trim());
        return Number.isFinite(n) ? n : null;
      };
      const fmtBr = (n) => n.toFixed(1).replace(".", ",");
      const nfsaPair = course.grades.pairs.find((p) => /^resultado$/i.test(p.label) && parseBrNum(p.value) !== null)
        || course.grades.pairs.find((p) => /^m[ée]dia\s+anual$/i.test(p.label) && parseBrNum(p.value) !== null)
        || (course.grades.pairs.filter((p) => /(?:^|\s·\s*)nota$/i.test(p.label)).length === 1
          ? course.grades.pairs.find((p) => /(?:^|\s·\s*)nota$/i.test(p.label) && parseBrNum(p.value) !== null)
          : null);

      const renderCalcResult = (box, nfsa) => {
        if (nfsa === null || nfsa < 0 || nfsa > 10) {
          box.className = "sg-acad-calc";
          box.textContent = "Informe uma NFSA entre 0 e 10 para simular.";
          return;
        }
        if (nfsa >= 7) {
          box.className = "sg-acad-calc is-good";
          box.textContent = `NFSA ${fmtBr(nfsa)} (≥ 7,0) — aprovado direto, sem exame.`;
          return;
        }
        const falta7 = Math.max(0, 7 - nfsa);
        const ne = (5 - nfsa * 0.6) / 0.4;
        if (ne > 10) {
          box.className = "sg-acad-calc is-bad";
          box.textContent = `NFSA ${fmtBr(nfsa)} · Faltam ${fmtBr(falta7)} para 7,0 · Com essa NFSA, nem 10,0 no exame atinge NFPE 5,0.`;
        } else {
          box.className = "sg-acad-calc is-warn";
          box.textContent = `NFSA ${fmtBr(nfsa)} · Faltam ${fmtBr(falta7)} para 7,0 · No exame precisa de ${fmtBr(Math.max(0, ne))} (NFPE ≥ 5,0).`;
        }
      };

      const evalSafeArithmetic = (expr) => {
        if (!/^[0-9.+\-*/()\s]+$/.test(expr)) return null;
        let pos = 0;
        const skipWs = () => { while (pos < expr.length && expr[pos] === " ") pos++; };
        const parseExpr = () => {
          let val = parseTerm();
          while (val !== null) {
            skipWs();
            const op = expr[pos];
            if (op !== "+" && op !== "-") break;
            pos++;
            const rhs = parseTerm();
            if (rhs === null) return null;
            val = op === "+" ? val + rhs : val - rhs;
          }
          return val;
        };
        const parseTerm = () => {
          let val = parseFactor();
          while (val !== null) {
            skipWs();
            const op = expr[pos];
            if (op !== "*" && op !== "/") break;
            pos++;
            const rhs = parseFactor();
            if (rhs === null || (op === "/" && rhs === 0)) return null;
            val = op === "*" ? val * rhs : val / rhs;
          }
          return val;
        };
        const parseFactor = () => {
          skipWs();
          if (expr[pos] === "(") {
            pos++;
            const val = parseExpr();
            skipWs();
            if (expr[pos] !== ")") return null;
            pos++;
            return val;
          }
          const m = /^[0-9]+(?:\.[0-9]+)?/.exec(expr.slice(pos));
          if (!m) return null;
          pos += m[0].length;
          return Number(m[0]);
        };
        const res = parseExpr();
        skipWs();
        return pos === expr.length && Number.isFinite(res) ? res : null;
      };

      const computeFromFormula = (pairs) => {
        const semNotas = pairs.filter((p) => /^\d+[º°]?\s*Semestre\s*·\s*Nota$/i.test(p.label));
        if (semNotas.length >= 2) {
          const semGrades = semNotas.map((sn) => {
            const official = parseBrNum(sn.value);
            if (official !== null) return official;
            const prefix = (/^(\d+[º°]?\s*Semestre)/i.exec(sn.label) || [])[1];
            const semEvals = pairs.filter(
              (p) => p.label.startsWith(`${prefix} · `) && !/·\s*Nota$/i.test(p.label),
            );
            if (!semEvals.length) return 0;
            const sum = sumBy(semEvals, (p) => parseBrNum(p.value) ?? 0);
            const maxVals = semEvals
              .map((p) => {
                const mm = /M[áa]x:\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(p.tooltip || "");
                return mm ? parseBrNum(mm[1]) : null;
              })
              .filter((n) => n !== null);
            const isSemSum = maxVals.length > 0 && maxVals.some((m) => m < 10) && sum <= 10;
            return isSemSum ? sum : sum / semEvals.length;
          });
          const annual = semGrades[0] * 0.4 + semGrades[1] * 0.6;
          return {
            value: annual,
            formula: "(S1 * 0,4) + (S2 * 0,6)",
            isSum: false,
            sumMax: null,
            s1Closed: parseBrNum(semNotas[0]?.value),
            s2Closed: parseBrNum(semNotas[1]?.value),
          };
        }

        const notaCol = pairs.find((p) => /(?:^|\s·\s*)nota$/i.test(p.label));
        const tip = notaCol?.tooltip || "";
        const m = /C[áa]lculo:\s*([^\n]+)/i.exec(tip);

        const evalCols = pairs.filter(
          (p) => !/^(falta|sit\.?|situa)/i.test(p.label)
            && !/^(?:unid\.\s*\d+\s*·\s*)?(nota|resultado|reposi[cç][aã]o|recupera[cç][aã]o)$/i.test(p.label)
            && !/^unid\.\s*\d+$/i.test(p.label),
        );
        const filled = evalCols.filter((p) => parseBrNum(p.value) !== null);
        const shortName = (label) => label.replace(/^Unid\.\s*\d+\s*·\s*/i, "").trim();
        const missingCol = evalCols.length - filled.length === 1
          ? evalCols.find((p) => parseBrNum(p.value) === null)
          : null;
        const buildMissingOne = (value, slope, isSum) => {
          if (!missingCol || !(slope > 0)) return null;
          const short = shortName(missingCol.label);
          const sameShort = evalCols.filter((p) => shortName(p.label).toLowerCase() === short.toLowerCase()).length;
          const label = sameShort === 1 && short ? short : missingCol.label;
          const mm = /M[áa]x:\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(missingCol.tooltip || "");
          const parsedMax = mm ? parseBrNum(mm[1]) : null;
          const maxGrade = parsedMax !== null ? parsedMax : (isSum ? null : 10);
          return { label, need: (7 - value) / slope, maxGrade, isSum };
        };

        if (m) {
          const varMap = new Map();
          for (const p of pairs) {
            const short = shortName(p.label).toLowerCase();
            if (!short) continue;
            const num = parseBrNum(p.value);
            varMap.set(short, num !== null ? num : 0);
          }

          const replaceVars = (rawExpr, map) => {
            let expr = rawExpr.replace(/,/g, ".").replace(/\s+/g, " ").trim();
            const keys = Array.from(map.keys()).sort((a, b) => b.length - a.length);
            for (const key of keys) {
              const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              expr = expr.replace(
                new RegExp(`(^|[^\\w.])${esc}(?=[^\\w.]|$)`, "gi"),
                (_, pre) => `${pre}${map.get(key)}`,
              );
            }
            return expr;
          };

          const val = evalSafeArithmetic(replaceVars(m[1], varMap));
          if (val !== null) {
            const isSum = /Soma/i.test(tip);
            let sumMax = null;
            if (isSum) {
              const maxVals = evalCols
                .map((p) => {
                  const mm = /M[áa]x:\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(p.tooltip || "");
                  return mm ? parseBrNum(mm[1]) : null;
                })
                .filter((n) => n !== null);
              if (maxVals.length === evalCols.length && maxVals.length > 0) {
                sumMax = sumBy(maxVals, (n) => n);
              }
            }
            let missingOne = null;
            if (missingCol) {
              const missingKey = shortName(missingCol.label).toLowerCase();
              if (varMap.has(missingKey)) {
                const varMap1 = new Map(varMap);
                varMap1.set(missingKey, 1);
                const val1 = evalSafeArithmetic(replaceVars(m[1], varMap1));
                if (val1 !== null) missingOne = buildMissingOne(val, val1 - val, isSum);
              }
            }
            return { value: val, formula: m[1].trim(), isSum, sumMax, missingOne };
          }
        }

        if (!filled.length) return null;
        const sum = sumBy(filled, (p) => parseBrNum(p.value));
        if (/M[ée]dia\s+Aritm[ée]tica/i.test(tip)) {
          const value = sum / evalCols.length;
          return { value, formula: "Média Aritmética", missingOne: buildMissingOne(value, 1 / evalCols.length, false) };
        }
        if (/Soma/i.test(tip)) {
          return { value: sum, formula: "Soma das notas", missingOne: buildMissingOne(sum, 1, true) };
        }
        const isAvg = sum > 10
          || (evalCols.length > 1 && filled.some((p) => /M[áa]x:\s*10(?:[.,]0+)?\b/i.test(p.tooltip || "")));
        const value = isAvg ? sum / evalCols.length : sum;
        return {
          value,
          formula: isAvg ? "Média" : "Soma",
          missingOne: buildMissingOne(value, isAvg ? 1 / evalCols.length : 1, !isAvg),
        };
      };

      const officialNfsa = nfsaPair ? parseBrNum(nfsaPair.value) : null;
      let formulaResult = null;
      if (officialNfsa === null) {
        try {
          formulaResult = computeFromFormula(course.grades.pairs);
        } catch {
          formulaResult = null;
        }
      }

      if (officialNfsa !== null) {
        const calc = document.createElement("div");
        renderCalcResult(calc, officialNfsa);
        secGrades.appendChild(calc);
      } else if (formulaResult && formulaResult.value !== null) {
        const calc = document.createElement("div");
        const v = formulaResult.value;
        const falta7 = Math.max(0, 7 - v);
        const ne = (5 - v * 0.6) / 0.4;
        if (v >= 7) {
          calc.className = "sg-acad-calc is-good";
          calc.textContent = `NFSA atual (com 0 no resto): ${fmtBr(v)} (≥ 7,0) — já aprovado direto.`;
        } else {
          let missingNote = "";
          const mo = formulaResult.missingOne;
          if (mo && (!mo.isSum || mo.maxGrade !== null)) {
            if (mo.maxGrade !== null && mo.need > mo.maxGrade) {
              missingNote = ` · Em ${mo.label} precisaria de ${fmtBr(mo.need)} (máx ${fmtBr(mo.maxGrade)})`;
            } else if (mo.maxGrade !== null) {
              missingNote = ` · Em ${mo.label} precisa de ${fmtBr(Math.max(0, mo.need))} (de ${fmtBr(mo.maxGrade)})`;
            } else {
              missingNote = ` · Em ${mo.label} precisa de ${fmtBr(Math.max(0, mo.need))}`;
            }
          }
          if (ne > 10) {
            calc.className = "sg-acad-calc is-bad";
            calc.textContent = `NFSA atual (com 0 no resto): ${fmtBr(v)} · Faltam ${fmtBr(falta7)} para 7,0${missingNote} · Com essa NFSA, nem 10,0 no exame atinge NFPE 5,0.`;
          } else {
            calc.className = "sg-acad-calc is-warn";
            calc.textContent = `NFSA atual (com 0 no resto): ${fmtBr(v)} · Faltam ${fmtBr(falta7)} para 7,0${missingNote} · No exame precisa de ${fmtBr(Math.max(0, ne))} (NFPE ≥ 5,0).`;
          }
        }
        if (formulaResult.isSum && formulaResult.sumMax !== null && formulaResult.sumMax < 9.99) {
          const rest10 = Math.max(0, 10 - formulaResult.sumMax);
          calc.textContent += ` · Cadastrado: ${fmtBr(formulaResult.sumMax)}/10,0 (faltam ${fmtBr(rest10)} pts a distribuir).`;
        }
        if (formulaResult.s1Closed !== null && formulaResult.s2Closed === null) {
          const needS2 = Math.max(0, (7 - formulaResult.s1Closed * 0.4) / 0.6);
          calc.textContent += needS2 <= 10
            ? ` · Precisa de ${fmtBr(needS2)} no 2º Semestre para passar direto.`
            : ` · Com S1 ${fmtBr(formulaResult.s1Closed)}, nem 10,0 no 2º Semestre atinge média 7,0.`;
        }
        secGrades.appendChild(calc);
      }

      if (officialNfsa === null) {
        const simBox = document.createElement("div");
        simBox.className = "sg-acad-calc sg-acad-sim";
        simBox.innerHTML = `
          <span>Simular NFSA:</span>
          <input type="text" inputmode="decimal" placeholder="Ex: 5,5">
          <span class="sg-acad-sim-out">Digite uma NFSA para simular exame.</span>
        `;
        const simInput = simBox.querySelector("input");
        const simOut = simBox.querySelector(".sg-acad-sim-out");
        simInput.addEventListener("input", () => {
          const val = parseBrNum(simInput.value);
          if (val === null) {
            simBox.className = "sg-acad-calc sg-acad-sim";
            simOut.textContent = "Digite uma NFSA para simular exame.";
            return;
          }
          if (val < 0 || val > 10) {
            simBox.className = "sg-acad-calc sg-acad-sim is-bad";
            simOut.textContent = "Informe um valor entre 0 e 10.";
            return;
          }
          if (val >= 7) {
            simBox.className = "sg-acad-calc sg-acad-sim is-good";
            simOut.textContent = "Aprovado direto (≥ 7,0).";
          } else {
            const falta7 = Math.max(0, 7 - val);
            const ne = (5 - val * 0.6) / 0.4;
            simBox.className = `sg-acad-calc sg-acad-sim ${ne > 10 ? "is-bad" : "is-warn"}`;
            simOut.textContent = ne > 10
              ? `Faltam ${fmtBr(falta7)} para 7,0 · Nem 10,0 no exame atinge 5,0.`
              : `Faltam ${fmtBr(falta7)} para 7,0 · Exame: ${fmtBr(Math.max(0, ne))} (NFPE ≥ 5,0).`;
          }
        });
        secGrades.appendChild(simBox);
      }

      const methodCols = course.grades.pairs.filter(
        (p) => /(?:^|\s·\s*)nota$/i.test(p.label) && /(?:M[ée]todo de Avalia[cç][aã]o|C[áa]lculo):/i.test(p.tooltip || ""),
      );
      if (methodCols.length) {
        const infoEl = document.createElement("div");
        infoEl.className = "sg-acad-formula";
        infoEl.textContent = methodCols
          .map((p) => {
            const clean = p.tooltip.replace(/\s*\n\s*/g, " · ").trim();
            return methodCols.length > 1 ? `${p.label}: ${clean}` : clean;
          })
          .join(" | ");
        secGrades.appendChild(infoEl);
      }
    } else {
      const p = document.createElement("p");
      p.className = "sg-acad-muted";
      p.textContent = "Nenhuma avaliação registrada na Turma Virtual.";
      secGrades.appendChild(p);
    }
    body.appendChild(secGrades);

    // Seção 2: Frequência
    const secAtt = document.createElement("div");
    secAtt.className = "sg-acad-section";
    secAtt.innerHTML = "<h5>Frequência (Mapa de Frequências)</h5>";

    const att = course.attendance;
    if (att) {
      if (att.percent != null) {
        const barWrap = document.createElement("div");
        barWrap.className = "sg-acad-att-bar-wrap";
        const bar = document.createElement("div");
        const statusCls = att.percent >= 80 ? "is-good" : att.percent >= 75 ? "is-warn" : "is-bad";
        bar.className = `sg-acad-att-bar ${statusCls}`;
        bar.style.width = `${Math.max(0, Math.min(100, att.percent))}%`;
        barWrap.appendChild(bar);
        secAtt.appendChild(barWrap);
      }

      const meta = document.createElement("div");
      meta.className = "sg-acad-att-meta";
      const parts = [];
      if (att.percent != null) parts.push(`Frequência: ${att.percent}% (mín. 75%)`);
      if (att.presences != null) parts.push(`Presenças: ${att.presences}`);
      if (att.maxAbsences != null) {
        const remText = att.remainingAbsences > 0
          ? `pode faltar +${att.remainingAbsences}`
          : att.remainingAbsences === 0
            ? "no limite"
            : `excedido em ${Math.abs(att.remainingAbsences)}`;
        parts.push(`Faltas: ${att.absences}/${att.maxAbsences} (${remText})`);
      } else {
        parts.push(`Faltas: ${att.absences}`);
      }
      if (att.totalClasses != null && att.taughtClasses != null) {
        parts.push(`Aulas: ${att.taughtClasses}/${att.totalClasses} (restam ${att.remainingClasses})`);
      }
      meta.textContent = parts.join("  ·  ");
      secAtt.appendChild(meta);

      const onlyAbsences = att.entries.filter((e) => /falta/i.test(e.status));
      const listEntries = onlyAbsences.length ? onlyAbsences : att.entries.slice(-10);

      if (listEntries.length) {
        const tbl = document.createElement("table");
        tbl.className = "sg-acad-table";
        tbl.innerHTML = `<thead><tr><th>Data</th><th>${onlyAbsences.length ? "Registros de Falta" : "Últimos Registros"}</th></tr></thead><tbody></tbody>`;
        const tb = tbl.querySelector("tbody");
        for (const entry of listEntries) {
          const tr = document.createElement("tr");
          const td1 = document.createElement("td");
          td1.textContent = entry.date;
          const td2 = document.createElement("td");
          td2.textContent = entry.status;
          if (/falta/i.test(entry.status)) td2.className = "sg-att-absent";
          else if (/presente/i.test(entry.status)) td2.className = "sg-att-present";
          tr.appendChild(td1);
          tr.appendChild(td2);
          tb.appendChild(tr);
        }
        secAtt.appendChild(tbl);
      } else {
        const p = document.createElement("p");
        p.className = "sg-acad-muted";
        p.textContent = "Sem registros de frequência lançados.";
        secAtt.appendChild(p);
      }
    } else {
      const p = document.createElement("p");
      p.className = "sg-acad-muted";
      p.textContent = "Dados de frequência indisponíveis.";
      secAtt.appendChild(p);
    }

    body.appendChild(secAtt);
    backdrop.classList.add("is-open");
  };

  const renderAcadBadges = (cache) => {
    const portal = document.getElementById("turmas-portal");
    if (!portal || !cache?.courses) return;

    const byName = new Map(cache.courses.map((c) => [normalizeText(c.name), c]));
    for (const a of portal.querySelectorAll('td.descricao a[onclick*="jsfcljs"]')) {
      const name = (a.textContent || "").replace(/\s+/g, " ").trim();
      const course = byName.get(normalizeText(name));
      const td = a.closest("td");
      if (!td) continue;

      td.querySelector(".sg-acad-badges")?.remove();
      if (!course) continue;

      const wrap = document.createElement("div");
      wrap.className = "sg-acad-badges";

      const gradeBtn = document.createElement("button");
      gradeBtn.type = "button";
      gradeBtn.className = "sg-acad-badge";
      gradeBtn.textContent = course.grades?.summaryText || "Notas: --";
      gradeBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openAcadModal(course);
      });
      wrap.appendChild(gradeBtn);

      if (course.attendance) {
        const att = course.attendance;
        const attBtn = document.createElement("button");
        attBtn.type = "button";
        const pct = att.percent;
        const cls = pct == null ? "" : pct >= 80 ? "is-good" : pct >= 75 ? "is-warn" : "is-bad";
        attBtn.className = `sg-acad-badge ${cls}`.trim();
        const segs = [`Freq: ${pct != null ? `${pct}%` : "--"}`];
        if (att.maxAbsences != null) {
          const rem = att.remainingAbsences > 0
            ? `pode +${att.remainingAbsences}`
            : att.remainingAbsences === 0
              ? "limite"
              : "excedido";
          segs.push(`${att.absences}/${att.maxAbsences} faltas (${rem})`);
        } else {
          segs.push(`${att.absences} faltas`);
        }
        if (att.remainingClasses != null) {
          segs.push(`${att.remainingClasses} aulas rest.`);
        }
        attBtn.textContent = segs.join(" · ");
        attBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          openAcadModal(course);
        });
        wrap.appendChild(attBtn);
      }

      td.appendChild(wrap);
    }
  };

  const collectCourse = async (link, signal, state = { parallelNotas: true }) => {
    const name = (link.textContent || "").replace(/\s+/g, " ").trim();
    const form = link.closest("form");
    const params = parseJsfCljsParams(link.getAttribute("onclick"));
    if (!form || !Object.keys(params).length) return null;

    const avaRes = await postJsfForm(document, form, params, signal);
    const avaDoc = new DOMParser().parseFromString(avaRes.html, "text/html");
    const avaProgress = parseAvaProgress(avaDoc);

    const freqAction = findTurmaMenuAction(avaDoc, "frequencia");
    const notasAction = findTurmaMenuAction(avaDoc, "ver notas");

    let freqRes = null;
    let grades = null;

    if (state.parallelNotas || !freqAction) {
      const freqPromise = freqAction
        ? postJsfForm(avaDoc, freqAction.form, freqAction.params, signal)
        : Promise.resolve(null);
      const notasPromise = notasAction
        ? postJsfForm(avaDoc, notasAction.form, notasAction.params, signal).catch(() => null)
        : Promise.resolve(null);
      const [fRes, nRes] = await Promise.all([freqPromise, notasPromise]);
      freqRes = fRes;
      grades = nRes ? parseGradesReport(nRes.html) : null;
    } else {
      freqRes = await postJsfForm(avaDoc, freqAction.form, freqAction.params, signal);
    }

    let attendance = freqRes ? parseAttendanceReport(freqRes.html) : null;

    // Fallback sequencial se o ViewState paralelo não retornou a tabela de notas (ou foi pulado)
    if ((!grades || !grades.pairs?.length) && freqRes) {
      const nextDoc = new DOMParser().parseFromString(freqRes.html, "text/html");
      const nextNotasAction = findTurmaMenuAction(nextDoc, "ver notas");
      if (nextNotasAction) {
        const notasRes = await postJsfForm(nextDoc, nextNotasAction.form, nextNotasAction.params, signal);
        grades = parseGradesReport(notasRes.html);
        if (state.parallelNotas && freqAction && notasAction && grades?.pairs?.length) {
          state.parallelNotas = false;
        }
      }
    }

    if (attendance) {
      const totalClasses = avaProgress.totalClasses ?? grades?.courseHours ?? null;
      const taughtClasses = avaProgress.taughtClasses;
      const remainingClasses = totalClasses != null && taughtClasses != null
        ? Math.max(0, totalClasses - taughtClasses)
        : null;
      const maxAbsences = totalClasses != null ? Math.floor(totalClasses * 0.25) : null;
      const remainingAbsences = maxAbsences != null ? maxAbsences - attendance.absences : null;
      attendance = {
        ...attendance,
        taughtClasses,
        totalClasses,
        remainingClasses,
        maxAbsences,
        remainingAbsences,
      };
    }

    return { name, grades, attendance };
  };

  const collectAllCourses = async (statusEl, syncBtn, cancelBtn) => {
    const links = Array.from(document.querySelectorAll('#turmas-portal td.descricao a[onclick*="jsfcljs"]'));
    if (!links.length) return;

    acadAbort = new AbortController();
    const { signal } = acadAbort;
    syncBtn.disabled = true;
    cancelBtn.style.display = "inline-block";

    const courses = [];
    const state = { parallelNotas: true };
    let failures = 0;
    const prevCache = await new Promise((resolve) => {
      try { loadAcadCache(resolve); } catch { resolve(null); }
    });
    const prevUpdatedAt = prevCache?.updatedAt || new Date(0).toISOString();
    try {
      for (let i = 0; i < links.length; i++) {
        if (signal.aborted) break;
        const link = links[i];
        const name = (link.textContent || "").replace(/\s+/g, " ").trim();
        statusEl.textContent = `Coletando ${i + 1}/${links.length}: ${name}...`;

        let course = null;
        try {
          course = await collectCourse(link, signal, state);
        } catch (err) {
          if (signal.aborted || err?.name === "AbortError") break;
          failures += 1;
          continue;
        }
        if (!course) continue;
        courses.push(course);
        if (!signal.aborted) {
          // Partial saves keep the previous timestamp so a failed burst retries soon.
          const partialCache = { updatedAt: prevUpdatedAt, courses: [...courses] };
          saveAcadCache(partialCache);
          renderAcadBadges(partialCache);
        }
      }

      if (!signal.aborted && courses.length) {
        const cache = { updatedAt: failures ? prevUpdatedAt : new Date().toISOString(), courses };
        saveAcadCache(cache);
        renderAcadBadges(cache);
        const timeStr = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        statusEl.textContent = failures
          ? `Atualizado às ${timeStr} (${courses.length} turmas; ${failures} falharam — nova tentativa na próxima visita)`
          : `Atualizado às ${timeStr} (${courses.length} turmas)`;
      }
    } catch (err) {
      if (err?.name === "AbortError") {
        statusEl.textContent = "Atualização cancelada.";
      } else {
        statusEl.textContent = `Erro: ${err?.message || "falha ao coletar"}`;
      }
    } finally {
      acadAbort = null;
      syncBtn.disabled = false;
      cancelBtn.style.display = "none";
    }
  };

  const initAcademicPanel = () => {
    const portal = document.getElementById("turmas-portal");
    if (!portal || portal.dataset.sgAcadInit) return;
    const links = portal.querySelectorAll('td.descricao a[onclick*="jsfcljs"]');
    if (!links.length) return;
    portal.dataset.sgAcadInit = "1";

    const bar = document.createElement("div");
    bar.className = "sg-acad-bar";
    bar.innerHTML = `
      <div class="sg-acad-actions">
        <button type="button" class="sg-acad-btn">Atualizar Notas &amp; Frequência</button>
        <button type="button" class="sg-acad-btn is-cancel" style="display:none;">Cancelar</button>
      </div>
      <span class="sg-acad-status">Coleta direto de cada Turma Virtual</span>
    `;

    const syncBtn = bar.querySelector(".sg-acad-btn:not(.is-cancel)");
    const cancelBtn = bar.querySelector(".sg-acad-btn.is-cancel");
    const statusEl = bar.querySelector(".sg-acad-status");

    syncBtn.addEventListener("click", () => collectAllCourses(statusEl, syncBtn, cancelBtn));
    cancelBtn.addEventListener("click", () => acadAbort?.abort());

    const heading = portal.querySelector("h4");
    if (heading) heading.insertAdjacentElement("afterend", bar);
    else portal.prepend(bar);

    loadAcadCache((cache) => {
      let ageMs = Infinity;
      if (cache?.courses?.length) {
        renderAcadBadges(cache);
        const dt = new Date(cache.updatedAt);
        if (!Number.isNaN(dt.getTime())) {
          ageMs = Date.now() - dt.getTime();
          const timeStr = dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
          statusEl.textContent = `Última coleta às ${timeStr}`;
        }
      }
      const AUTO_SYNC_MS = 30 * 60 * 1000;
      if (settings.autoSync && ageMs > AUTO_SYNC_MS && !acadAbort) {
        setTimeout(() => {
          if (!acadAbort && !syncBtn.disabled) {
            collectAllCourses(statusEl, syncBtn, cancelBtn);
          }
        }, 800);
      }
    });
  };

  const enhanceDropdownBounds = () => {
    const menu = document.getElementById("menu-dropdown");
    if (!menu || menu.dataset.sgBounds) return;
    menu.dataset.sgBounds = "1";

    menu.addEventListener("mouseover", () => {
      requestAnimationFrame(() => {
        for (const sub of menu.querySelectorAll(".ThemeOfficeSubMenu")) {
          if (sub.style.visibility !== "visible") continue;
          const rect = sub.getBoundingClientRect();
          if (rect.right > window.innerWidth - 8) {
            const shift = rect.right - (window.innerWidth - 8);
            const curLeft = parseFloat(sub.style.left) || 0;
            sub.style.left = `${Math.max(8, curLeft - shift)}px`;
          }
        }
      });
    });
  };

  const syncPortalNews = () => {
    if (settings.enabled && settings.hideOfficialMobile) {
      const p = (window.location.pathname || "").toLowerCase();
      let mobRedirected = false;
      try { mobRedirected = !!sessionStorage.getItem("sg_mob_redirected"); } catch {}
      if (p.startsWith("/sigaa/mobile") && !mobRedirected) {
        try {
          sessionStorage.setItem("sg_mob_redirected", "1");
        } catch {}
        window.location.replace("/sigaa/?modo=classico");
        return;
      }
    }

    const news = document.getElementById("noticias-portal");
    if (news) {
      news.style.display = settings.enabled && settings.hideNews ? "none" : "";
    }

    const updatesBox = document.getElementById("atualizacoes-turma");
    const updatesTable = updatesBox?.closest("table.subFormulario");
    if (updatesTable) {
      updatesTable.style.display = settings.enabled && settings.hideUpdates ? "none" : "";
    }

    if (document.body) {
      const hideMob = Boolean(settings.enabled && settings.hideOfficialMobile);
      document.body.classList.toggle("sg-hide-official-mobile", hideMob);
      for (const el of document.querySelectorAll("a, button")) {
        const txt = normalizeText(el.textContent || "");
        if (txt === "modo mobile" || txt === "versao mobile") {
          const holder = el.closest("p, div[align='center'], center");
          const target =
            holder && normalizeText(holder.textContent || "").includes("modo mobile") && holder.children.length <= 3
              ? holder
              : el;
          target.style.display = hideMob ? "none" : "";
        }
      }
    }
  };

  const hideEmptyPortalPanels = () => {
    const shouldHide = Boolean(settings.enabled && settings.hideEmptyPanels);

    for (const panel of document.querySelectorAll(".simple-panel")) {
      if (!panel.dataset.sgChecked) {
        panel.dataset.sgChecked = "1";
        const h4 = panel.querySelector(":scope > h4");
        const title = normalizeText(h4?.textContent || "");
        if (title.includes("comunidades virtuais") && !panel.querySelector("a, tbody tr")) {
          panel.dataset.sgEmptyPanel = "1";
        }
      }
      if (panel.dataset.sgEmptyPanel === "1") {
        panel.style.display = shouldHide ? "none" : "";
      }
    }

    const avalPortal = document.getElementById("avaliacao-portal");
    if (avalPortal) {
      for (const a of avalPortal.querySelectorAll("a")) {
        if (normalizeText(a.textContent).includes("minhas avaliacoes nao aparecem")) {
          const holder = a.closest("div.mais, p, tr");
          const target = holder && holder !== avalPortal ? holder : a;
          target.style.display = shouldHide ? "none" : "";
        }
      }
    }
  };

  /* ========================================================================
     5b. Padronização da Turma Virtual (Menu Superior -> Barra Lateral)
     ======================================================================== */

  const TV_SIDEBAR_STORAGE_KEY = "sg_tv_sidebar_open_group";

  const cleanupConvertedSidebar = () => {
    const existing = document.getElementById("sg-barraEsquerda");
    if (existing) existing.remove();
    if (document.body) document.body.classList.remove("sg-converted-sidebar");
  };

  const enhanceTopMenuToSidebar = () => {
    if (!document.body) return;
    const formDrop = document.getElementById("formMenuDrop");
    const menuDrop = document.getElementById("menuDropDown");
    const nativeSidebar = document.getElementById("barraEsquerda");

    if (!formDrop || !menuDrop || nativeSidebar || !settings.enabled || !settings.enableCss) {
      cleanupConvertedSidebar();
      return;
    }

    document.body.classList.add("sg-converted-sidebar");
    if (document.getElementById("sg-barraEsquerda")) return;

    const toolbarItems = menuDrop.querySelectorAll("td.rich-toolbar-item > .rich-ddmenu-label");
    if (!toolbarItems.length) return;

    const groups = [];
    for (const ddLabel of toolbarItems) {
      const decor = ddLabel.querySelector(".rich-label-text-decor");
      const titleCell = decor?.querySelector("td") || decor;
      const title = titleCell?.textContent?.replace(/\s+/g, " ").trim();
      if (!title) continue;

      const iconImg = decor?.querySelector("img");
      const iconSrc = iconImg && !/spacer\.gif/i.test(iconImg.src) ? iconImg.src : "";

      const itemNodes = ddLabel.querySelectorAll(".rich-menu-item[id]");
      const items = [];
      for (const itemEl of itemNodes) {
        if (itemEl.classList.contains("rich-menu-item-disabled")) continue;
        const labelEl = itemEl.querySelector(".rich-menu-item-label");
        const label = (labelEl || itemEl).textContent.replace(/\s+/g, " ").trim();
        if (!label) continue;
        const itemIconImg = itemEl.querySelector(".rich-menu-item-icon img");
        const itemIconSrc = itemIconImg && !/spacer\.gif/i.test(itemIconImg.src) ? itemIconImg.src : "";
        items.push({ id: itemEl.id, label, iconSrc: itemIconSrc });
      }

      if (items.length) {
        groups.push({ title, iconSrc, items });
      }
    }

    if (!groups.length) return;

    let savedGroup = "";
    try {
      savedGroup = sessionStorage.getItem(TV_SIDEBAR_STORAGE_KEY) || "";
    } catch {
      savedGroup = "";
    }
    const defaultTitle = groups.some((g) => g.title === savedGroup) ? savedGroup : groups[0].title;

    const aside = document.createElement("aside");
    aside.id = "sg-barraEsquerda";
    aside.className = "sg-tv-sidebar";
    aside.setAttribute("aria-label", "Menu da Turma Virtual");

    const topTitle = document.createElement("div");
    topTitle.className = "sg-tv-sb-title";
    topTitle.textContent = "Menu Turma Virtual";
    aside.appendChild(topTitle);

    const groupEls = [];

    for (const group of groups) {
      const section = document.createElement("div");
      section.className = "sg-tv-sb-group";
      if (group.title === defaultTitle) section.classList.add("is-open");

      const headerBtn = document.createElement("button");
      headerBtn.type = "button";
      headerBtn.className = "sg-tv-sb-header";

      if (group.iconSrc) {
        const img = document.createElement("img");
        img.src = group.iconSrc;
        img.alt = "";
        img.width = 16;
        img.height = 16;
        headerBtn.appendChild(img);
      }

      const titleSpan = document.createElement("span");
      titleSpan.textContent = group.title;
      headerBtn.appendChild(titleSpan);

      const list = document.createElement("div");
      list.className = "sg-tv-sb-list";

      for (const item of group.items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sg-tv-sb-item";

        const labelSpan = document.createElement("span");
        labelSpan.textContent = item.label;
        btn.appendChild(labelSpan);

        btn.addEventListener("click", () => {
          try {
            sessionStorage.setItem(TV_SIDEBAR_STORAGE_KEY, group.title);
          } catch {}
          const realItem = document.getElementById(item.id);
          if (realItem) realItem.click();
        });

        list.appendChild(btn);
      }

      headerBtn.addEventListener("click", () => {
        const wasOpen = section.classList.contains("is-open");
        for (const g of groupEls) g.classList.remove("is-open");
        if (!wasOpen) {
          section.classList.add("is-open");
          try {
            sessionStorage.setItem(TV_SIDEBAR_STORAGE_KEY, group.title);
          } catch {}
        }
      });

      section.appendChild(headerBtn);
      section.appendChild(list);
      aside.appendChild(section);
      groupEls.push(section);
    }

    document.body.appendChild(aside);
  };

  const fixPortalForumTables = () => {
    const tables = document.querySelectorAll("#forum-portal table");
    for (const table of tables) {
      if (table.dataset.sgColsFixed) continue;
      const headRow = table.querySelector("thead tr");
      const bodyRows = Array.from(table.querySelectorAll("tbody tr")).filter(
        (tr) => tr.querySelectorAll("td").length > 1
      );
      if (!headRow || !bodyRows.length) continue;

      const isCellEmpty = (cell) =>
        !cell.textContent.replace(/\u00a0/g, "").trim() &&
        !cell.querySelector("img, a, input, button, svg");

      // Remove coluna extra completamente vazia no final do tbody/thead
      while (bodyRows.every((tr) => tr.lastElementChild && isCellEmpty(tr.lastElementChild))) {
        for (const tr of bodyRows) tr.lastElementChild.remove();
        if (headRow.lastElementChild && isCellEmpty(headRow.lastElementChild)) {
          headRow.lastElementChild.remove();
        }
      }

      // Alinha contagem de colunas do thead com o tbody (remove th vazio ou reduz colspan)
      const countColSpan = (row) => sumBy(row.children, (c) => parseInt(c.getAttribute("colspan") || "1", 10) || 1);
      const maxBodyCols = Math.max(...bodyRows.map(countColSpan));
      let headCols = countColSpan(headRow);

      while (headCols > maxBodyCols && headRow.lastElementChild) {
        const last = headRow.lastElementChild;
        const span = parseInt(last.getAttribute("colspan") || "1", 10) || 1;
        if (span > 1) {
          const newSpan = Math.max(1, span - (headCols - maxBodyCols));
          last.setAttribute("colspan", String(newSpan));
          headCols -= span - newSpan;
        } else if (isCellEmpty(last)) {
          last.remove();
          headCols -= 1;
        } else {
          break;
        }
      }

      table.dataset.sgColsFixed = "1";
    }
  };

  const enhanceVerTurmasAnteriores = () => {
    const portal = document.getElementById("turmas-portal");
    if (!portal || portal.dataset.sgPastMoved) return;
    for (const child of Array.from(portal.children)) {
      if (child.tagName === "TABLE") continue;
      const text = (child.textContent || "").toLowerCase();
      if (text.includes("ver turmas anteriores") && child.querySelector("a")) {
        child.classList.add("sg-ver-turmas-anteriores");
        portal.parentNode.insertBefore(child, portal.nextSibling);
        portal.dataset.sgPastMoved = "1";
        break;
      }
    }
  };

  const enhanceQuickSwitchVinculo = () => {
    const links = document.querySelectorAll('a[href*="escolhaVinculo.do"][href*="dispatch=listar"]:not([data-sg-vinculo])');
    for (const link of links) {
      link.dataset.sgVinculo = "1";
      link.addEventListener("click", async (e) => {
        if (!settings.enabled || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (link.dataset.sgSwitching) return;
        link.dataset.sgSwitching = "1";
        const prevOpacity = link.style.opacity;
        const prevCursor = link.style.cursor;
        link.style.opacity = "0.6";
        link.style.cursor = "wait";
        try {
          const { html, url: finalUrl } = await fetchDecoded(link.href);
          const doc = new DOMParser().parseFromString(html, "text/html");
          const rows = Array.from(doc.querySelectorAll(".tabela-selecao-vinculo tbody tr, table.listagem tbody tr"));
          const vinculos = [];
          const seenHref = new Set();
          for (const tr of rows) {
            const a = tr.querySelector('a[href*="escolhaVinculo.do"][href*="dispatch=escolher"]');
            if (!a) continue;
            const href = a.getAttribute("href");
            if (!href || seenHref.has(href)) continue;
            seenHref.add(href);
            vinculos.push({
              href: new URL(href, finalUrl || link.href).href,
              selected: tr.classList.contains("selecionado"),
            });
          }
          const others = vinculos.filter((v) => !v.selected);
          if (vinculos.length === 2 && others.length === 1) {
            window.location.href = others[0].href;
            return;
          }
        } catch {
          // Fallback para a página padrão
        }
        link.style.opacity = prevOpacity;
        link.style.cursor = prevCursor;
        delete link.dataset.sgSwitching;
        window.location.href = link.href;
      });
    }
  };

  const enhanceSipacPendingSignatures = () => {
    if (!(window.location.pathname || "").toLowerCase().includes("/sipac/")) return;
    if (document.getElementById("sg-sipac-sign-bar")) return;
    const menuRoot = document.getElementById("menu-dropdown");
    if (!menuRoot) return;

    let targetTr = null;
    let pendingCount = 0;
    for (const tr of menuRoot.querySelectorAll("tr.ThemeOfficeMenuItem")) {
      const label = (tr.querySelector(".ThemeOfficeMenuItemText")?.textContent || "").replace(/\s+/g, " ").trim();
      const m = /assinar\s+documentos\s*\((\d+)\)/i.exec(label);
      if (m) {
        pendingCount = parseInt(m[1], 10) || 0;
        targetTr = tr;
        break;
      }
    }
    if (!targetTr || pendingCount <= 0) return;

    const anchor =
      document.querySelector("#portal-docente #main-docente") ||
      document.getElementById("noticias-portal") ||
      document.getElementById("conteudo");
    if (!anchor) return;

    const bar = document.createElement("div");
    bar.id = "sg-sipac-sign-bar";
    bar.className = "sg-sipac-sign-bar";

    const msg = document.createElement("span");
    msg.textContent =
      pendingCount === 1
        ? "Você tem 1 documento pendente para assinatura."
        : `Você tem ${pendingCount} documentos pendentes para assinatura.`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sg-sipac-sign-btn";
    btn.textContent = `Assinar Documentos (${pendingCount})`;
    btn.addEventListener("click", () => triggerThemeOfficeItem(targetTr));

    bar.appendChild(msg);
    bar.appendChild(btn);

    if (anchor.id === "noticias-portal") {
      anchor.parentNode.insertBefore(bar, anchor);
    } else {
      const menuDrop = anchor.querySelector("#menu-dropdown");
      if (menuDrop && menuDrop.nextSibling) {
        anchor.insertBefore(bar, menuDrop.nextSibling);
      } else {
        anchor.insertBefore(bar, anchor.firstChild);
      }
    }
  };

  /* ========================================================================
     5c. Responsividade Mobile (Viewport, Topbar e Drawers para Portal & AVA)
     ======================================================================== */

  const ensureMobileViewport = () => {
    if (!document.head || isPrintablePage() || !settings.enabled || !settings.enableCss) return;
    if (!document.querySelector('meta[name="viewport"]')) {
      const meta = document.createElement("meta");
      meta.name = "viewport";
      meta.content = "width=device-width, initial-scale=1, viewport-fit=cover";
      meta.dataset.sgViewport = "1";
      document.head.appendChild(meta);
    }
  };

  let savedMobileScrollY = 0;
  let mobileScrollLocked = false;

  const setMobileScrollLock = (locked) => {
    if (!document.body) return;
    if (locked && !mobileScrollLocked) {
      savedMobileScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      mobileScrollLocked = true;
      document.body.style.position = "fixed";
      document.body.style.top = `-${savedMobileScrollY}px`;
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";
      if (document.documentElement) document.documentElement.style.overflow = "hidden";
    } else if (!locked && mobileScrollLocked) {
      mobileScrollLocked = false;
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.width = "";
      document.body.style.overflow = "";
      if (document.documentElement) document.documentElement.style.overflow = "";
      window.scrollTo(0, savedMobileScrollY);
    }
  };

  const closeMobileDrawers = () => {
    if (!document.body) return;
    document.body.classList.remove("sg-mob-menu-open", "sg-mob-profile-open", "sg-mob-tv-left-open", "sg-mob-tv-right-open");
    setMobileScrollLock(false);
  };

  const openMobileDrawerClass = (cls) => {
    if (!document.body) return;
    const wasOpen = document.body.classList.contains(cls);
    closeMobileDrawers();
    if (!wasOpen) {
      document.body.classList.add(cls);
      setMobileScrollLock(true);
    }
  };

  const initMobileChrome = () => {
    if (!document.body || isPrintablePage() || !settings.enabled || !settings.enableCss) return;
    ensureMobileViewport();

    // Não cria barra mobile na tela de login
    if (document.querySelector(".logon")) return;
    if (document.getElementById("sg-mob-bar")) return;

    const isTv = Boolean(
      document.getElementById("baseLayout") ||
      document.querySelector(".ui-layout-pane, .ui-layout-center, #barraEsquerda, #formMenuDrop")
    );
    const isSipac =
      (window.location.pathname || "").toLowerCase().includes("/sipac/") ||
      /^SIPAC\b/.test(document.title || "");
    const hasProfile = Boolean(
      document.getElementById("perfil-docente") || document.getElementById("menu_lateral_direita"),
    );
    const hasTvRight = Boolean(document.getElementById("barraDireita"));

    // Backdrop para fechar drawers ao tocar fora (e bloqueia rolagem no fundo)
    let backdrop = document.getElementById("sg-mob-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "sg-mob-backdrop";
      backdrop.className = "sg-mob-backdrop";
      backdrop.addEventListener("click", closeMobileDrawers);
      backdrop.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
      backdrop.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
      document.body.appendChild(backdrop);
    }

    const bar = document.createElement("header");
    bar.id = "sg-mob-bar";
    bar.className = `sg-mob-bar${isTv ? " is-tv" : ""}`;

    const menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "sg-mob-btn";
    menuBtn.textContent = "☰ Menu";
    menuBtn.addEventListener("click", () => {
      openMobileDrawerClass(isTv ? "sg-mob-tv-left-open" : "sg-mob-menu-open");
    });

    const titleEl = document.createElement("div");
    titleEl.className = "sg-mob-title";
    titleEl.textContent = isSipac ? "SIPAC" : "SIGAA";

    const rightWrap = document.createElement("div");
    rightWrap.className = "sg-mob-actions";

    if (isTv) {
      if (hasTvRight) {
        const infoBtn = document.createElement("button");
        infoBtn.type = "button";
        infoBtn.className = "sg-mob-btn";
        infoBtn.textContent = "Info";
        infoBtn.addEventListener("click", () => openMobileDrawerClass("sg-mob-tv-right-open"));
        rightWrap.appendChild(infoBtn);
      }
    } else if (hasProfile) {
      const profileBtn = document.createElement("button");
      profileBtn.type = "button";
      profileBtn.className = "sg-mob-btn";
      profileBtn.textContent = "Perfil";
      profileBtn.addEventListener("click", () => openMobileDrawerClass("sg-mob-profile-open"));
      rightWrap.appendChild(profileBtn);
    }

    bar.appendChild(menuBtn);
    bar.appendChild(titleEl);
    bar.appendChild(rightWrap);
    document.body.prepend(bar);

    // Sub-barra limpa com o nome completo da turma + botão "← Turmas" (rola com a página)
    if (isTv && !document.getElementById("sg-mob-tv-sub")) {
      const rawTitle =
        document.getElementById("linkNomeTurma")?.textContent ||
        document.getElementById("nomeTurma")?.textContent ||
        "Turma Virtual";
      const subBar = document.createElement("div");
      subBar.id = "sg-mob-tv-sub";
      subBar.className = "sg-mob-tv-sub";

      const nameEl = document.createElement("span");
      nameEl.className = "sg-mob-tv-name";
      nameEl.textContent = rawTitle.replace(/\s+/g, " ").trim();

      const exitBtn = document.createElement("button");
      exitBtn.type = "button";
      exitBtn.className = "sg-mob-tv-back";
      exitBtn.textContent = "← Turmas";
      exitBtn.addEventListener("click", () => {
        closeMobileDrawers();
        const nativeExit =
          document.querySelector('#menuTurmaVirtual a[onclick*="voltarPortalDiscente"]') ||
          document.querySelector('#menuTurmaVirtual a[title*="Sair"]') ||
          document.querySelector('#menuTurmaVirtual a[title*="Trocar"]') ||
          document.querySelector('a[href*="verPortalDiscente"]');
        if (nativeExit) {
          nativeExit.click();
        } else {
          window.location.href = "/sigaa/verPortalDiscente.do";
        }
      });

      subBar.appendChild(nameEl);
      subBar.appendChild(exitBtn);
      bar.insertAdjacentElement("afterend", subBar);
    }

    // Drawer de navegação para páginas do Portal (não Turma Virtual)
    if (!isTv && !document.getElementById("sg-mob-drawer")) {
      const drawer = document.createElement("nav");
      drawer.id = "sg-mob-drawer";
      drawer.className = "sg-mob-drawer";
      drawer.setAttribute("aria-label", "Navegação principal");

      const drawerHead = document.createElement("div");
      drawerHead.className = "sg-mob-drawer-head";
      const userName = (document.querySelector("#info-usuario .usuario span, #info-usuario .usuario")?.textContent || "Menu")
        .replace(/\s+/g, " ")
        .trim();
      drawerHead.innerHTML = `<span class="sg-mob-drawer-user"></span><button type="button" class="sg-mob-drawer-close" aria-label="Fechar">×</button>`;
      drawerHead.querySelector(".sg-mob-drawer-user").textContent = userName;
      drawerHead.querySelector(".sg-mob-drawer-close").addEventListener("click", closeMobileDrawers);
      drawer.appendChild(drawerHead);

      const bodyWrap = document.createElement("div");
      bodyWrap.className = "sg-mob-drawer-body";

      // Atalhos do cabeçalho (Alterar vínculo, Módulos, Caixa Postal, Menu Discente, SAIR)
      const shortcuts = [];
      const vinculoLink = document.querySelector('a[href*="escolhaVinculo.do"]');
      if (vinculoLink) shortcuts.push({ label: "Alterar vínculo", el: vinculoLink });
      for (const a of document.querySelectorAll("#menu-usuario a, #info-sistema .sair-sistema a, #sair-sistema a")) {
        const lbl = (a.textContent || "").replace(/\s+/g, " ").trim();
        if (lbl) shortcuts.push({ label: lbl, el: a });
      }

      if (shortcuts.length) {
        const sec = document.createElement("div");
        sec.className = "sg-mob-sec";
        sec.innerHTML = `<div class="sg-mob-sec-title">Atalhos</div>`;
        const grid = document.createElement("div");
        grid.className = "sg-mob-shortcut-grid";
        for (const sc of shortcuts) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "sg-mob-shortcut-btn";
          b.textContent = sc.label;
          b.addEventListener("click", () => {
            closeMobileDrawers();
            sc.el.click();
          });
          grid.appendChild(b);
        }
        sec.appendChild(grid);
        bodyWrap.appendChild(sec);
      }

      // Menu principal (#menu-dropdown JSCookMenu) em acordeão
      const menuRoot = document.getElementById("menu-dropdown");
      if (menuRoot) {
        const catMap = buildThemeOfficeCategoryMap(menuRoot);

        const groups = new Map();
        for (const tr of menuRoot.querySelectorAll("tr.ThemeOfficeMenuItem")) {
          const textEl = tr.querySelector(".ThemeOfficeMenuItemText");
          const lbl = (textEl?.textContent || "").replace(/\s+/g, " ").trim();
          if (!lbl) continue;
          const sub = tr.closest(".ThemeOfficeSubMenu");
          const cat = (sub && catMap.get(sub.id)) || "Outros";
          if (!groups.has(cat)) groups.set(cat, []);
          groups.get(cat).push({ label: lbl, tr });
        }

        if (groups.size) {
          const sec = document.createElement("div");
          sec.className = "sg-mob-sec";
          sec.innerHTML = `<div class="sg-mob-sec-title">Navegação</div>`;
          for (const [cat, items] of groups.entries()) {
            const det = document.createElement("details");
            det.className = "sg-mob-acc";
            const sum = document.createElement("summary");
            sum.textContent = `${cat} (${items.length})`;
            det.appendChild(sum);
            const list = document.createElement("div");
            list.className = "sg-mob-acc-list";
            for (const it of items) {
              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = "sg-mob-acc-item";
              btn.textContent = it.label;
              btn.addEventListener("click", () => {
                closeMobileDrawers();
                triggerThemeOfficeItem(it.tr);
              });
              list.appendChild(btn);
            }
            det.appendChild(list);
            sec.appendChild(det);
          }
          bodyWrap.appendChild(sec);
        }
      } else if (document.getElementById("modulos")) {
        // Portal público do SIPAC: menu lateral simples (#modulos .item), sem #menu-dropdown
        const items = [...document.querySelectorAll("#modulos .item")].filter(
          (el) => el.offsetParent !== null || el.getBoundingClientRect().height > 0,
        );
        if (items.length) {
          const sec = document.createElement("div");
          sec.className = "sg-mob-sec";
          sec.innerHTML = `<div class="sg-mob-sec-title">Navegação</div>`;
          const list = document.createElement("div");
          list.className = "sg-mob-acc-list";
          for (const item of items) {
            const label = (item.textContent || "").replace(/\s+/g, " ").trim();
            if (!label) continue;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sg-mob-acc-item";
            btn.textContent = label;
            btn.addEventListener("click", () => {
              closeMobileDrawers();
              triggerThemeOfficeItem(item);
            });
            list.appendChild(btn);
          }
          sec.appendChild(list);
          bodyWrap.appendChild(sec);
        }
      }

      drawer.appendChild(bodyWrap);
      document.body.appendChild(drawer);
    }

    // Botão de fechar no topo do drawer de Perfil no mobile
    const profileEl = document.getElementById("perfil-docente") || document.getElementById("menu_lateral_direita");
    if (profileEl && !profileEl.querySelector(".sg-mob-profile-head")) {
      const pHead = document.createElement("div");
      pHead.className = "sg-mob-profile-head";
      pHead.innerHTML = `<span>Perfil do Discente</span><button type="button" class="sg-mob-drawer-close" aria-label="Fechar">×</button>`;
      pHead.querySelector(".sg-mob-drawer-close").addEventListener("click", closeMobileDrawers);
      profileEl.prepend(pHead);
    }

    // Cabeçalho com botão × para fechar drawers da Turma Virtual no mobile
    if (isTv) {
      const addTvCloseHead = (container, title) => {
        if (!container || container.querySelector(".sg-mob-tv-drawer-head")) return;
        const h = document.createElement("div");
        h.className = "sg-mob-tv-drawer-head";
        h.innerHTML = `<span></span><button type="button" class="sg-mob-drawer-close" aria-label="Fechar">×</button>`;
        h.querySelector("span").textContent = title;
        h.querySelector(".sg-mob-drawer-close").addEventListener("click", closeMobileDrawers);
        container.prepend(h);
      };

      const leftSb = document.getElementById("sg-barraEsquerda") || document.getElementById("barraEsquerda");
      addTvCloseHead(leftSb, "Menu da Turma");
      if (leftSb && !leftSb.dataset.sgMobBind) {
        leftSb.dataset.sgMobBind = "1";
        leftSb.addEventListener("click", (e) => {
          if (e.target.closest(".sg-tv-sb-item, .itemMenu a")) {
            closeMobileDrawers();
          }
        });
      }

      const rightSb = document.getElementById("barraDireita");
      addTvCloseHead(rightSb, "Informações");
    }
  };

  /* ========================================================================
     6. Orquestração & Configurações
     ======================================================================== */

  const runEnhancers = () => {
    syncPortalNews();
    hideEmptyPortalPanels();
    if (!settings.enabled || isPrintablePage()) {
      syncCss(false);
      cleanupConvertedSidebar();
      closeMobileDrawers();
      return;
    }
    enhanceTopMenuToSidebar();
    initMobileChrome();
    enhanceSipacPendingSignatures();
    enhanceVerTurmasAnteriores();
    enhanceQuickSwitchVinculo();
    fixPortalForumTables();
    enhanceDropdownBounds();
    if (settings.enableAcademicPanel) {
      initAcademicPanel();
      enhanceAttendanceTable();
    }
    if (settings.enableFileDrop) enhanceFileInputs();
    if (settings.enableCalendar) enhanceCalendars();
    if (settings.enableSchedule) enhanceScheduleCodes();
    if (settings.enableQuickSearch) initQuickSearch();
  };

  const onDomReady = () => {
    if (domInitialized) return;
    domInitialized = true;
    syncCss(settings.enabled && settings.enableCss);
    runEnhancers();

    let rafPending = false;
    const observer = new MutationObserver(() => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        runEnhancers();
      });
    });

    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  };

  const bootstrap = () => {
    syncCss(settings.enabled && settings.enableCss);

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", onDomReady, { once: true });
    } else {
      onDomReady();
    }
  };

  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    chrome.storage.local.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      bootstrap();
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      // Only known settings keys; ignore e.g. sg_academic_cache (written per course).
      let settingsChanged = false;
      for (const key of Object.keys(DEFAULTS)) {
        if (key in changes) {
          settings[key] = changes[key].newValue ?? DEFAULTS[key];
          settingsChanged = true;
        }
      }
      syncCss(settings.enabled && settings.enableCss);
      if (settingsChanged && domInitialized) runEnhancers();
    });
  } else {
    bootstrap();
  }
})();
