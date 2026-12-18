declare module 'electron' {
  export interface IpcMainInvokeEvent {
    sender: {
      send(channel: string, ...args: unknown[]): void;
    };
  }

  export interface IpcMainEvent {
    sender: {
      send(channel: string, ...args: unknown[]): void;
    };
  }

  export interface IpcRendererEvent {
    sender: unknown;
  }

  export interface BrowserWindowConstructorOptions {
    width?: number;
    height?: number;
    minWidth?: number;
    minHeight?: number;
    title?: string;
    webPreferences?: {
      preload?: string;
      contextIsolation?: boolean;
      nodeIntegration?: boolean;
      sandbox?: boolean;
    };
  }

  export class BrowserWindow {
    constructor(options?: BrowserWindowConstructorOptions);
    webContents: {
      send(channel: string, ...args: unknown[]): void;
    };
    loadURL(url: string): Promise<void>;
    loadFile(filePath: string): Promise<void>;
  }

  export const app: {
    whenReady(): Promise<void>;
    on(event: 'will-quit' | 'window-all-closed', listener: () => void): void;
    quit(): void;
  };

  export const ipcMain: {
    handle(
      channel: string,
      listener: (event: IpcMainInvokeEvent, ...args: any[]) => any
    ): void;
    on(
      channel: string,
      listener: (event: IpcMainEvent, ...args: any[]) => void
    ): void;
  };

  export const contextBridge: {
    exposeInMainWorld(apiKey: string, api: unknown): void;
  };

  export const ipcRenderer: {
    on(
      channel: string,
      listener: (event: IpcRendererEvent, ...args: any[]) => void
    ): void;
    invoke<T = unknown>(channel: string, ...args: unknown[]): Promise<T>;
    send(channel: string, ...args: unknown[]): void;
  };
}
