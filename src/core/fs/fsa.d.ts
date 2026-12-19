// Parts of the File System Access API that only Chromium browsers (Edge, Chrome) offer.
// Always use them behind feature detection (see core/fs/folderAccess.ts).
export {};

declare global {
  type FileSystemPermissionMode = 'read' | 'readwrite';

  interface FileSystemHandle {
    queryPermission?(descriptor?: { mode?: FileSystemPermissionMode }): Promise<PermissionState>;
    requestPermission?(descriptor?: { mode?: FileSystemPermissionMode }): Promise<PermissionState>;
  }

  interface FilePickerAcceptType {
    description?: string;
    accept: Record<string, string[]>;
  }

  interface Window {
    showDirectoryPicker?(options?: {
      id?: string;
      mode?: FileSystemPermissionMode;
      startIn?: FileSystemHandle | string;
    }): Promise<FileSystemDirectoryHandle>;
    showOpenFilePicker?(options?: {
      id?: string;
      multiple?: boolean;
      startIn?: FileSystemHandle | string;
      types?: FilePickerAcceptType[];
      excludeAcceptAllOption?: boolean;
    }): Promise<FileSystemFileHandle[]>;
  }

  interface DataTransferItem {
    getAsFileSystemHandle?(): Promise<FileSystemHandle | null>;
  }
}
