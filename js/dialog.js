/*
 * The site's own small windows (owner, 23 Dec 2026), instead of the browser's grey boxes: the design
 * system's ConfirmDialog on the native <dialog>. Shared by the student and admin pages.
 *   Dialog.confirm({ title, text, action, danger }) → Promise<boolean>
 *   Dialog.ask({ title, text, label, value, max, action }) → Promise<string|null>
 *   Dialog.tell({ title, text }) → Promise
 * The action button names the result, never "OK"; Cancel is focused first; Esc cancels.
 */
(function () {
  function open(o) {
    return new Promise(resolve => {
      const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text) n.textContent = text;
        return n;
      };
      const box = el('dialog', 'dlg');
      // Closes and answers at once: the browser's own "close" event can come late.
      const finish = answer => {
        if (!box.isConnected) return;
        box.close();
        box.remove();
        resolve(answer);
      };
      const form = el('form');
      const title = el('h2', 'dlg-title', o.title);
      title.id = 'dlg-title';
      box.setAttribute('aria-labelledby', title.id);
      form.append(title);
      if (o.text) {
        const text = el('p', 'dlg-text', o.text);
        text.id = 'dlg-text';
        box.setAttribute('aria-describedby', text.id);
        form.append(text);
      }
      const go = el('button', `btn ${o.danger ? 'danger' : 'primary'}`, o.action);
      go.type = 'submit';
      let input = null;
      if (o.input) {
        const field = el('label', 'field dlg-field', o.label);
        input = el('input');
        input.type = 'text';
        input.maxLength = o.max;
        input.value = o.value;
        input.autocomplete = 'off';
        input.addEventListener('input', () => { go.disabled = !input.value.trim(); });
        field.append(input);
        form.append(field);
      }
      const actions = el('div', 'dlg-actions');
      if (!o.single) {
        const cancel = el('button', 'btn', 'Cancel');
        cancel.type = 'button';
        cancel.addEventListener('click', () => finish(null));
        actions.append(cancel);
      }
      actions.append(go);
      form.append(actions);
      box.append(form);

      form.addEventListener('submit', e => {
        e.preventDefault();
        finish(input ? input.value.trim() : true);
      });
      // Keys typed here stay here (Esc and D also do things on the page behind).
      box.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); finish(null); }
      });
      box.addEventListener('cancel', e => { e.preventDefault(); finish(null); });   // e.g. Back on Android
      document.body.append(box);
      box.showModal();
      if (input) input.select();
    });
  }

  window.Dialog = {
    confirm: o => open(o).then(Boolean),
    ask: o => open(Object.assign({ input: true }, o)),
    tell: o => open(Object.assign({ single: true, action: 'Close' }, o)),
  };
})();
