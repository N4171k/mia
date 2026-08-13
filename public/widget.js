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
 *       greeting: "Hi! I'm Mia. What's on your mind today?",
 *       bubbleLabel: "Chat with Mia",
 *       locale: "en-US",                          // voice input locale
 *       autoOpen: false
 *     };
 *   </script>
 *
 * Runtime API:
 *   window.MIA.open() / close() / toggle() / reset() / destroy()
 *
 * "Talk"/"Guidance" nav entry: put data-mia-open on any link/button and
 * it will open the widget (e.g. <a href="#" data-mia-open>Talk</a>).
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
  var GREETING = CONFIG.greeting || "Hi! I'm Mia — your parenting companion. I can help with infant myths vs facts, nutrition & feeding guidance, and everyday caretaking tips. What's on your mind today?";
  var POSITION = CONFIG.position === "left" ? "left" : "right";
  var LOCALE = CONFIG.locale || "en-US";
  var MAX_LEN = CONFIG.maxLength || 1200;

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

  var CATEGORIES = CONFIG.categories || [
    { id: "myths", label: "Infant Myths vs Facts", emoji: "🤫" },
    { id: "nutrition", label: "Basic Nutrition & Feeding", emoji: "🥣" },
    { id: "caretaking", label: "Everyday Caretaking Tips", emoji: "🛁" },
  ];

  var AVATAR_SRC = HOST + "/avatar.png";

  /* ============================ ICONS ============================ */
  var ICON = {
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    send:
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M3.4 20.4 22 12 3.4 3.6 3.39 10.2 15 12 3.4 13.8Z"/></svg>',
    mic:
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z"/><path d="M19 11a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.92V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.08A7 7 0 0 0 19 11Z"/></svg>',
    stop:
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    retry:
      '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5"/></svg>',
    reset:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 2.64-6.36M3 4v5h5"/></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  };

  /* ============================ TOKENS ============================ */
  var TOKENS = [
    ":host{",
    "--mia-primary: #0F172A;",
    "--mia-primary-hover: #334155;",
    "--mia-surface: #FFFFFF;",
    "--mia-bg: #F8FAFC;",
    "--mia-border: #E2E8F0;",
    "--mia-text: #0F172A;",
    "--mia-text-soft: #64748B;",
    "--mia-radius-lg: 16px; --mia-radius-md: 12px; --mia-radius-sm: 8px;",
    "--mia-shadow: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05);",
    "all:initial;",
    "}"
  ].join("");

  /* ============================ STYLES ============================ */
  var STYLE =
    TOKENS +
    [
      "*{box-sizing:border-box;margin:0;padding:0;font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif}",
      "[hidden]{display:none!important}",
      "button{font:inherit;color:inherit;cursor:pointer}",
      "button:focus-visible,textarea:focus-visible,a:focus-visible{outline:2px solid var(--mia-primary);outline-offset:2px}",

      ".mia-wrap{position:fixed;bottom:24px;" + (POSITION === "left" ? "left:24px" : "right:24px") + ";z-index:2147483000}",

      /* ---------- Launcher ---------- */
      ".mia-bubble{position:relative;width:56px;height:56px;border-radius:50%;border:none;background:var(--mia-primary);color:var(--mia-surface);box-shadow:var(--mia-shadow);transition:transform 0.2s ease, box-shadow 0.2s ease}",
      ".mia-bubble:hover{transform:translateY(-2px);box-shadow:0 20px 25px -5px rgba(0,0,0,0.15)}",
      ".mia-bubble:active{transform:scale(0.95)}",
      ".mia-bubble-inner{width:28px;height:28px;object-fit:contain;display:block;border-radius:50%;margin:auto}",
      ".mia-bubble-fallback{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.2);font-weight:600;font-size:14px;margin:auto}",
      ".mia-badge-dot{position:absolute;top:0;" + (POSITION === "left" ? "right:0" : "left:0") + ";width:12px;height:12px;border-radius:50%;background:#EF4444;border:2px solid var(--mia-surface);opacity:0;transform:scale(0);transition:all 0.2s ease}",
      ".mia-wrap[data-unread] .mia-badge-dot{opacity:1;transform:scale(1)}",

      /* ---------- Panel ---------- */
      ".mia-panel{position:absolute;bottom:0;" + (POSITION === "left" ? "left:0" : "right:0") + ";width:380px;max-width:calc(100vw - 32px);height:600px;max-height:calc(100dvh - 100px);border-radius:var(--mia-radius-lg);overflow:hidden;display:flex;flex-direction:column;box-shadow:var(--mia-shadow);border:1px solid var(--mia-border);background:var(--mia-surface);transform-origin:bottom " + (POSITION === "left" ? "left" : "right") + ";opacity:0;transform:scale(0.95) translateY(10px);pointer-events:none;transition:all 0.2s cubic-bezier(0.16,1,0.3,1);visibility:hidden}",
      ".mia-panel.mia-open{opacity:1;transform:none;pointer-events:auto;visibility:visible}",

      /* ---------- Header ---------- */
      ".mia-header{display:flex;align-items:center;gap:12px;padding:16px;background:var(--mia-surface);border-bottom:1px solid var(--mia-border);flex-shrink:0}",
      ".mia-avatar{width:36px;height:36px;border-radius:50%;overflow:hidden;background:var(--mia-bg);display:flex;align-items:center;justify-content:center}",
      ".mia-avatar img{width:100%;height:100%;object-fit:cover}",
      ".mia-avatar .mia-avatar-fallback{font-weight:600;color:var(--mia-text-soft)}",
      ".mia-head-text{flex:1}",
      ".mia-title{font-size:15px;font-weight:600;color:var(--mia-text)}",
      ".mia-status{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mia-text-soft)}",
      ".mia-status-dot{width:8px;height:8px;border-radius:50%;background:#10B981}",
      ".mia-panel[data-mode=\"thinking\"] .mia-status-dot{background:#F59E0B;animation:miaPulse 1s infinite}",
      "@keyframes miaPulse{0%,100%{opacity:.4}50%{opacity:1}}",
      ".mia-header-actions{display:flex;gap:4px}",
      ".mia-header-btn{width:32px;height:32px;border-radius:var(--mia-radius-sm);border:none;background:transparent;color:var(--mia-text-soft);display:flex;align-items:center;justify-content:center;transition:background 0.15s ease}",
      ".mia-header-btn:hover{background:var(--mia-bg);color:var(--mia-text)}",

      /* ---------- Messages ---------- */
      ".mia-body{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;background:var(--mia-bg)}",
      ".mia-row{display:flex;align-items:flex-end;gap:8px;animation:miaIn 0.2s ease-out both}",
      "@keyframes miaIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}",
      ".mia-row.mia-user{flex-direction:row-reverse}",
      ".mia-msg{max-width:85%;padding:10px 14px;font-size:14px;line-height:1.5;border-radius:var(--mia-radius-md)}",
      ".mia-user .mia-msg{background:var(--mia-primary);color:var(--mia-surface);border-bottom-right-radius:4px}",
      ".mia-ai .mia-msg{background:var(--mia-surface);color:var(--mia-text);border:1px solid var(--mia-border);border-bottom-left-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,0.02)}",
      ".mia-ai .mia-msg.mia-refusal{background:#FFF7ED;border-color:#FED7AA;color:#9A3412}",
      ".mia-ai .mia-msg.mia-refusal.mia-refusal-emergency{background:#FEF2F2;border-color:#FECACA;color:#991B1B}",
      ".mia-ai .mia-avatar{width:28px;height:28px;margin-bottom:2px}",
      ".mia-skeleton{display:flex;gap:4px;padding:4px 0}",
      ".mia-skeleton-dot{width:6px;height:6px;border-radius:50%;background:var(--mia-border);animation:miaBounce 1.4s infinite ease-in-out both}",
      ".mia-skeleton-dot:nth-child(1){animation-delay:-0.32s}.mia-skeleton-dot:nth-child(2){animation-delay:-0.16s}",
      "@keyframes miaBounce{0%,80%,100%{transform:scale(0)}40%{transform:scale(1)}}",

      /* ---------- Error row ---------- */
      ".mia-error-row{display:flex;align-items:center;gap:8px;padding:2px 2px 2px 35px}",
      ".mia-error-text{font-size:12px;color:var(--mia-text-soft)}",
      ".mia-retry-btn{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:var(--mia-primary);background:var(--mia-bg);border:none;border-radius:99px;padding:5px 11px;cursor:pointer;transition:background 0.15s ease}",
      ".mia-retry-btn:hover{background:var(--mia-border)}",

      /* ---------- Feedback ---------- */
      ".mia-feedback{display:flex;align-items:center;gap:8px;padding:1px 2px 1px 35px;font-size:12px;color:var(--mia-text-soft);flex-wrap:wrap}",
      ".mia-fb-pill{display:flex;align-items:center;gap:3px;background:var(--mia-surface);border:1px solid var(--mia-border);border-radius:99px;padding:4px 4px 4px 12px}",
      ".mia-fb-pill button{width:25px;height:25px;border-radius:50%;border:none;background:transparent;cursor:pointer;font-size:12.5px;display:flex;align-items:center;justify-content:center;transition:background 0.15s ease}",
      ".mia-fb-pill button:hover{background:var(--mia-bg)}",
      ".mia-thanks{color:var(--mia-text);font-weight:500}",
      ".mia-fb-note{display:flex;gap:6px;align-items:center;width:100%;margin-top:2px}",
      ".mia-fb-note input{flex:1;font-size:12px;border:1px solid var(--mia-border);border-radius:99px;padding:6px 12px;background:var(--mia-surface);color:var(--mia-text)}",
      ".mia-fb-note button{font-size:12px;font-weight:600;color:var(--mia-surface);background:var(--mia-primary);border:none;border-radius:99px;padding:6px 12px;cursor:pointer;flex-shrink:0}",

      /* ---------- Suggestion strip (was a blocking gate; now optional) ---------- */
      ".mia-suggest{display:flex;flex-direction:column;gap:8px;padding:2px 2px 4px}",
      ".mia-suggest-title{font-size:11.5px;font-weight:600;color:var(--mia-text-soft);text-transform:uppercase;letter-spacing:.05em;padding:0 2px}",
      ".mia-suggest-row{display:flex;flex-wrap:wrap;gap:8px}",
      ".mia-chip-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:99px;border:1px solid var(--mia-border);background:var(--mia-surface);cursor:pointer;font-size:12.5px;font-weight:600;color:var(--mia-text);transition:border-color 0.15s ease, background 0.15s ease}",
      ".mia-chip-btn:hover{border-color:var(--mia-primary);background:var(--mia-bg)}",
      ".mia-chip-btn .mia-chip-emoji{font-size:14px}",

      ".mia-active-chip{display:inline-flex;align-items:center;gap:7px;align-self:flex-start;padding:5px 6px 5px 13px;border-radius:99px;border:1px solid var(--mia-border);background:var(--mia-surface);font-size:11.5px;font-weight:600;color:var(--mia-text)}",
      ".mia-active-chip button{width:19px;height:19px;border-radius:50%;border:none;background:var(--mia-bg);color:var(--mia-primary);cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center}",

      /* ---------- Composer ---------- */
      ".mia-composer{display:flex;flex-direction:column;gap:12px;padding:12px 16px;background:var(--mia-surface);border-top:1px solid var(--mia-border)}",

      /* ---------- Product Cards ---------- */
      ".mia-product-card{margin:4px 0;border-radius:var(--mia-radius-sm);border:1px solid var(--mia-border);background:var(--mia-surface);overflow:hidden}",
      ".mia-product-link{display:block;text-decoration:none;color:inherit;padding:12px 14px;transition:background 0.15s ease}",
      ".mia-product-link:hover{background:var(--mia-bg)}",
      ".mia-product-content{display:flex;align-items:center;gap:10px}",
      ".mia-product-icon{font-size:18px}",
      ".mia-product-text{flex:1;font-weight:600;color:var(--mia-text);font-size:13.5px}",
      ".mia-product-arrow{color:var(--mia-primary);font-weight:700;font-size:16px}",
      ".mia-link{color:var(--mia-primary);text-decoration:underline;word-break:break-all}",
      ".mia-input-row{display:flex;align-items:flex-end;gap:8px;width:100%}",
      ".mia-input-wrap{flex:1;display:flex;flex-direction:column;background:var(--mia-bg);border:1px solid var(--mia-border);border-radius:var(--mia-radius-md);padding:2px;transition:border-color 0.15s ease}",
      ".mia-input-wrap:focus-within{border-color:var(--mia-primary);background:var(--mia-surface)}",
      ".mia-input{flex:1;min-height:36px;max-height:120px;resize:none;border:none;background:transparent;padding:8px 12px;font-size:14px;color:var(--mia-text);outline:none;line-height:1.4;overflow:hidden;scrollbar-width:none;white-space:nowrap;text-overflow:ellipsis}",
      ".mia-input::-webkit-scrollbar{display:none}",
      ".mia-input::placeholder{color:var(--mia-text-soft)}",
      ".mia-input:disabled{opacity:.6}",
      ".mia-btn{width:36px;height:36px;border-radius:var(--mia-radius-sm);border:none;display:flex;align-items:center;justify-content:center;transition:all 0.15s ease}",
      ".mia-btn:disabled{opacity:0.5;cursor:not-allowed}",
      ".mia-mic{background:transparent;color:var(--mia-text-soft)}.mia-mic:hover:not(:disabled){background:var(--mia-border)}.mia-mic.mia-on{color:#EF4444}",
      ".mia-send{background:var(--mia-primary);color:var(--mia-surface)}",
      ".mia-send:hover:not(:disabled){background:var(--mia-primary-hover)}",
      ".mia-send.mia-stop{background:var(--mia-text)}",
      ".mia-spinner{width:15px;height:15px;border-radius:50%;border:2px solid rgba(15,23,42,0.25);border-top-color:var(--mia-primary);animation:miaSpin 0.7s linear infinite}",
      "@keyframes miaSpin{to{transform:rotate(360deg)}}",
      ".mia-disclaimer-banner{padding:8px 12px;background:var(--mia-bg);border-radius:var(--mia-radius-sm);font-size:12px;color:var(--mia-text-soft);text-align:center}" +
       ".mia-meta-row{display:flex;align-items:center;justify-content:space-between;padding:0 3px}",
      ".mia-counter{font-size:10.5px;color:var(--mia-text-soft)}",
      ".mia-counter.mia-counter-warn{color:#EF4444;font-weight:600}",
      ".mia-note{font-size:10px;color:var(--mia-text-soft)}",

      /* ---------- Mobile ---------- */
      "@media (max-width:480px){",
      ".mia-wrap{bottom:0;" + (POSITION === "left" ? "left:0" : "right:0") + ";width:100%}",
      ".mia-bubble{margin:0 16px 16px auto}",
      ".mia-panel{position:fixed;bottom:0;left:0;width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;border-radius:0;border:none;transform:translateY(20px)}",
      "}",
      /* Bubble hides while the panel is open — state-driven, not nested
         inside the mobile breakpoint, so it works at every width. */
      ".mia-panel.mia-open ~ .mia-bubble{transform:scale(0);opacity:0;pointer-events:none}",
      "@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}",
    ].join("");

  /* ============================ DOM ============================ */
  function el(tag, attrs, html) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, attrs[k]);
      });
    }
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

  function parseMarkdown(text) {
    return text
      .replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/~~(.+?)~~/g, '<del>$1</del>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\n/g, '<br>');
  }

  function renderProductCards(text) {
    // Prefix (^|[^"'(]) prevents the regex from cannibalizing URLs already inside href="..." or [markdown](...)
    const urlRegex = /(^|[^"'(])(https?:\/\/[^\s<>"{}|\\^`[\]]+)/g;
    return text.replace(urlRegex, function(match, prefix, url) {
      const isProduct = /\/products?\/|\/item\/|\/p\/|\?pid=|product/i.test(url);
      if (isProduct) {
        // style="white-space:nowrap" prevents the vertical single-letter stacking
        return prefix + '<div class="mia-product-card"><a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" class="mia-product-link"><div class="mia-product-content"><span class="mia-product-icon">🛍️</span><span class="mia-product-text" style="white-space:nowrap">View Product</span><span class="mia-product-arrow">→</span></div></a></div>';
      }
      return prefix + '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" class="mia-link">' + escapeHtml(url) + '</a>';
    });
  }

  function avatarMarkup() {
    return (
      '<img src="' +
      AVATAR_SRC +
      '" alt="" onerror="this.nextElementSibling.hidden=false;this.replaceWith(this.nextElementSibling)">' +
      '<span class="mia-avatar-fallback" hidden>M</span>'
    );
  }

  /* Replace the overly complex PULSE_SVG with this one-liner */
  var PULSE_SVG = '<span class="mia-status-dot"></span>';

  var root = document.createElement("div");
  root.id = "mia-widget-root";
  var shadow = root.attachShadow({ mode: "open" });
  shadow.appendChild(el("style", null, STYLE));

  var wrap = el("div", { class: "mia-wrap" });

  var bubble = el(
    "button",
    {
      class: "mia-bubble",
      type: "button",
      "aria-label": CONFIG.bubbleLabel || "Chat with Mia",
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
    },
    '<span class="mia-badge-dot"></span>' +
      avatarMarkup().replace('class="mia-avatar-fallback"', 'class="mia-bubble-fallback"').replace("<img ", '<img class="mia-bubble-inner" ')
  );

  var panel = el(
    "div",
    {
      class: "mia-panel",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Chat with Mia",
      "data-mode": "idle",
    },
    [
      '<div class="mia-header">',
      '<div class="mia-avatar">' + avatarMarkup() + "</div>",
      '<div class="mia-head-text"><div class="mia-title">Mia</div>',
      '<div class="mia-status">' + PULSE_SVG + '<span data-status-text>Online — here to help</span></div></div>',
      '<div class="mia-header-actions">',
      '<button type="button" class="mia-header-btn mia-reset-btn" aria-label="Start a new conversation" title="New conversation">' + ICON.reset + "</button>",
      '<button type="button" class="mia-header-btn mia-close-btn" aria-label="Close chat">' + ICON.close + "</button>",
      "</div>",
      "</div>",
      '<div class="mia-body" aria-live="polite"></div>',
      '<div class="mia-composer">',
      '<div class="mia-input-row">',
      '<div class="mia-input-wrap"><textarea class="mia-input" rows="1" placeholder="Ask about myths, nutrition, or caretaking…" maxlength="' +
        MAX_LEN +
        '"></textarea></div>',
      '<button class="mia-btn mia-mic" type="button" aria-label="Voice input" title="Voice input">' + ICON.mic + "</button>",
      '<button class="mia-btn mia-send" type="button" aria-label="Send message" disabled>' + ICON.send + "</button>",
      "</div>",
      '<div class="mia-disclaimer-banner" role="status" aria-live="polite">⚠️ Not medical advice — consult a pediatrician for health concerns.</div>' +
       '<div class="mia-meta-row"><span class="mia-counter" hidden></span></div>',
      "</div>",
    ].join("")
  );

  wrap.appendChild(panel);
  wrap.appendChild(bubble);
  shadow.appendChild(wrap);
  (document.body || document.documentElement).appendChild(root);

  var bodyEl = panel.querySelector(".mia-body");
  var inputEl = panel.querySelector(".mia-input");
  var micEl = panel.querySelector(".mia-mic");
  var sendEl = panel.querySelector(".mia-send");
  var statusTextEl = panel.querySelector("[data-status-text]");
  var closeEl = panel.querySelector(".mia-close-btn");
  var resetBtnEl = panel.querySelector(".mia-reset-btn");
  var counterEl = panel.querySelector(".mia-counter");

  /* ============================ STATE ============================ */
  var state = {
    open: false,
    category: null,
    messages: [{ role: "assistant", content: GREETING }],
    busy: false,
    streaming: false,
    lastError: null,
    lastUserText: null,
  };

  var abortController = null;
  var scrollQueued = false;
  var lastFocused = null;

  function scrollDown() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () {
      scrollQueued = false;
      bodyEl.scrollTop = bodyEl.scrollHeight;
    });
  }

  function setMode(mode) {
    panel.setAttribute("data-mode", mode);
    statusTextEl.textContent =
      mode === "thinking" ? "Thinking…" : mode === "speaking" ? "Replying…" : "Online — here to help";
  }

  function categoryById(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i];
    return null;
  }

  /* ============================ RENDER ============================ */
  function renderMessages() {
    var msgs = state.messages;
    var lastAiIndex = -1;
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === "assistant") {
        lastAiIndex = i;
        break;
      }
    }
    var hasUserMsg = msgs.some(function (m) {
      return m.role === "user";
    });

    var out = "";
    msgs.forEach(function (msg, i) {
      if (msg.role === "user") {
        out +=
          '<div class="mia-row mia-user"><div class="mia-msg">' + escapeHtml(msg.content) + "</div></div>";
      } else {
        var aiContent = escapeHtml(msg.content);
        aiContent = parseMarkdown(aiContent);
        aiContent = renderProductCards(aiContent);
        var isStreamingLast = state.streaming && i === msgs.length - 1;
        var isRefusal = !!msg.refusal;
        var refusalIcon = isRefusal
          ? msg.medicalType === "emergency"
            ? "🚨 "
            : msg.medicalType
              ? "🩺 "
              : "🛡️ "
          : "";
        out +=
          '<div class="mia-row mia-ai"><div class="mia-avatar">' +
          avatarMarkup() +
          '</div><div class="mia-msg' +
          (isRefusal ? " mia-refusal" + (msg.medicalType === "emergency" ? " mia-refusal-emergency" : "") : "") +
          '"' +
          (isRefusal ? ' role="alert"' : "") +
          ">" +
          (isStreamingLast && !msg.content.trim()
            ? '<span class="mia-skeleton" role="status" aria-label="Mia is typing"><span class="mia-skeleton-dot"></span><span class="mia-skeleton-dot"></span><span class="mia-skeleton-dot"></span></span>'
            : '<span class="mia-msg-text">' + refusalIcon + aiContent + "</span>") +
          "</div></div>";

        if (i === lastAiIndex && hasUserMsg && !state.streaming && !state.busy && !msg.rated && !msg.refusal) {
          out +=
            '<div class="mia-feedback" data-msg-index="' +
            i +
            '"><div class="mia-fb-pill"><span>Helpful?</span>' +
            '<button type="button" data-rating="up" aria-label="Helpful">👍</button>' +
            '<button type="button" data-rating="down" aria-label="Not helpful">👎</button></div></div>';
        } else if (msg.rated) {
          out +=
            '<div class="mia-feedback"><span class="mia-thanks">' +
            (msg.rated === "up" ? "Thanks — glad that helped. 💛" : "Thanks for the feedback — noted.") +
            "</span></div>";
        }
      }
    });

    if (state.lastError && !state.busy && !state.streaming) {
      out +=
        '<div class="mia-error-row"><span class="mia-error-text">' +
        escapeHtml(state.lastError) +
        '</span><button type="button" class="mia-retry-btn" data-retry>' +
        ICON.retry +
        " Retry</button></div>";
    }

    if (!state.busy) {
      var chips = CATEGORIES.filter(function (c) {
        return c.id !== state.category;
      });
      if (state.category) {
        var cur = categoryById(state.category);
        out +=
          '<div class="mia-active-chip">' +
          (cur ? cur.emoji + " Talking about " + cur.label.toLowerCase() : "") +
          '<button type="button" data-clear-category aria-label="Clear topic">✕</button></div>';
      }
      if (!hasUserMsg || !state.category) {
        out += '<div class="mia-suggest"><div class="mia-suggest-title">Quick topics</div><div class="mia-suggest-row">';
        chips.forEach(function (cat) {
          out +=
            '<button type="button" class="mia-chip-btn" data-category="' +
            cat.id +
            '"><span class="mia-chip-emoji">' +
            cat.emoji +
            "</span>" +
            cat.label +
            "</button>";
        });
        out += "</div></div>";
      }
    }

    bodyEl.innerHTML = out;
    scrollDown();
  }

  function renderComposer() {
    var canSend = inputEl.value.trim().length > 0 && !state.busy;
    sendEl.disabled = state.streaming ? false : !canSend;
    sendEl.classList.toggle("mia-stop", state.streaming);
    sendEl.innerHTML = state.busy && !state.streaming ? '<span class="mia-spinner"></span>' : state.streaming ? ICON.stop : ICON.send;
    sendEl.setAttribute("aria-label", state.streaming ? "Stop response" : "Send message");
    inputEl.disabled = state.busy;

    var len = inputEl.value.length;
    if (len > MAX_LEN * 0.7) {
      counterEl.hidden = false;
      counterEl.textContent = len + " / " + MAX_LEN;
      counterEl.classList.toggle("mia-counter-warn", len >= MAX_LEN);
    } else {
      counterEl.hidden = true;
    }

    var placeholder = state.category
      ? "Ask about " + categoryById(state.category).label.toLowerCase() + "…"
      : "Ask about myths, nutrition, or caretaking…";
    if (inputEl.placeholder !== placeholder) inputEl.placeholder = placeholder;
  }

  /* ============================ NETWORK ============================ */
  function send(text) {
    text = (text || "").trim();
    if (!text || state.busy) return;

    state.lastError = null;
    state.lastUserText = text;
    state.messages.push({ role: "user", content: text });
    state.messages.push({ role: "assistant", content: "" });
    state.streaming = true;
    state.busy = true;
    setMode("thinking");
    renderMessages();
    inputEl.value = "";
    inputEl.style.height = "";
    renderComposer();

    abortController = new AbortController();

    var storeContext = {
      url: window.location.origin,
      pageUrl: window.location.href,
      pageTitle: document.title
    };

    fetch(HOST + "/api/mia/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        history: state.messages.slice(0, -1),
        store: storeContext
      }),
      signal: abortController.signal,
    })
      .then(function (res) {
        var contentType = res.headers.get("content-type") || "";
        if (contentType.indexOf("text/plain") === -1) {
          return res.json().then(function (data) {
            var msg = (data && (data.refusal || data.error)) || null;
            if (msg) {
              var lastMsg = state.messages[state.messages.length - 1];
              lastMsg.content = msg;
              if (data && data.flagged) {
                lastMsg.refusal = true;
                if (
                  data.refusalType === "medical" &&
                  data.medical &&
                  data.medical.type
                ) {
                  lastMsg.medicalType = data.medical.type;
                }
              }
            } else {
              state.messages.pop();
              state.lastError = "Something went wrong on our end.";
            }
            state.streaming = false;
          });
        }
        if (!res.ok || !res.body) {
          state.messages.pop();
          state.lastError = "Couldn't reach Mia. Check your connection and try again.";
          state.streaming = false;
          return;
        }

        // Chunks are buffered locally; the full reply is committed to the
        // DOM in one shot when the stream ends (skeleton shows meanwhile).
        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var acc = "";

        function pump(result) {
          if (result.done) {
            if (!acc.trim()) {
              state.messages.pop();
              state.lastError = "Mia didn't have a reply — try again?";
            } else {
              state.messages[state.messages.length - 1].content = acc.trim();
            }
            state.streaming = false;
            return;
          }
          acc += decoder.decode(result.value, { stream: true });
          if (acc.trim()) setMode("speaking");
          return reader.read().then(pump);
        }
        return reader.read().then(pump);
      })
      .catch(function (err) {
        if (err && err.name === "AbortError") {
          var last = state.messages[state.messages.length - 1];
          if (last && last.role === "assistant" && !last.content.trim()) state.messages.pop();
          state.streaming = false;
          return;
        }
        state.messages.pop();
        state.lastError = "Couldn't reach Mia. Check your connection and try again.";
        state.streaming = false;
      })
      .finally(function () {
        state.busy = false;
        setMode("idle");
        abortController = null;
        renderMessages();
        renderComposer();
        if (!state.open) wrap.setAttribute("data-unread", "");
      });
  }

  function sendFeedback(rating, note, index) {
    if (state.messages[index]) state.messages[index].rated = rating;
    renderMessages();
    fetch(HOST + "/api/mia/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating: rating, category: state.category, note: note || undefined }),
    }).catch(function () {});
  }

  /* ============================ OPEN / CLOSE / FOCUS ============================ */
  var FOCUSABLE = 'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function trapFocus(e) {
    if (e.key !== "Tab") return;
    var f = Array.prototype.slice.call(panel.querySelectorAll(FOCUSABLE)).filter(function (n) {
      return n.offsetParent !== null;
    });
    if (!f.length) return;
    var first = f[0],
      last = f[f.length - 1];
    if (e.shiftKey && shadow.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && shadow.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function onDocKeydown(e) {
    if (!state.open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === "Tab") trapFocus(e);
  }
  // Bound once at the document level (not the panel) so Escape/Tab work
  // regardless of exactly which element inside the shadow tree has focus.
  document.addEventListener("keydown", onDocKeydown, true);

  function setOpen(open) {
    state.open = open;
    panel.classList.toggle("mia-open", open);
    bubble.setAttribute("aria-expanded", String(open));
    if (open) {
      wrap.removeAttribute("data-unread");
      lastFocused = document.activeElement;
      requestAnimationFrame(function () {
        inputEl.focus();
      });
      scrollDown();
    } else {
      if (abortController) abortController.abort();
      if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
      else bubble.focus();
    }
  }

  function toggle() {
    setOpen(!state.open);
  }

  function reset() {
    if (abortController) abortController.abort();
    state.category = null;
    state.busy = false;
    state.streaming = false;
    state.lastError = null;
    state.messages = [{ role: "assistant", content: GREETING }];
    setMode("idle");
    renderMessages();
    renderComposer();
    inputEl.focus();
  }

  /* ============================ EVENTS ============================ */
  bubble.addEventListener("click", toggle);
  closeEl.addEventListener("click", function () {
    setOpen(false);
  });
  resetBtnEl.addEventListener("click", reset);

  sendEl.addEventListener("click", function () {
    if (state.streaming) {
      if (abortController) abortController.abort();
      return;
    }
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
    var catBtn = e.target.closest("[data-category]");
    if (catBtn) {
      state.category = catBtn.getAttribute("data-category");
      renderMessages();
      renderComposer();
      inputEl.focus();
      return;
    }
    var clearBtn = e.target.closest("[data-clear-category]");
    if (clearBtn) {
      state.category = null;
      renderMessages();
      renderComposer();
      return;
    }
    var retryBtn = e.target.closest("[data-retry]");
    if (retryBtn && state.lastUserText) {
      var text = state.lastUserText;
      state.messages = state.messages.filter(function (m, i) {
        return !(i === state.messages.length - 1 && m.role === "user" && m.content === text);
      });
      state.lastError = null;
      send(text);
      return;
    }
    var ratingBtn = e.target.closest("[data-rating]");
    if (ratingBtn) {
      var row = ratingBtn.closest("[data-msg-index]");
      var idx = row ? parseInt(row.getAttribute("data-msg-index"), 10) : -1;
      var rating = ratingBtn.getAttribute("data-rating");
      if (rating === "down") {
        row.innerHTML =
          '<div class="mia-fb-pill" style="flex-wrap:wrap"><span class="mia-thanks">What went wrong?</span></div>' +
          '<div class="mia-fb-note"><input type="text" placeholder="Optional — tell us more" maxlength="200"><button type="button" data-note-submit>Send</button></div>';
        row.setAttribute("data-pending-index", idx);
      } else {
        sendFeedback("up", null, idx);
      }
    }
    var noteSubmit = e.target.closest("[data-note-submit]");
    if (noteSubmit) {
      var noteRow = noteSubmit.closest(".mia-feedback");
      var noteIdx = parseInt(noteRow.getAttribute("data-pending-index"), 10);
      var noteVal = noteRow.querySelector("input").value.trim();
      sendFeedback("down", noteVal, noteIdx);
    }
  });

  /* ---------- Voice input ---------- */
  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  if (!SpeechRecognition) {
    micEl.setAttribute("hidden", "");
  } else {
    var listening = false;
    var recognition = null;
    micEl.addEventListener("click", function () {
      if (listening) {
        recognition.stop();
        return;
      }
      recognition = new SpeechRecognition();
      recognition.lang = LOCALE;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = function (event) {
        var text = "";
        for (var i = event.resultIndex; i < event.results.length; i++) text += event.results[i][0].transcript;
        if (text) inputEl.value = (inputEl.value + " " + text).trim().slice(0, MAX_LEN);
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
  }

  /* ---------- External API ---------- */
  window.MIA = {
    open: function () {
      setOpen(true);
    },
    close: function () {
      setOpen(false);
    },
    toggle: toggle,
    reset: reset,
    destroy: function () {
      if (abortController) abortController.abort();
      document.removeEventListener("keydown", onDocKeydown, true);
      root.remove();
      window.__MIA_WIDGET_LOADED__ = false;
      delete window.MIA;
    },
  };

  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-mia-open]") : null;
    if (t) setOpen(true);
  });

  setMode("idle");
  renderMessages();
  renderComposer();

  if (CONFIG.autoOpen) setOpen(true);
})();