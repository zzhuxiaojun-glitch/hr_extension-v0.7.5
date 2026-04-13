const API_BASE = "https://hrapi.keiten-jp.com";

export default defineBackground(() => {
  const c = (globalThis as any).chrome;

  if (c?.sidePanel) {
    c.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: false })
      .catch(() => {});
  }

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "LOOKUP_UNIVERSITY") {
      fetch(
        `${API_BASE}/api/universities/lookup?name=${encodeURIComponent(message.name)}`,
      )
        .then((res) => {
          if (!res.ok) return { error: `HTTP ${res.status}` };
          return res.json();
        })
        .then((data) => sendResponse(data))
        .catch((err) => sendResponse({ error: err.message }));
      return true;
    }

    if (message.type === "SUGGEST_UNIVERSITIES") {
      fetch(
        `${API_BASE}/api/universities/suggest?q=${encodeURIComponent(message.query)}&limit=${message.limit ?? 5}`,
      )
        .then((res) => {
          if (!res.ok) return { error: `HTTP ${res.status}`, results: [] };
          return res.json();
        })
        .then((data) => {
          // Normalize: backend may return plain array or wrapped object
          if (Array.isArray(data)) {
            sendResponse({
              query: message.query,
              results: data,
              total: data.length,
            });
          } else {
            sendResponse(data);
          }
        })
        .catch((err) =>
          sendResponse({ error: err.message, results: [] }),
        );
      return true;
    }

    if (message.type === "OPEN_SIDE_PANEL") {
      // sender.tab?.id 用于 content script；popup 没有 sender.tab，
      // 需要从 message.tabId 读取（popup 主动查询 active tab 传入）(#22)
      const tabId = sender.tab?.id
        ?? (typeof message.tabId === "number" ? message.tabId : undefined);
      const query = typeof message.query === "string" ? message.query : undefined;
      const rawTab = message.targetTab;
      const targetTab: "university" | "wish" | undefined =
        rawTab === "university" || rawTab === "wish" ? rawTab : undefined;

      // CRITICAL: chrome.sidePanel.open() must be called synchronously in
      // the message listener to preserve user gesture context.
      // We fire-and-forget the storage write, then immediately call open().
      const storagePayload: Record<string, unknown> = { pendingQueryAt: Date.now() };
      if (query) {
        storagePayload.pendingQuery = query;
      }
      if (targetTab) {
        storagePayload.pendingTab = targetTab;
      }
      browser.storage.session.set(storagePayload);

      if (tabId !== undefined && c?.sidePanel) {
        c.sidePanel
          .open({ tabId })
          .then(() => sendResponse({ ok: true }))
          .catch((err: Error) =>
            sendResponse({ ok: false, error: err.message }),
          );
      } else {
        sendResponse({ ok: false, error: "sidePanel API unavailable" });
      }
      return true;
    }
  });
});
