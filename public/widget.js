(function () {
  if (window._mia) return;
  window._mia = true;

  const host = window.MIA_CONFIG?.host || 'https://mia-test.naitiktiwari.in';
  
  const root = document.createElement('div');
  document.body.appendChild(root);
  const sr = root.attachShadow({ mode: 'open' });

  sr.innerHTML = `
    <style>
      :host { all: initial; font-family: sans-serif; }
      dialog { margin: auto 20px 90px auto; border: none; border-radius: 12px; width: 340px; height: 500px; padding: 0; box-shadow: 0 10px 30px rgba(0,0,0,0.2); }
      dialog::backdrop { background: transparent; pointer-events: none; }
      #btn { position: fixed; bottom: 20px; right: 20px; width: 60px; height: 60px; border-radius: 50%; background: #E86A7E; color: #fff; border: none; font-size: 28px; cursor: pointer; z-index: 2147483647; box-shadow: 0 4px 12px rgba(232,106,126,0.4); }
      #chat { display: flex; flex-direction: column; height: 100%; background: #FFF9F4; }
      #msgs { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 8px; }
      .msg { padding: 10px 14px; border-radius: 12px; max-width: 85%; font-size: 14px; line-height: 1.4; word-wrap: break-word; }
      .msg.u { background: #E86A7E; color: #fff; align-self: flex-end; border-bottom-right-radius: 2px; }
      .msg.a { background: #fff; color: #333; border: 1px solid #eee; align-self: flex-start; border-bottom-left-radius: 2px; }
      form { display: flex; padding: 10px; background: #fff; border-top: 1px solid #eee; }
      input { flex: 1; padding: 10px; border: 1px solid #ccc; border-radius: 20px; outline: none; }
      button[type="submit"] { background: none; border: none; color: #E86A7E; font-size: 20px; cursor: pointer; padding: 0 10px; }
    </style>
    <button id="btn">💬</button>
    <dialog id="dlg">
      <div id="chat">
        <div id="msgs"><div class="msg a">${window.MIA_CONFIG?.greeting || 'Hi! I am Mia. How can I help?'}</div></div>
        <form id="frm">
          <input id="inp" placeholder="Ask Mia..." required autocomplete="off">
          <button type="submit">➤</button>
        </form>
      </div>
    </dialog>
  `;

  const dlg = sr.querySelector('#dlg');
  const msgs = sr.querySelector('#msgs');
  const inp = sr.querySelector('#inp');
  const history = [];

  sr.querySelector('#btn').onclick = () => dlg.open ? dlg.close() : dlg.show();

  sr.querySelector('#frm').onsubmit = async (e) => {
    e.preventDefault();
    const text = inp.value.trim();
    if (!text) return;

    msgs.insertAdjacentHTML('beforeend', `<div class="msg u">${text.replace(/</g, "&lt;")}</div>`);
    inp.value = '';
    msgs.scrollTop = msgs.scrollHeight;

    try {
      const res = await fetch(`${host}/api/mia/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history, category: 'general' })
      });
      const data = await res.json();
      const reply = data.reply || data.error || data.content || '...';
      
      msgs.insertAdjacentHTML('beforeend', `<div class="msg a">${reply.replace(/</g, "&lt;")}</div>`);
      history.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
    } catch {
      msgs.insertAdjacentHTML('beforeend', `<div class="msg a">Connection error.</div>`);
    }
    msgs.scrollTop = msgs.scrollHeight;
  };
})();