import { contextBridge, ipcRenderer } from 'electron'

// Unica puerta entre Renderer y Main Process.
// Cada funcion expuesta aqui debe ser explicita: nunca exponer ipcRenderer completo
// ni un invoke(channel, ...args) generico.
const api = {
  system: {
    ping: () => ipcRenderer.invoke('system:ping')
  },
  products: {
    getAll: () => ipcRenderer.invoke('inventory:products:getAll'),
    search: (term) => ipcRenderer.invoke('inventory:products:search', term),
    getById: (id) => ipcRenderer.invoke('inventory:products:getById', id),
    create: (payload) => ipcRenderer.invoke('inventory:products:create', payload),
    update: (id, payload) => ipcRenderer.invoke('inventory:products:update', id, payload),
    remove: (id) => ipcRenderer.invoke('inventory:products:remove', id)
  },
  movements: {
    registerEntry: (productId, quantity) =>
      ipcRenderer.invoke('inventory:movements:registerEntry', productId, quantity),
    registerExit: (productId, quantity) =>
      ipcRenderer.invoke('inventory:movements:registerExit', productId, quantity),
    getPage: (options) => ipcRenderer.invoke('inventory:movements:getPage', options),
    getByProduct: (productId) => ipcRenderer.invoke('inventory:movements:getByProduct', productId)
  },
  dashboard: {
    getSummary: () => ipcRenderer.invoke('inventory:dashboard:getSummary'),
    getLowStockProducts: () => ipcRenderer.invoke('inventory:dashboard:getLowStockProducts'),
    getRecentMovements: () => ipcRenderer.invoke('inventory:dashboard:getRecentMovements')
  },
  backup: {
    createManual: () => ipcRenderer.invoke('backup:createManual'),
    list: () => ipcRenderer.invoke('backup:list'),
    // Solo el nombre del backup (C5): nunca una ruta.
    restore: (fileName) => ipcRenderer.invoke('backup:restore', fileName),
    restoreFromFile: () => ipcRenderer.invoke('backup:restoreFromFile'),
    exportCopy: () => ipcRenderer.invoke('backup:exportCopy')
  },
  sales: {
    create: (payload) => ipcRenderer.invoke('sales:create', payload),
    cancel: (saleId) => ipcRenderer.invoke('sales:cancel', saleId),
    getPage: (options) => ipcRenderer.invoke('sales:getPage', options),
    getItems: (saleId) => ipcRenderer.invoke('sales:getItems', saleId),
    getSummary: (filters) => ipcRenderer.invoke('sales:getSummary', filters),
    getTopProducts: (filters) => ipcRenderer.invoke('sales:getTopProducts', filters)
  },
  procedures: {
    create: (payload) => ipcRenderer.invoke('procedures:create', payload),
    cancel: (id) => ipcRenderer.invoke('procedures:cancel', id),
    getPage: (options) => ipcRenderer.invoke('procedures:getPage', options),
    getItems: (id) => ipcRenderer.invoke('procedures:getItems', id),
    getTop: (filters) => ipcRenderer.invoke('procedures:getTop', filters),
    getSupplyUsage: (filters) => ipcRenderer.invoke('procedures:getSupplyUsage', filters),
    templates: {
      list: () => ipcRenderer.invoke('procedures:templates:list'),
      create: (payload) => ipcRenderer.invoke('procedures:templates:create', payload),
      update: (id, payload) => ipcRenderer.invoke('procedures:templates:update', id, payload),
      remove: (id) => ipcRenderer.invoke('procedures:templates:remove', id)
    }
  },
  reports: {
    getSummary: (filters) => ipcRenderer.invoke('reports:getSummary', filters)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  window.api = api
}
