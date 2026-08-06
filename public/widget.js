/*
 * M.I.A. (Mom's Interactive Assistant) — embeddable chat widget
 * ------------------------------------------------------------------
 * INSTALL on any website (e.g. Shopify: Layout > theme.liquid, just
 * before </body>):
 *
 *   <script src="https://mia-test.naitiktiwari.in/widget.js"></script>
 *
 * Optional config (before the script tag):
 *
 *   <script>
 *     window.MIA_CONFIG = {
 *       host: "https://mia-test.naitiktiwari.in", // API host (auto-detected from script src)
 *       position: "right",                        // "right" | "left"
 *       greeting: "Hi! I am Mia. How can I help you today?",
 *       bubbleLabel: "Chat with Mia"
 *     };
 *   </script>
 *
 * Runtime API:
 *   window.MIA.open() / close() / toggle() / destroy()
 *
 * "Talk"/"Guidance" nav entry: put data-mia-open on any link/button and
 * it will open the widget (e.g. <a href="#" data-mia-open>Talk</a>).
 * Set CONFIG.autoOpen = true to open automatically on page load.
 *
 * No dependencies. Runs in a Shadow DOM so it can never collide with
 * the host site's CSS. Reuses the M.I.A. backend API (/api/mia/chat,
 * /api/mia/feedback). No chat history or PII is stored.
 */
