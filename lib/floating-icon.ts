/**
 * @file 划词 floating icon DOM 操作
 * @description 在选中文字旁边显示一个小圆形图标，点击触发回调
 */

import { calcIconPosition, ICON_SIZE, type Rect } from "./icon-pos";

const ICON_ID = "hr-uni-floating-icon";

export interface FloatingIconOptions {
  rect: Rect;
  onClick: () => void;
}

export function removeFloatingIcon() {
  document.getElementById(ICON_ID)?.remove();
}

export function showFloatingIcon({ rect, onClick }: FloatingIconOptions) {
  removeFloatingIcon();

  const viewport = {
    width: window.innerWidth,
    height: window.innerHeight,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  };

  const pos = calcIconPosition(rect, viewport);

  const el = document.createElement("div");
  el.id = ICON_ID;
  Object.assign(el.style, {
    position: "absolute",
    left: `${pos.x}px`,
    top: `${pos.y}px`,
    width: `${ICON_SIZE}px`,
    height: `${ICON_SIZE}px`,
    background: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
    color: "#fff",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: "700",
    fontFamily: "system-ui, -apple-system, sans-serif",
    cursor: "pointer",
    boxShadow: "0 2px 8px rgba(59,130,246,0.35), 0 1px 2px rgba(0,0,0,0.1)",
    zIndex: "2147483646",
    userSelect: "none",
    border: "2px solid #fff",
    transition: "transform 0.15s ease-out",
  });
  el.textContent = "HR";
  el.title = "查询院校信息（HR Lookup）";

  el.addEventListener("mouseenter", () => {
    el.style.transform = "scale(1.15)";
  });
  el.addEventListener("mouseleave", () => {
    el.style.transform = "scale(1)";
  });

  // mousedown to prevent selection clearing before click fires
  el.addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  el.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  });

  document.body.appendChild(el);
}
