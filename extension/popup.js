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

  const keys = Object.keys(DEFAULTS);
  const subOptions = document.getElementById("subOptions");

  const verEl = document.querySelector(".sg-pop-ver");
  if (verEl && chrome.runtime?.getManifest) {
    verEl.textContent = `v${chrome.runtime.getManifest().version}`;
  }

  const syncDisabledState = (enabled) => {
    subOptions.classList.toggle("is-disabled", !enabled);
  };

  chrome.storage.local.get(DEFAULTS, (values) => {
    for (const key of keys) {
      const el = document.getElementById(key);
      if (el) el.checked = Boolean(values[key]);
    }
    syncDisabledState(Boolean(values.enabled));
  });

  for (const key of keys) {
    const el = document.getElementById(key);
    if (!el) continue;
    el.addEventListener("change", () => {
      const update = { [key]: el.checked };
      if (key === "enabled") syncDisabledState(el.checked);
      chrome.storage.local.set(update);
    });
  }
})();
