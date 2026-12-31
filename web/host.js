// The one place that talks to the Mac app. In a plain browser (for development) it falls back to the browser's own storage.
const app = window.webkit?.messageHandlers?.host;
const ask = (cmd, data = {}) => app.postMessage({ cmd, ...data });
export const native = !!app;
export const host = app ? {
  load: () => ask('load'), save: text => ask('save', { text }), copy: text => ask('copy', { text }),
  exportFile: (name, text) => ask('export', { name, text }), // false if cancelled
  tell: (cmd, data) => { ask(cmd, data).catch(e => console.warn(e)); }, quickSave: on => ask('quickSave', { on }),
} : {
  load: async () => localStorage.library || '', save: async text => { localStorage.library = text; }, copy: text => navigator.clipboard.writeText(text),
  exportFile: async (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/html' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return true; },
  tell() {}, quickSave: async () => false,
};
