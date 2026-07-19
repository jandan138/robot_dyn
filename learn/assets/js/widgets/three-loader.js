/* =========================================================================
   three-loader.js — Three.js 统一加载协议
   3D widget 在 init 内调 EBWThree.load().then(start)。
   全部 3D widget 共享同一个 pending promise；vendor 本地文件，
   失败/超时（3s）→ resolve(null)，widget 负责注入 2D 降级 DOM。
   ========================================================================= */
window.EBWThree = (function () {
  let pending = null;
  function load() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (pending) return pending;
    pending = new Promise((resolve) => {
      const done = (v) => resolve(v);
      const s = document.createElement("script");
      // 相对 learn/ 根定位 vendor：通过已加载的 content.js 路径推导
      const base = (document.body.dataset.root || "./");
      s.src = base + "assets/vendor/three.min.js";
      s.onload = () => done(window.THREE || null);
      s.onerror = () => done(null);
      document.head.appendChild(s);
      setTimeout(() => done(window.THREE || null), 3000);
    });
    return pending;
  }
  /* 降级 DOM：2D 静态占位 + 提示 */
  function fallback(rootEl, msg) {
    const d = window.EBW.el("div", { class: "callout note", style: "margin:0" },
      `<div class="c-h">3D 部件未加载</div><p>${msg || "Three.js 未能加载（assets/vendor/three.min.js）。本节核心内容不依赖 3D，可继续阅读。"}</p>`);
    rootEl.appendChild(d);
    return d;
  }
  return { load, fallback };
})();
