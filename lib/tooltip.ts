import type { UniversityResult } from "./api";
import { getDisplayBadge, getEquivalentCNLevel, getCNBatch } from "./badge";
import { getUniversityIntro } from "./intro";
import { formatLastUpdatedAt, formatNationalRank } from "./format";
import { pickDisplayName } from "./display-name";
import { clampTooltipToViewport } from "./tooltip-pos";
import { getCountryLabel } from "./country-label";
import { t } from "./i18n";

const TOOLTIP_ID = "hr-uni-tooltip";

/** (#26) 当前 tooltip 的 drag listener 清理函数，removeTooltip 时调用 */
let cleanupDragListeners: (() => void) | null = null;

export function removeTooltip() {
  document.getElementById(TOOLTIP_ID)?.remove();
  if (cleanupDragListeners) {
    cleanupDragListeners();
    cleanupDragListeners = null;
  }
}

/**
 * 显示 "未找到院校" 的简洁 tooltip
 */
export function createNotFoundTooltip(
  query: string,
  position: { x: number; y: number },
) {
  removeTooltip();

  const el = document.createElement("div");
  el.id = TOOLTIP_ID;
  Object.assign(el.style, {
    position: "absolute",
    left: `${position.x}px`,
    top: `${position.y}px`,
    transform: "translateX(-50%)",
    visibility: "hidden", // 隐藏直到 measure + clamp 完成 (#1)
    zIndex: "2147483647",
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    boxShadow: "0 8px 24px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.06)",
    padding: "14px 16px",
    fontFamily: "system-ui, -apple-system, sans-serif",
    fontSize: "15px",
    lineHeight: "1.5",
    color: "#1f2937",
    maxWidth: "340px",
    minWidth: "240px",
  });

  const safeQuery = query.length > 25 ? query.slice(0, 25) + "…" : query;
  el.style.cursor = "move";
  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:6px;color:#9ca3af;font-size:14px;margin-bottom:4px;user-select:none">
      <span>🔍</span><span>${escapeHtml(t("tooltip.query.title"))}</span>
    </div>
    <div style="font-weight:600;color:#374151;margin-bottom:4px">"${escapeHtml(safeQuery)}"</div>
    <div style="color:#ef4444;font-size:14px">${escapeHtml(t("tooltip.notFound.title"))}</div>
    <div style="color:#9ca3af;font-size:12px;margin-top:6px">${escapeHtml(t("tooltip.notFound.hint"))}</div>
  `;

  document.body.appendChild(el);
  adjustTooltipIntoViewport(el);
  makeDraggable(el);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Measure an already-appended tooltip and adjust its position so it stays
 * fully inside the viewport (#1). Called right after `document.body.appendChild`.
 *
 * 调用前要求调用方已经把 el.style.visibility 设为 "hidden" 避免抖动。
 * 本函数会在 reposition 之后把 visibility 设回 "visible"。
 *
 * 做法：读 rect（viewport 坐标，已包含 translate 效果），换算到页面绝对
 * 坐标，调 clampTooltipToViewport 纯函数，再把 left/top 应用回去，同时
 * 清掉 translate（clamp 之后位置是最终绝对坐标，不再需要居中偏移）。
 */
/**
 * (#25) 让 tooltip 可拖动。handle 默认为 el 自身，也可以指定子元素。
 * mousedown 在按钮上不拦截，避免影响按钮点击。
 */
function makeDraggable(el: HTMLElement, handle?: HTMLElement): void {
  const h = handle ?? el;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;

  h.addEventListener("mousedown", (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    origLeft = parseInt(el.style.left, 10) || 0;
    origTop = parseInt(el.style.top, 10) || 0;
    e.preventDefault();
  });

  const onMouseMove = (e: MouseEvent) => {
    if (!dragging) return;
    el.style.left = `${origLeft + (e.clientX - startX)}px`;
    el.style.top = `${origTop + (e.clientY - startY)}px`;
  };

  const onMouseUp = () => {
    dragging = false;
  };

  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("mouseup", onMouseUp);

  // (#26) 注册清理函数，removeTooltip 时移除 document 级 listener
  cleanupDragListeners = () => {
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  };
}

/**
 * (#30) 色带分区：badge 颜色与色带位置严格对齐
 *
 * 每个档位对应一段颜色区间，学校在区间内按排名线性展开。
 * 顶尖区窄（稀缺感），中游区宽（正态分布中段），底部展开。
 *
 * | 色带区间  | 颜色   | 对应 badge          |
 * |-----------|--------|---------------------|
 * | 4 – 18%   | 红     | 985 / QS ≤50        |
 * | 20 – 30%  | 橙     | QS 51-100           |
 * | 33 – 48%  | 蓝     | 211 / QS 101-300    |
 * | 52 – 66%  | 绿     | 一本 / QS 301-500   |
 * | 72 – 88%  | 灰     | 本科 / QS 500+      |
 */

/** 线性映射 value 从 [inMin, inMax] 到 [outMin, outMax]，clamp 到输出范围 */
function lerp(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  const t = (value - inMin) / (inMax - inMin);
  return outMin + Math.max(0, Math.min(1, t)) * (outMax - outMin);
}

function getTierBarPosition(result: UniversityResult): number {
  // ── 中国院校 ──
  if (result.country === "CN") {
    if (result.domesticTag === "985") {
      // 红区 4-18%，nationalRank 1-39 线性展开
      if (result.nationalRank != null) return lerp(result.nationalRank, 1, 39, 4, 18);
      return 11;
    }
    if (result.domesticTag === "211" || result.domesticTag === "双一流") {
      // 蓝区 33-48%
      if (result.nationalRank != null) return lerp(result.nationalRank, 40, 120, 33, 48);
      return 40;
    }
    if (result.domesticTag === "省重点一本" || result.domesticTag === "普通一本") return 58; // 绿区
    if (result.domesticTag === "普通本科") return 80; // 灰区
    return 62;
  }

  // ── 国外院校 ──
  if (result.qsRank != null) {
    const r = result.qsRank;
    if (r <= 50) return lerp(r, 1, 50, 4, 18);        // 红区
    if (r <= 100) return lerp(r, 51, 100, 20, 30);     // 橙区
    if (r <= 300) return lerp(r, 101, 300, 33, 48);    // 蓝区
    if (r <= 500) return lerp(r, 301, 500, 52, 66);    // 绿区
    return lerp(r, 501, 1500, 72, 88);                 // 灰区
  }

  // Fallback: tier
  switch (result.tier) {
    case "S": return 10;
    case "A": return 25;
    case "B": return 40;
    case "C": return 58;
    case "D": return 80;
  }
  return 50;
}

/** (#32) 生成等级渐变色带 HTML，暖色系对齐 badge */
function buildTierBar(result: UniversityResult): string {
  const pos = getTierBarPosition(result);
  // 暖色渐变：深红→红→橙→琥珀→暗金→亮黄
  // 彩虹渐变：深红→红→橙→蓝→绿→灰
  return `<div style="width:8px;background:linear-gradient(to bottom,#991b1b 0%,#dc2626 10%,#ef4444 20%,#f97316 35%,#3b82f6 55%,#22c55e 75%,#9ca3af 100%);position:relative;flex-shrink:0;border-radius:0 10px 10px 0">
    <div style="position:absolute;top:${pos}%;left:0;width:0;height:0;border-top:5px solid transparent;border-bottom:5px solid transparent;border-left:8px solid white;transform:translateY(-50%);filter:drop-shadow(1px 0 1px rgba(0,0,0,0.2))"></div>
  </div>`;
}

function adjustTooltipIntoViewport(el: HTMLElement): void {
  const rect = el.getBoundingClientRect();
  const currentTopLeft = {
    x: rect.left + window.scrollX,
    y: rect.top + window.scrollY,
  };
  const clamped = clampTooltipToViewport(
    currentTopLeft,
    { width: rect.width, height: rect.height },
    {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    },
  );
  el.style.transform = "none";
  el.style.left = `${clamped.x}px`;
  el.style.top = `${clamped.y}px`;
  el.style.visibility = "visible";
}

export interface TooltipAlternative {
  name: string;
  onClick: () => void;
}

export function createTooltip(
  result: UniversityResult,
  position: { x: number; y: number },
  onAskAgent?: () => void,
  alternatives?: TooltipAlternative[],
) {
  removeTooltip();

  const el = document.createElement("div");
  el.id = TOOLTIP_ID;
  Object.assign(el.style, {
    position: "absolute",
    left: `${position.x}px`,
    top: `${position.y}px`,
    transform: "translateX(-50%)",
    visibility: "hidden", // 隐藏直到 measure + clamp 完成 (#1)
    zIndex: "2147483647",
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    boxShadow: "0 8px 24px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.06)",
    padding: "0",
    fontFamily: "system-ui, -apple-system, sans-serif",
    fontSize: "15px",
    lineHeight: "1.5",
    color: "#1f2937",
    maxWidth: "400px",
    minWidth: "280px",
    overflow: "hidden",
    animation: "hr-tooltip-fade-in 0.15s ease-out",
  });

  if (!document.getElementById("hr-tooltip-styles")) {
    const style = document.createElement("style");
    style.id = "hr-tooltip-styles";
    style.textContent = `
      @keyframes hr-tooltip-fade-in {
        from { opacity: 0; transform: translateX(-50%) translateY(4px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
    `;
    document.head.appendChild(style);
  }

  const badge = getDisplayBadge(result);
  const country = getCountryLabel(result.country);
  const equivalent = getEquivalentCNLevel(result);
  const batch = getCNBatch(result.domesticTag);
  const intro = getUniversityIntro(result.name);

  // Build info rows (no tier, no score)
  const rows: string[] = [];
  const nationalRankText = formatNationalRank(result.nationalRank);
  const labelCategory = escapeHtml(t("card.row.category"));
  const labelBatch = escapeHtml(t("card.row.batch"));
  const labelNationalRank = escapeHtml(t("card.row.nationalRank"));
  const labelQsWorld = escapeHtml(t("card.row.qsWorld"));
  const labelCountryCN = escapeHtml(t("card.row.countryCN"));
  const labelEquivalent = escapeHtml(t("card.row.equivalent"));
  const labelCountryForeign = escapeHtml(t("card.row.countryForeign"));
  if (result.country === "CN") {
    if (result.domesticTag) {
      const batchSuffix = batch ? `（${batch}）` : "";
      rows.push(`<span style="color:#6b7280">${labelCategory}</span><span style="font-weight:500">${result.domesticTag}${batchSuffix}</span>`);
    } else if (batch) {
      rows.push(`<span style="color:#6b7280">${labelBatch}</span><span style="font-weight:500">${batch}</span>`);
    }
    if (nationalRankText) {
      rows.push(`<span style="color:#6b7280">${labelNationalRank}</span><span style="font-weight:500">${nationalRankText}</span>`);
    }
    if (result.qsRank) {
      rows.push(`<span style="color:#6b7280">${labelQsWorld}</span><span style="font-weight:500">#${result.qsRank}</span>`);
    }
    rows.push(`<span style="color:#6b7280">${labelCountryCN}</span><span>${country}</span>`);
  } else {
    if (result.qsRank) {
      rows.push(`<span style="color:#6b7280">${labelQsWorld}</span><span style="font-weight:500">#${result.qsRank}</span>`);
    }
    if (equivalent) {
      rows.push(`<span style="color:#6b7280">${labelEquivalent}</span><span style="font-weight:500;color:#1f2937">${equivalent.replace("相当于国内", "").trim()}</span>`);
    }
    rows.push(`<span style="color:#6b7280">${labelCountryForeign}</span><span>${country}</span>`);
  }

  const introBlock = intro
    ? `<div style="padding:10px 14px;border-top:1px solid #f3f4f6;background:#fafafa;font-size:13px;color:#4b5563;line-height:1.55;white-space:normal">${intro}</div>`
    : "";

  const lastUpdated = formatLastUpdatedAt(result.lastUpdatedAt);
  const updatedBlock = lastUpdated
    ? `<div style="padding:6px 14px;background:#fafafa;font-size:12px;color:#9ca3af;border-top:1px solid #f3f4f6">${escapeHtml(t("card.row.updatedAt"))}: ${lastUpdated}${result.sourceUrl ? ` · <a href="${result.sourceUrl}" target="_blank" rel="noopener" style="color:#9ca3af;text-decoration:underline">${escapeHtml(t("card.row.source"))}</a>` : ""}</div>`
    : "";

  const askButton = onAskAgent
    ? `<div style="padding:10px 14px;border-top:1px solid #f3f4f6;background:#fff"><button id="hr-uni-ask-btn" style="width:100%;padding:8px 14px;background:linear-gradient(135deg,#3b82f6,#1d4ed8);color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer;font-family:inherit">${escapeHtml(t("tooltip.askButton.default"))}</button></div>`
    : "";

  const alternativesBlock =
    alternatives && alternatives.length > 0
      ? `<div style="padding:10px 14px;border-top:1px solid #f3f4f6;background:#fafafa">
           <div style="font-size:12px;color:#9ca3af;margin-bottom:4px">${escapeHtml(t("tooltip.alternatives.label"))}</div>
           <div style="display:flex;flex-wrap:wrap;gap:6px">
             ${alternatives
               .map(
                 (alt, i) =>
                   `<button class="hr-uni-alt-btn" data-alt-idx="${i}" style="padding:4px 10px;background:#fff;border:1px solid #d1d5db;border-radius:4px;font-size:13px;cursor:pointer;color:#4b5563;font-family:inherit">${escapeHtml(alt.name)}</button>`,
               )
               .join("")}
           </div>
         </div>`
      : "";

  el.innerHTML = `
    <div style="display:flex">
      <div style="flex:1;min-width:0;overflow:hidden">
        <div id="hr-tooltip-header" style="background:#f9fafb;padding:10px 14px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #f3f4f6;cursor:move;user-select:none">
          <span style="background:${badge.color};color:#fff;padding:3px 12px;border-radius:6px;font-weight:700;font-size:14px;letter-spacing:0.3px;white-space:nowrap">${badge.label}</span>
          <span style="font-weight:600;font-size:15px">${escapeHtml(pickDisplayName(result))}</span>
        </div>
        <div style="padding:10px 14px;display:grid;grid-template-columns:auto 1fr;gap:5px 14px;font-size:14px;align-items:center">
          ${rows.join("\n      ")}
        </div>
        ${introBlock}
        ${alternativesBlock}
        ${updatedBlock}
        ${askButton}
      </div>
      ${buildTierBar(result)}
    </div>
  `;

  document.body.appendChild(el);
  adjustTooltipIntoViewport(el);

  // (#25) Drag support: header as drag handle
  const header = el.querySelector("#hr-tooltip-header") as HTMLElement;
  if (header) {
    makeDraggable(el, header);
  }

  // Wire up "深入分析" button
  if (onAskAgent) {
    const btn = el.querySelector("#hr-uni-ask-btn") as HTMLButtonElement;
    if (btn) {
      btn.addEventListener("mousedown", (e) => {
        e.stopPropagation();
      });
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.textContent = t("tooltip.askButton.opening");
        btn.style.opacity = "0.7";
        onAskAgent();
      });
    }
  }

  // Wire up alternatives buttons
  if (alternatives && alternatives.length > 0) {
    const altBtns = el.querySelectorAll<HTMLButtonElement>(".hr-uni-alt-btn");
    altBtns.forEach((btn) => {
      btn.addEventListener("mousedown", (e) => {
        e.stopPropagation();
      });
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(btn.dataset.altIdx);
        const alt = alternatives[idx];
        if (alt) alt.onClick();
      });
      btn.addEventListener("mouseenter", () => {
        btn.style.background = "#f3f4f6";
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.background = "#fff";
      });
    });
  }
}
