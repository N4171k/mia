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

  var STYLE = [
    ":host{all:initial}",
    "*{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}",
    ".mia-wrap{position:fixed;bottom:24px;" + (POSITION === "left" ? "left:24px" : "right:24px") + ";z-index:2147483000}",
    ".mia-bubble{width:64px;height:64px;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;background:#E86A7E;box-shadow:0 10px 28px rgba(232,106,126,.45);transition:transform .2s ease,background .2s ease}",
    ".mia-bubble:hover{transform:translateY(-3px);background:#D15268}",
    ".mia-bubble svg{width:34px;height:34px}",
    ".mia-bubble .mia-ping{position:absolute;inset:0;border-radius:50%;border:2px solid #E86A7E;animation:miaPing 2.6s ease-out infinite}",
    "@keyframes miaPing{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.5);opacity:0}}",
    ".mia-panel{position:absolute;bottom:80px;" + (POSITION === "left" ? "left:0" : "right:0") + ";width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100dvh - 120px);background:#FFF9F4;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 70px rgba(74,46,46,.25);border:1px solid #F0D9CE;transform-origin:bottom " + (POSITION === "left" ? "left" : "right") + ";opacity:0;transform:scale(.85) translateY(14px);pointer-events:none;transition:opacity .25s ease,transform .25s ease}",
    ".mia-panel.mia-open{opacity:1;transform:none;pointer-events:auto}",
    ".mia-header{display:flex;align-items:center;gap:10px;padding:14px 16px 10px}",
    ".mia-avatar{position:relative;width:44px;height:44px;flex-shrink:0}",
    ".mia-avatar-face{width:44px;height:44px;overflow:visible}",
    ".mia-avatar.mia-idle .mia-avatar-face{animation:miaFloat 3.2s ease-in-out infinite}",
    "@keyframes miaFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}",
    ".mia-avatar.mia-idle .mia-eye{animation:miaBlink 4.2s infinite}",
    "@keyframes miaBlink{0%,88%,100%{transform:scaleY(1)}92%{transform:scaleY(.08)}}",
    ".mia-avatar.mia-speaking .mia-mouth-idle{visibility:hidden}",
    ".mia-avatar.mia-speaking .mia-mouth-speaking{visibility:visible;animation:miaTalk .35s ease-in-out infinite}",
    "@keyframes miaTalk{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.9)}}",
    ".mia-avatar.mia-thinking .mia-mouth-idle{visibility:hidden}",
    ".mia-avatar.mia-thinking .mia-mouth-speaking{visibility:visible;animation:miaPonder 1.4s ease-in-out infinite}",
    "@keyframes miaPonder{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.25)}}",
    ".mia-think-dots{position:absolute;top:-8px;left:50%;transform:translateX(-50%);display:flex;gap:3px}",
    ".mia-think-dots span{width:6px;height:6px;border-radius:50%;background:#E86A7E;opacity:.5;animation:miaDot 0.8s ease-in-out infinite}",
    ".mia-think-dots span:nth-child(2){animation-delay:.18s}",
    ".mia-think-dots span:nth-child(3){animation-delay:.36s}",
    "@keyframes miaDot{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-4px);opacity:1}}",
    ".mia-waves{position:absolute;top:14px;" + (POSITION === "left" ? "right:-18px" : "left:-18px") + ";display:flex;align-items:flex-end;gap:3px}",
    ".mia-waves i{display:block;width:4px;border-radius:99px;background:#E86A7E;animation:miaWave .9s ease-in-out infinite}",
    ".mia-waves i:nth-child(1){height:10px}.mia-waves i:nth-child(2){height:14px;animation-delay:.12s}.mia-waves i:nth-child(3){height:10px;animation-delay:.24s}.mia-waves i:nth-child(4){height:16px;animation-delay:.36s}",
    "@keyframes miaWave{0%,100%{transform:scaleY(.4)}50%{transform:scaleY(1.2)}}",
    ".mia-title{font-size:15px;font-weight:700;color:#4A2E2E;line-height:1.2}",
    ".mia-status{font-size:12px;color:#8A6A5F}",
    ".mia-close{margin-left:auto;width:30px;height:30px;border-radius:50%;border:none;background:rgba(74,46,46,.08);color:#4A2E2E;font-size:15px;line-height:1;cursor:pointer}",
    ".mia-close:hover{background:rgba(74,46,46,.16)}",
    ".mia-body{flex:1;overflow-y:auto;padding:8px 16px 12px;display:flex;flex-direction:column;gap:12px;scrollbar-width:thin;scrollbar-color:#F0D9CE transparent}",
    ".mia-body::-webkit-scrollbar{width:6px}.mia-body::-webkit-scrollbar-thumb{background:#F0D9CE;border-radius:99px}",
    ".mia-row{display:flex;align-items:flex-end;gap:8px}",
    ".mia-row.mia-user{flex-direction:row-reverse}",
    ".mia-bubble-msg{max-width:82%;padding:10px 14px;font-size:14px;line-height:1.55;white-space:pre-wrap;word-break:break-word;border-radius:18px}",
    ".mia-user .mia-bubble-msg{background:#E86A7E;color:#fff;border-bottom-right-radius:6px;box-shadow:0 6px 18px rgba(232,106,126,.3)}",
    ".mia-ai .mia-bubble-msg{background:#fff;color:#4A2E2E;border:1px solid #F0D9CE;border-bottom-left-radius:6px;box-shadow:0 4px 14px rgba(74,46,46,.06)}",
    ".mia-ai .mia-avatar{width:28px;height:28px}.mia-ai .mia-avatar-face{width:28px;height:28px}",
    ".mia-caret{display:inline-block;width:2px;height:14px;margin-left:1px;vertical-align:-2px;background:#E86A7E;animation:miaBlink .8s infinite}",
    ".mia-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
    ".mia-pick-title{font-size:13px;font-weight:600;color:#4A2E2E;padding:0 2px}",
    ".mia-pick-btn{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;padding:12px;border-radius:20px;border:1px solid #F5DDD3;background:#fff;cursor:pointer;box-shadow:0 6px 18px rgba(74,46,46,.07);transition:border-color .15s ease,transform .15s ease}",
    ".mia-pick-btn:hover{border-color:#E86A7E;background:#FFF3EF;transform:translateY(-2px)}",
    ".mia-pick-btn .mia-emoji{font-size:20px}",
    ".mia-pick-btn .mia-label{font-size:13px;font-weight:600;color:#4A2E2E}",
    ".mia-pick-btn .mia-desc{font-size:11px;color:#8A6A5F;line-height:1.35}",
    ".mia-chip{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;padding:5px 12px;border-radius:99px;border:1px solid #F0D9CE;background:#fff;font-size:12px;font-weight:600;color:#4A2E2E}",
    ".mia-feedback{display:flex;align-items:center;gap:8px;padding-left:36px;font-size:12px;color:#8A6A5F}",
    ".mia-feedback button{width:28px;height:28px;border-radius:50%;border:none;background:#FFF0EA;cursor:pointer;font-size:14px;transition:transform .15s ease,background .15s ease}",
    ".mia-feedback button:hover{transform:scale(1.1);background:#FFE3D8}",
    ".mia-feedback .mia-thanks{color:#4A2E2E}",
    ".mia-composer{display:flex;align-items:flex-end;gap:8px;padding:10px 12px;background:#FFF9F4}",
    ".mia-input{flex:1;max-height:120px;min-height:40px;resize:none;border-radius:20px;border:1px solid #F0D9CE;background:#fff;padding:10px 14px;font-size:14px;color:#4A2E2E;outline:none;font-family:inherit}",
    ".mia-input::placeholder{color:#B99B8F}",
    ".mia-input:focus{border-color:#E86A7E}",
    ".mia-btn{width:40px;height:40px;flex-shrink:0;border-radius:14px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s ease,opacity .15s ease}",
    ".mia-btn:disabled{cursor:not-allowed;opacity:.4}",
    ".mia-mic{background:#FFF0EA;color:#C75A6B}.mia-mic:hover{background:#FFE3D8}.mia-mic.mia-on{background:#E86A7E;color:#fff}",
    ".mia-send{background:#E86A7E;color:#fff}.mia-send:hover:not(:disabled){background:#D15268}",
    ".mia-note{font-size:10px;color:#B99B8F;text-align:center;padding:0 16px 8px}",
    "@media (max-width:480px){.mia-wrap{bottom:0;" + (POSITION === "left" ? "left:0" : "right:0") + "}.mia-bubble{margin-bottom:18px;margin-right:18px}.mia-panel{position:fixed;bottom:0;" + (POSITION === "left" ? "left:0" : "right:0") + ";width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;border-radius:0;border:none;transform-origin:bottom}}",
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
    { class: "mia-panel", role: "dialog", "aria-label": "M.I.A. chat" },
    [
      '<div class="mia-header">',
      '<div class="mia-avatar mia-idle" data-state="idle">' + AVATAR_SVG +
        '<div class="mia-think-dots" hidden><span></span><span></span><span></span></div>' +
        '<div class="mia-waves" hidden><i></i><i></i><i></i><i></i></div>' +
      "</div>",
      '<div><div class="mia-title">Mia</div><div class="mia-status">Mom\'s Interactive Assistant</div></div>',
      '<button class="mia-close" type="button" aria-label="Close chat">&#10005;</button>',
      "</div>",
      '<div class="mia-body"></div>',
      '<div class="mia-composer">',
      '<textarea class="mia-input" rows="1" placeholder="Ask Mia anything about parenting..."></textarea>',
      '<button class="mia-btn mia-mic" type="button" aria-label="Voice input" title="Voice input"></button>',
      '<button class="mia-btn mia-send" type="button" aria-label="Send message" disabled></button>',
      "</div>",
      '<div class="mia-note">M.I.A. gives general parenting guidance — never replaces professional medical advice.</div>',
    ].join("")
  );

  wrap.appendChild(panel);
  wrap.appendChild(bubble);
  shadow.appendChild(wrap);
  document.body.appendChild(root);

  var bodyEl = panel.querySelector(".mia-body");
  var inputEl = panel.querySelector(".mia-input");
  var micEl = panel.querySelector(".mia-mic");
  var sendEl = panel.querySelector(".mia-send");
  var avatarEl = panel.querySelector(".mia-avatar");
  var statusEl = panel.querySelector(".mia-status");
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
    avatarEl.querySelector(".mia-think-dots").hidden = mode !== "thinking";
    avatarEl.querySelector(".mia-waves").hidden = mode !== "speaking";
    statusEl.textContent =
      mode === "thinking"
        ? "Thinking..."
        : mode === "speaking"
          ? "Speaking..."
          : "Mom's Interactive Assistant";
  }

  function renderMessages() {
    var msgs = state.messages;
    var lastAI = null;
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === "assistant") {
        lastAI = i;
        break;
      }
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
        if (i === lastAI && !state.streaming && !state.busy) {
          out +=
            '<div class="mia-feedback">' +
            '<span>Was this helpful?</span>' +
            '<button type="button" data-rating="up" aria-label="Helpful">👍</button>' +
            '<button type="button" data-rating="down" aria-label="Not helpful">👎</button>' +
            "</div>";
        }
      }
    });

    if (state.step === "category") {
      out += '<div class="mia-pick"><div class="mia-pick-title" style="grid-column:1/-1">What would you like to talk about?</div>';
      CATEGORIES.forEach(function (cat) {
        out +=
          '<button type="button" class="mia-pick-btn" data-category="' + cat.id + '">' +
          '<span class="mia-emoji">' + cat.emoji + "</span>" +
          '<span class="mia-label">' + cat.label + "</span>" +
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

  renderMessages();
  renderComposer();
})();