(function () {
  "use strict";

  if (window.__MIA_WIDGET_LOADED__) return;
  window.__MIA_WIDGET_LOADED__ = true;

  var HOST = "";
  var CONFIG = window.MIA_CONFIG || {};
  var GREETING =
    CONFIG.greeting || "Hi! I am Mia. How can I help you today?";
  var POSITION = CONFIG.position === "left" ? "left" : "right";

  (function detectHost() {
    var scripts = document.getElementsByTagName("script");
    for (var i = scripts.length - 1; i >= 0; i--) {
      var src = scripts[i].src || "";
      var idx = src.indexOf("/widget.js");
      if (idx !== -1) {
        HOST = src.slice(0, idx);
        break;
      }
    }
    if (!HOST && CONFIG.host) HOST = CONFIG.host;
    if (!HOST) HOST = window.location.origin;
  })();

  var CATEGORIES = [
    { id: "general", label: "General Parenting", emoji: "🧸", description: "Everyday parenting questions" },
    { id: "sleep", label: "Sleep", emoji: "😴", description: "Baby & child sleep" },
    { id: "nutrition", label: "Nutrition", emoji: "🥕", description: "Feeding, weaning & nutrition" },
    { id: "something-else", label: "Something Else", emoji: "🌼", description: "Anything else" }
  ];

  var FACE_SVG =
    '<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="#FFF7F2"/><path d="M50 20c-13 0-23 9-23 21 0 8 4.7 15 11.8 18.4L36 69l11.5-7.3c.8.1 1.6.2 2.5.2 13 0 23-9 23-21S63 20 50 20z" fill="#E86A7E"/><circle cx="41" cy="44" r="4.5" fill="#FFF7F2"/><circle cx="59" cy="44" r="4.5" fill="#FFF7F2"/><path d="M42 55q8 7 16 0" stroke="#FFF7F2" stroke-width="4" stroke-linecap="round"/></svg>';

  var AVATAR_SVG =
    '<svg viewBox="0 0 100 100" class="mia-avatar-face" aria-hidden="true">' +
    '<defs><linearGradient id="mia-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFC9B6"/><stop offset="100%" stop-color="#F59B8A"/></linearGradient></defs>' +
    '<ellipse cx="50" cy="86" rx="26" ry="7" fill="#E86A7E" opacity="0.18"/>' +
    '<path d="M50 8 C30 8 16 22 16 42 C16 60 24 72 38 80 L50 88 L62 80 C76 72 84 60 84 42 C84 22 70 8 50 8 Z" fill="url(#mia-skin)"/>' +
    '<path d="M50 12 C38 12 30 16 25 24 C35 20 45 18 50 18 C55 18 65 20 75 24 C70 16 62 12 50 12 Z" fill="#8C5A45"/>' +
    '<ellipse cx="50" cy="30" rx="16" ry="5" fill="#8C5A45" opacity="0.9"/>' +
    '<circle cx="26" cy="62" r="7" fill="#F58F7C" opacity="0.55"/>' +
    '<circle cx="74" cy="62" r="7" fill="#F58F7C" opacity="0.55"/>' +
    '<ellipse class="mia-eye" cx="38" cy="52" rx="7" ry="8.5" fill="#4A2E2E"/>' +
    '<ellipse class="mia-eye" cx="62" cy="52" rx="7" ry="8.5" fill="#4A2E2E"/>' +
    '<circle cx="38" cy="52" r="2.6" fill="#FFF7F2"/><circle cx="62" cy="52" r="2.6" fill="#FFF7F2"/>' +
    '<path class="mia-mouth mia-mouth-idle" d="M40 70 Q50 78 60 70" stroke="#4A2E2E" stroke-width="3.5" stroke-linecap="round" fill="none"/>' +
    '<ellipse class="mia-mouth mia-mouth-speaking" cx="50" cy="72" rx="8" ry="5" fill="#4A2E2E" visibility="hidden"/>' +
    "</svg>";

  var ARROW_SVG =
    '<svg class="mia-label-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  var STYLE = [
    ":host{all:initial}",
    "*{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}",
    "[hidden]{display:none!important}",
    ".mia-wrap{position:fixed;bottom:24px;" + (POSITION === "left" ? "left:24px" : "right:24px") + ";z-index:2147483000}",

    /* ---------- Bubble (FAB) ---------- */
    ".mia-bubble{position:relative;width:64px;height:64px;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#F1788B,#D15268);box-shadow:0 12px 32px rgba(232,106,126,.45),0 2px 8px rgba(74,46,46,.14);transition:transform .2s ease,box-shadow .2s ease}",
    ".mia-bubble:hover{transform:translateY(-3px) scale(1.04);box-shadow:0 16px 40px rgba(232,106,126,.55),0 4px 10px rgba(74,46,46,.16)}",
    ".mia-bubble:active{transform:scale(.96)}",
    ".mia-bubble svg{width:32px;height:32px}",
    ".mia-bubble .mia-ping{position:absolute;inset:-2px;border-radius:50%;border:2px solid #E86A7E;animation:miaPing 2.8s ease-out infinite;pointer-events:none}",
    "@keyframes miaPing{0%{transform:scale(1);opacity:.6}100%{transform:scale(1.45);opacity:0}}",

    /* ---------- Panel ---------- */
    ".mia-panel{position:absolute;bottom:82px;" + (POSITION === "left" ? "left:0" : "right:0") + ";width:380px;max-width:calc(100vw - 24px);height:580px;max-height:calc(100dvh - 130px);border-radius:28px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 28px 80px rgba(74,46,46,.28),0 4px 16px rgba(74,46,46,.08);border:1px solid rgba(240,217,206,.7);background:linear-gradient(180deg,#FFF9F4,#FFF3EC);transform-origin:bottom " + (POSITION === "left" ? "left" : "right") + ";opacity:0;transform:scale(.86) translateY(16px) translateZ(0);pointer-events:none;transition:opacity .28s cubic-bezier(.22,1,.36,1),transform .28s cubic-bezier(.22,1,.36,1)}",
    ".mia-panel.mia-open{opacity:1;transform:none;pointer-events:auto}",
    ".mia-panel::before{content:'';position:absolute;inset:0;background:radial-gradient(120% 60% at 0% 0%,rgba(232,106,126,.12),transparent 55%),radial-gradient(120% 60% at 100% 100%,rgba(242,155,167,.14),transparent 55%);pointer-events:none}",

    /* ---------- Header ---------- */
    ".mia-header{position:relative;z-index:1;display:flex;align-items:center;gap:12px;padding:16px 16px 14px;background:linear-gradient(135deg,#E86A7E 0%,#EE7D90 45%,#F29BA7 100%);box-shadow:0 10px 28px rgba(216,82,104,.28)}",
    ".mia-avatar{position:relative;width:46px;height:46px;flex-shrink:0}",
    ".mia-avatar-face{width:46px;height:46px;overflow:visible;filter:drop-shadow(0 4px 10px rgba(74,46,46,.18))}",
    ".mia-header .mia-avatar.mia-idle .mia-avatar-face{animation:miaFloat 3.2s ease-in-out infinite}",
    "@keyframes miaFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}",
    ".mia-avatar.mia-idle .mia-eye{animation:miaBlink 4.2s infinite}",
    "@keyframes miaBlink{0%,88%,100%{transform:scaleY(1)}92%{transform:scaleY(.08)}}",
    ".mia-avatar.mia-speaking .mia-mouth-idle{visibility:hidden}",
    ".mia-avatar.mia-speaking .mia-mouth-speaking{visibility:visible;animation:miaTalk .35s ease-in-out infinite}",
    "@keyframes miaTalk{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.9)}}",
    ".mia-avatar.mia-thinking .mia-mouth-idle{visibility:hidden}",
    ".mia-avatar.mia-thinking .mia-mouth-speaking{visibility:visible;animation:miaPonder 1.4s ease-in-out infinite}",
    "@keyframes miaPonder{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.25)}}",
    ".mia-dot{position:absolute;bottom:-1px;right:-1px;width:13px;height:13px;border-radius:50%;background:#4ADE80;border:2.5px solid #fff;box-shadow:0 0 10px rgba(74,222,128,.6)}",
    ".mia-head-text{min-width:0;flex:1}",
    ".mia-title-row{display:flex;align-items:center;gap:8px}",
    ".mia-title{font-size:16px;font-weight:800;color:#fff;letter-spacing:-.01em;line-height:1.2}",
    ".mia-badge{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#fff;background:rgba(255,255,255,.24);border-radius:99px;padding:3px 9px;white-space:nowrap;backdrop-filter:blur(4px)}",
    ".mia-status{display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px;color:rgba(255,255,255,.92);font-weight:500}",
    ".mia-status .mia-status-dot{position:relative;width:8px;height:8px;flex-shrink:0;border-radius:50%;background:#4ADE80}",
    ".mia-status .mia-status-dot::after{content:'';position:absolute;inset:-3px;border-radius:50%;background:rgba(74,222,128,.5);animation:miaStatusPing 2.4s ease-out infinite}",
    ".mia-panel[data-mode=\"thinking\"] .mia-status-dot{background:#FBBF24}",
    ".mia-panel[data-mode=\"thinking\"] .mia-status-dot::after{background:rgba(251,191,36,.5)}",
    "@keyframes miaStatusPing{0%{transform:scale(.6);opacity:.7}100%{transform:scale(1.5);opacity:0}}",
    ".mia-close{margin-left:auto;width:32px;height:32px;border-radius:50%;border:none;background:rgba(255,255,255,.22);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s ease,transform .15s ease}",
    ".mia-close:hover{background:rgba(255,255,255,.36);transform:rotate(90deg)}",
    ".mia-close svg{width:13px;height:13px}",

    /* ---------- Messages ---------- */
    ".mia-body{position:relative;z-index:1;flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:12px;scrollbar-width:thin;scrollbar-color:#F0D9CE transparent}",
    ".mia-body::-webkit-scrollbar{width:6px}.mia-body::-webkit-scrollbar-thumb{background:#F0D9CE;border-radius:99px}",
    ".mia-row{display:flex;align-items:flex-end;gap:8px;animation:miaIn .3s cubic-bezier(.22,1,.36,1) both}",
    ".mia-panel[data-mode=\"speaking\"] .mia-row{animation:none}",
    "@keyframes miaIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}",
    ".mia-row.mia-user{flex-direction:row-reverse}",
    ".mia-bubble-msg{max-width:82%;padding:11px 15px;font-size:14px;line-height:1.55;white-space:pre-wrap;word-break:break-word;border-radius:20px}",
    ".mia-user .mia-bubble-msg{background:linear-gradient(135deg,#F1788B,#E05A70);color:#fff;border-bottom-right-radius:6px;box-shadow:0 8px 20px rgba(232,106,126,.32)}",
    ".mia-ai .mia-bubble-msg{background:#fff;color:#4A2E2E;border:1px solid #F3DFD6;border-bottom-left-radius:6px;box-shadow:0 4px 16px rgba(74,46,46,.07)}",
    ".mia-ai .mia-avatar{width:28px;height:28px}.mia-ai .mia-avatar-face{width:28px;height:28px;filter:drop-shadow(0 2px 6px rgba(74,46,46,.14))}",
    ".mia-caret{display:inline-block;width:2px;height:14px;margin-left:1px;vertical-align:-2px;background:#E86A7E;animation:miaCaret .8s ease-in-out infinite}",
    "@keyframes miaCaret{0%,100%{opacity:1}50%{opacity:.2}}",

    /* ---------- Avatar indicators ---------- */
    ".mia-think-dots{position:absolute;top:-10px;left:50%;transform:translateX(-50%);display:flex;gap:3px}",
    ".mia-think-dots span{width:6px;height:6px;border-radius:50%;background:#E86A7E;opacity:.5;animation:miaDot .8s ease-in-out infinite}",
    ".mia-think-dots span:nth-child(2){animation-delay:.18s}",
    ".mia-think-dots span:nth-child(3){animation-delay:.36s}",
    "@keyframes miaDot{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-5px);opacity:1}}",
    ".mia-waves{position:absolute;top:16px;" + (POSITION === "left" ? "right:-18px" : "left:-18px") + ";display:flex;align-items:flex-end;gap:3px}",
    ".mia-waves i{display:block;width:4px;border-radius:99px;background:#E86A7E;animation:miaWave .9s ease-in-out infinite}",
    ".mia-waves i:nth-child(1){height:10px}.mia-waves i:nth-child(2){height:14px;animation-delay:.12s}.mia-waves i:nth-child(3){height:10px;animation-delay:.24s}.mia-waves i:nth-child(4){height:16px;animation-delay:.36s}",
    "@keyframes miaWave{0%,100%{transform:scaleY(.4)}50%{transform:scaleY(1.2)}}",

    /* ---------- Category picker ---------- */
    ".mia-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
    ".mia-pick-title{font-size:13px;font-weight:700;color:#4A2E2E;padding:0 2px;grid-column:1/-1}",
    ".mia-pick-btn{display:flex;flex-direction:column;align-items:flex-start;gap:7px;text-align:left;padding:13px;border-radius:20px;border:1px solid #F3DFD6;background:#fff;cursor:pointer;box-shadow:0 6px 18px rgba(74,46,46,.07);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}",
    ".mia-pick-btn:hover{border-color:#E86A7E;box-shadow:0 12px 26px rgba(232,106,126,.18);transform:translateY(-3px)}",
    ".mia-pick-btn:active{transform:scale(.97)}",
    ".mia-emoji{display:flex;align-items:center;justify-content:center;width:40px;height:40px;font-size:20px;border-radius:13px;background:linear-gradient(135deg,#FFF0EA,#FFE3D8);transition:transform .18s ease}",
    ".mia-pick-btn:hover .mia-emoji{transform:scale(1.1) rotate(-6deg)}",
    ".mia-label{font-size:13px;font-weight:700;color:#4A2E2E;display:flex;align-items:center;gap:4px}",
    ".mia-label-arrow{width:12px;height:12px;color:#E86A7E;opacity:0;transform:translateX(-4px);transition:all .18s ease}",
    ".mia-pick-btn:hover .mia-label-arrow{opacity:1;transform:none}",
    ".mia-desc{font-size:11px;color:#8A6A5F;line-height:1.35}",
    ".mia-chip{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;padding:5px 12px;border-radius:99px;border:1px solid rgba(232,106,126,.3);background:rgba(255,255,255,.95);font-size:12px;font-weight:600;color:#4A2E2E;box-shadow:0 4px 12px rgba(74,46,46,.08)}",

    /* ---------- Feedback ---------- */
    ".mia-feedback{display:flex;align-items:center;gap:8px;padding:2px 2px 2px 40px;font-size:12px;color:#8A6A5F}",
    ".mia-feedback .mia-fb-pill{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.85);border:1px solid #F3DFD6;border-radius:99px;padding:4px 10px 4px 14px;box-shadow:0 4px 12px rgba(74,46,46,.06)}",
    ".mia-feedback button{width:28px;height:28px;border-radius:50%;border:none;background:#FFF0EA;color:#D15268;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;transition:transform .15s ease,background .15s ease}",
    ".mia-feedback button:hover{transform:scale(1.12);background:#E86A7E}",
    ".mia-feedback .mia-thanks{color:#4A2E2E;font-weight:500}",

    /* ---------- Composer ---------- */
    ".mia-composer{position:relative;z-index:1;display:flex;align-items:flex-end;gap:8px;padding:10px 14px 4px;background:linear-gradient(180deg,rgba(255,249,244,0),#FFF9F4 45%)}",
    ".mia-composer.mia-hidden{display:none}",
    ".mia-input-wrap{flex:1;display:flex;flex-direction:column;background:rgba(255,255,255,.95);border:1px solid #F0D9CE;border-radius:22px;padding:4px;box-shadow:0 10px 30px rgba(74,46,46,.1);transition:border-color .15s ease,box-shadow .15s ease}",
    ".mia-input-wrap:focus-within{border-color:rgba(232,106,126,.6);box-shadow:0 10px 30px rgba(232,106,126,.16),0 0 0 3px rgba(232,106,126,.14)}",
    ".mia-input{flex:1;max-height:120px;min-height:38px;resize:none;border:none;background:transparent;padding:8px 12px;font-size:14px;color:#4A2E2E;outline:none;font-family:inherit}",
    ".mia-input::placeholder{color:#B99B8F}",
    ".mia-ctx-row{display:flex;align-items:center;gap:6px;padding:6px 8px 0}",
    ".mia-ctx-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 8px 4px 11px;border-radius:99px;background:#FFF0EA;border:1px solid rgba(232,106,126,.35);font-size:12px;font-weight:600;color:#4A2E2E;animation:miaChipIn .3s cubic-bezier(.22,1,.36,1) both}",
    ".mia-ctx-clear{width:16px;height:16px;border:none;border-radius:50%;background:rgba(232,106,126,.18);color:#C75A6B;cursor:pointer;font-size:11px;line-height:1;display:flex;align-items:center;justify-content:center;transition:background .15s ease}",
    ".mia-ctx-clear:hover{background:rgba(232,106,126,.35)}",
    "@keyframes miaChipIn{from{opacity:0;transform:translateY(6px) scale(.9)}to{opacity:1;transform:none}}",
    ".mia-btn{width:38px;height:38px;flex-shrink:0;border-radius:14px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s ease,transform .15s ease,opacity .15s ease}",
    ".mia-btn:disabled{cursor:not-allowed;opacity:.4}",
    ".mia-mic{background:#FFF0EA;color:#C75A6B}.mia-mic:hover{background:#FFE3D8}.mia-mic.mia-on{background:#E86A7E;color:#fff}",
    ".mia-send{background:linear-gradient(135deg,#F1788B,#D15268);color:#fff;box-shadow:0 6px 14px rgba(232,106,126,.35)}",
    ".mia-send:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 8px 20px rgba(232,106,126,.45)}",
    ".mia-send:active:not(:disabled){transform:scale(.94)}",
    ".mia-note{position:relative;z-index:1;font-size:10px;color:#B99B8F;text-align:center;padding:6px 16px 10px}",

    "@media (max-width:480px){.mia-wrap{bottom:0;" + (POSITION === "left" ? "left:0" : "right:0") + "}.mia-bubble{margin-bottom:20px;margin-right:20px}.mia-panel{position:fixed;bottom:0;" + (POSITION === "left" ? "left:0" : "right:0") + ";width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;border-radius:0;border:none;transform-origin:bottom}.mia-panel.mia-open ~ .mia-bubble{display:none}.mia-composer{border-top:1px solid rgba(240,217,206,.6)}}",
    "@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}"
  ].join("");

  function el(tag, attrs, html) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  var root = document.createElement("div");
  root.id = "mia-widget-root";
  var shadow = root.attachShadow({ mode: "open" });

  shadow.appendChild(el("style", null, STYLE));

  var wrap = el("div", { class: "mia-wrap" });
  var bubble = el("button", {
    class: "mia-bubble",
    type: "button",
    "aria-label": CONFIG.bubbleLabel || "Chat with Mia",
    "aria-expanded": "false",
  }, '<span class="mia-ping"></span>' + FACE_SVG);

  var panel = el(
    "div",
    { class: "mia-panel", role: "dialog", "aria-label": "M.I.A. chat", "data-mode": "idle" },
    [
      '<div class="mia-header">',
      '<div class="mia-avatar mia-idle" data-state="idle">' + AVATAR_SVG +
        '<span class="mia-dot"></span>' +
        '<div class="mia-think-dots" hidden><span></span><span></span><span></span></div>' +
        '<div class="mia-waves" hidden><i></i><i></i><i></i><i></i></div>' +
      "</div>",
      '<div class="mia-head-text"><div class="mia-title-row"><div class="mia-title">Mia</div><div class="mia-badge">Mom&apos;s Assistant</div></div><div class="mia-status"><span class="mia-status-dot"></span><span data-status-text>Online — here to help</span></div></div>',
      '<button class="mia-close" type="button" aria-label="Close chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>',
      "</div>",
      '<div class="mia-body"></div>',
      '<div class="mia-composer">',
      '<div class="mia-input-wrap">',
      '<div class="mia-ctx-row" hidden><div class="mia-ctx-chip" data-ctx-chip></div></div>',
      '<textarea class="mia-input" rows="1" placeholder="Ask Mia anything about parenting..."></textarea></div>',
      '<button class="mia-btn mia-mic" type="button" aria-label="Voice input" title="Voice input"></button>',
      '<button class="mia-btn mia-send" type="button" aria-label="Send message" disabled></button>',
      "</div>",
      '<div class="mia-note">M.I.A. gives general parenting guidance — never replaces professional medical advice.</div>',
    ].join("")
  );

  wrap.appendChild(panel);
  wrap.appendChild(bubble);
  shadow.appendChild(wrap);
  (document.body || document.documentElement).appendChild(root);

  var bodyEl = panel.querySelector(".mia-body");
  var composerEl = panel.querySelector(".mia-composer");
  var inputEl = panel.querySelector(".mia-input");
  var micEl = panel.querySelector(".mia-mic");
  var sendEl = panel.querySelector(".mia-send");
  var ctxRowEl = panel.querySelector(".mia-ctx-row");
  var ctxChipEl = panel.querySelector("[data-ctx-chip]");
  var avatarEl = panel.querySelector(".mia-avatar");
  var statusTextEl = panel.querySelector("[data-status-text]");
  var closeEl = panel.querySelector(".mia-close");

  var SEND_ICON =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3.4 20.4 22 12 3.4 3.6 3.39 10.2 15 12 3.4 13.8Z"/></svg>';
  var MIC_ICON =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z"/><path d="M19 11a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.92V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.08A7 7 0 0 0 19 11Z"/></svg>';
  sendEl.innerHTML = SEND_ICON;
  micEl.innerHTML = MIC_ICON;

  var SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition || null;
  if (!SpeechRecognition) micEl.style.display = "none";

  var state = {
    open: false,
    step: "category",
    category: null,
    messages: [{ role: "assistant", content: GREETING }],
    busy: false,
    streaming: false,
  };

  var abortController = null;
  var scrollQueued = false;

  function scrollDown() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () {
      scrollQueued = false;
      bodyEl.scrollTop = bodyEl.scrollHeight;
    });
  }

  function setAvatar(mode) {
    avatarEl.className = "mia-avatar mia-" + mode;
    avatarEl.setAttribute("data-state", mode);
    panel.setAttribute("data-mode", mode);
    avatarEl.querySelector(".mia-think-dots").hidden = mode !== "thinking";
    avatarEl.querySelector(".mia-waves").hidden = mode !== "speaking";
    statusTextEl.textContent =
      mode === "thinking"
        ? "Thinking…"
        : mode === "speaking"
          ? "Speaking…"
          : "Online — here to help";
  }

  function renderMessages() {
    var msgs = state.messages;
    var lastAI = null;
    var lastUser = -1;
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (lastUser === -1 && msgs[i].role === "user") lastUser = i;
      if (lastAI === null && msgs[i].role === "assistant") lastAI = i;
      if (lastAI !== null && lastUser !== -1) break;
    }
    var out = "";
    msgs.forEach(function (msg, i) {
      if (msg.role === "user") {
        out += '<div class="mia-row mia-user"><div class="mia-bubble-msg">' +
          escapeHtml(msg.content) + "</div></div>";
      } else {
        out += '<div class="mia-row mia-ai"><div class="mia-avatar mia-idle">' +
          AVATAR_SVG + "</div><div class=\"mia-bubble-msg\">" +
          escapeHtml(msg.content) + (state.streaming && i === msgs.length - 1 ? '<span class="mia-caret"></span>' : "") +
          "</div></div>";
        if (i === lastAI && lastUser !== -1 && !state.streaming && !state.busy) {
          out +=
            '<div class="mia-feedback">' +
            '<div class="mia-fb-pill">' +
            "<span>Was this helpful?</span>" +
            '<button type="button" data-rating="up" aria-label="Helpful">👍</button>' +
            '<button type="button" data-rating="down" aria-label="Not helpful">👎</button>' +
            "</div></div>";
        }
      }
    });

    if (state.step === "category") {
      out += '<div class="mia-pick"><div class="mia-pick-title">💬 What would you like to talk about?</div>';
      CATEGORIES.forEach(function (cat) {
        out +=
          '<button type="button" class="mia-pick-btn" data-category="' + cat.id + '">' +
          '<span class="mia-emoji">' + cat.emoji + "</span>" +
          '<span class="mia-label">' + cat.label + ARROW_SVG + "</span>" +
          '<span class="mia-desc">' + cat.description + "</span>" +
          "</button>";
      });
      out += "</div>";
    } else if (state.category) {
      var cat = CATEGORIES.filter(function (c) { return c.id === state.category; })[0];
      if (cat) {
        out +=
          '<div class="mia-chip">' + cat.emoji + " " + cat.label + "</div>";
      }
    }

    bodyEl.innerHTML = out;
    scrollDown();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderComposer() {
    composerEl.classList.toggle("mia-hidden", state.step === "category");
    var hasCat = !!state.category;
    ctxRowEl.hidden = !hasCat;
    if (hasCat) {
      var cat = CATEGORIES.filter(function (c) { return c.id === state.category; })[0];
      ctxChipEl.innerHTML =
        "<span>" + (cat ? cat.emoji + " " + cat.label : state.category) + "</span>" +
        '<button type="button" class="mia-ctx-clear" aria-label="Clear category">✕</button>';
    }
    var canSend = inputEl.value.trim().length > 0 && !state.busy;
    sendEl.disabled = !canSend;
    var placeholder =
      state.category
        ? "Ask about " + categoryLabel(state.category).toLowerCase() + "..."
        : "Ask Mia anything about parenting...";
    if (inputEl.placeholder !== placeholder) inputEl.placeholder = placeholder;
  }

  function categoryLabel(id) {
    var cat = CATEGORIES.filter(function (c) { return c.id === id; })[0];
    return cat ? cat.label : "parenting";
  }

  function send(text) {
    if (!text.trim() || state.busy) return;

    var category = state.category || "general";
    state.messages.push({ role: "user", content: text });
    state.streaming = true;
    state.busy = true;
    setAvatar("thinking");
    renderMessages();
    inputEl.value = "";
    inputEl.style.height = "";
    renderComposer();

    abortController = new AbortController();

    fetch(HOST + "/api/mia/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: category,
        message: text,
        history: state.messages.slice(0, -1),
      }),
      signal: abortController.signal,
    })
      .then(function (res) {
        var contentType = res.headers.get("content-type") || "";
        if (contentType.indexOf("text/plain") === -1) {
          return res.json().then(function (data) {
            state.messages.push({
              role: "assistant",
              content:
                (data && (data.refusal || data.error)) ||
                "Sorry — something went wrong on my end. Could you try again?",
            });
            state.streaming = false;
          });
        }
        if (!res.body) {
          state.messages.push({
            role: "assistant",
            content: "Sorry — I couldn't read my reply. Could you try again?",
          });
          state.streaming = false;
          return;
        }

        state.messages.push({ role: "assistant", content: "" });

        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var text = "";

        function pump(result) {
          if (result.done) {
            if (!text.trim()) {
              state.messages.pop();
            } else {
              state.messages[state.messages.length - 1].content = text.trim();
            }
            state.streaming = false;
            return;
          }
          text += decoder.decode(result.value, { stream: true });
          state.messages[state.messages.length - 1].content = text;
          setAvatar("speaking");
          renderMessages();
          return reader.read().then(pump);
        }

        return reader.read().then(pump);
      })
      .catch(function (err) {
        if (err && err.name === "AbortError") return;
        state.messages.push({
          role: "assistant",
          content: "Sorry — I hit a snag. Could you ask me that again?",
        });
        state.streaming = false;
      })
      .finally(function () {
        state.busy = false;
        setAvatar("idle");
        abortController = null;
        renderMessages();
      });
  }

  function sendFeedback(rating) {
    fetch(HOST + "/api/mia/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating: rating, category: state.category }),
    }).catch(function () {});
  }

  function setOpen(open) {
    state.open = open;
    panel.classList.toggle("mia-open", open);
    bubble.setAttribute("aria-expanded", String(open));
    if (open) {
      inputEl.focus();
      scrollDown();
    }
  }

  function toggle() {
    setOpen(!state.open);
  }

  bubble.addEventListener("click", toggle);
  closeEl.addEventListener("click", function () {
    setOpen(false);
  });

  sendEl.addEventListener("click", function () {
    send(inputEl.value);
  });

  inputEl.addEventListener("input", function () {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + "px";
    renderComposer();
  });

  inputEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(inputEl.value);
    }
  });

  bodyEl.addEventListener("click", function (e) {
    var pickBtn = e.target.closest("[data-category]");
    if (pickBtn && !state.busy) {
      state.category = pickBtn.getAttribute("data-category");
      state.step = "chat";
      renderMessages();
      renderComposer();
      inputEl.focus();
      return;
    }
    var ratingBtn = e.target.closest("[data-rating]");
    if (ratingBtn) {
      var rating = ratingBtn.getAttribute("data-rating");
      ratingBtn.closest(".mia-feedback").innerHTML =
        '<span class="mia-thanks">' +
        (rating === "up"
          ? "Yay! Thank you — this helps Mia get better for you. 💛"
          : "Thank you for the feedback — I'll pass it along.") +
        "</span>";
      sendFeedback(rating);
    }
  });

  composerEl.addEventListener("click", function (e) {
    if (e.target.closest(".mia-ctx-clear")) {
      state.category = null;
      state.step = "category";
      renderMessages();
      renderComposer();
    }
  });

  var listening = false;
  var recognition = null;
  micEl.addEventListener("click", function () {
    if (!SpeechRecognition) return;
    if (listening) {
      recognition.stop();
      listening = false;
      micEl.classList.remove("mia-on");
      return;
    }
    recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = function (event) {
      var text = "";
      for (var i = event.resultIndex; i < event.results.length; i++) {
        text += event.results[i][0].transcript;
      }
      if (text) inputEl.value = (inputEl.value + " " + text).trim();
      renderComposer();
    };
    recognition.onend = function () {
      listening = false;
      micEl.classList.remove("mia-on");
    };
    recognition.onerror = function () {
      listening = false;
      micEl.classList.remove("mia-on");
    };
    listening = true;
    micEl.classList.add("mia-on");
    recognition.start();
  });

  window.MIA = {
    open: function () { setOpen(true); },
    close: function () { setOpen(false); },
    toggle: toggle,
    destroy: function () {
      if (abortController) abortController.abort();
      root.remove();
      window.__MIA_WIDGET_LOADED__ = false;
      delete window.MIA;
    },
  };

  setAvatar("idle");
  renderMessages();
  renderComposer();

  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-mia-open]") : null;
    if (t) setOpen(true);
  });

  if (CONFIG.autoOpen) setOpen(true);
})();
