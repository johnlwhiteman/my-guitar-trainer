const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('guitar', {
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  loadLibrary: () => ipcRenderer.invoke('library:load'),
  saveLibrary: (tabs) => ipcRenderer.invoke('library:save', tabs),
  loadOwn: () => ipcRenderer.invoke('own:load'),
  saveOwn: (own) => ipcRenderer.invoke('own:save', own),
  print: (paper) => ipcRenderer.invoke('print', paper),
  exportFile: (kind, name, content) => ipcRenderer.invoke('export', kind, name, content),
  bookName: () => ipcRenderer.invoke('book:name'),
  bookChanged: () => ipcRenderer.invoke('book:changed'),
  chooseFile: () => ipcRenderer.invoke('book:choose'),
  openBook: () => ipcRenderer.invoke('book:open'),
  closeBook: () => ipcRenderer.invoke('book:close'),
  saveBook: (as) => ipcRenderer.invoke('book:save', as),
  writeText: (text) => ipcRenderer.invoke('book:write-text', text),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  writeClipboard: (text) => ipcRenderer.invoke('clipboard:write', text),
  showsView: (name) => ipcRenderer.send('view', name),
  onCommand: (callback) => ipcRenderer.on('command', (_event, command, value) => callback(command, value)),
});
