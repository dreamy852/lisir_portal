import fs from 'node:fs';
import path from 'node:path';

interface StoredObjectMeta {
  httpMetadata?: R2HTTPMetadata;
  customMetadata?: Record<string, string>;
  size: number;
}

export function createLocalR2Bucket(baseDir?: string): R2Bucket {
  const memoryStore = new Map<string, {bytes: Uint8Array; meta: StoredObjectMeta}>();

  const resolveSafePath = (key: string): string | null => {
    if (!baseDir) return null;
    const normalized = key.replace(/^\/+/, '');
    const resolved = path.resolve(baseDir, normalized);
    const root = path.resolve(baseDir);
    if (!resolved.startsWith(root + path.sep)) {
      throw new Error('Invalid R2 key path traversal');
    }
    return resolved;
  };

  return {
    async get(key: string): Promise<R2ObjectBody | null> {
      let bytes: Uint8Array | undefined;
      let meta: StoredObjectMeta | undefined;

      if (baseDir) {
        const filePath = resolveSafePath(key)!;
        if (!fs.existsSync(filePath)) return null;
        bytes = new Uint8Array(fs.readFileSync(filePath));
        const metaPath = `${filePath}.meta.json`;
        meta = fs.existsSync(metaPath)
          ? (JSON.parse(fs.readFileSync(metaPath, 'utf8')) as StoredObjectMeta)
          : {size: bytes.byteLength};
      } else {
        const item = memoryStore.get(key);
        if (!item) return null;
        bytes = item.bytes;
        meta = item.meta;
      }

      const bodyStream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes!);
          controller.close();
        },
      });

      return {
        key,
        size: bytes.byteLength,
        httpMetadata: meta.httpMetadata,
        customMetadata: meta.customMetadata,
        body: bodyStream,
        async arrayBuffer() {
          return bytes!.buffer.slice(bytes!.byteOffset, bytes!.byteOffset + bytes!.byteLength);
        },
        async text() {
          return new TextDecoder().decode(bytes);
        },
        async json<T>() {
          return JSON.parse(new TextDecoder().decode(bytes)) as T;
        },
      } as unknown as R2ObjectBody;
    },

    async put(
      key: string,
      value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
      options?: R2PutOptions,
    ): Promise<R2Object> {
      let bytes: Uint8Array;
      if (value === null) {
        bytes = new Uint8Array(0);
      } else if (typeof value === 'string') {
        bytes = new TextEncoder().encode(value);
      } else if (value instanceof ArrayBuffer) {
        bytes = new Uint8Array(value);
      } else if (ArrayBuffer.isView(value)) {
        bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      } else if (value instanceof Blob) {
        bytes = new Uint8Array(await value.arrayBuffer());
      } else {
        const reader = value.getReader();
        const chunks: Uint8Array[] = [];
        while (true) {
          const {done, value: chunk} = await reader.read();
          if (done) break;
          if (chunk) chunks.push(chunk);
        }
        const total = chunks.reduce((acc, c) => acc + c.byteLength, 0);
        bytes = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) {
          bytes.set(c, offset);
          offset += c.byteLength;
        }
      }

      const meta: StoredObjectMeta = {
        httpMetadata: options?.httpMetadata as R2HTTPMetadata | undefined,
        customMetadata: options?.customMetadata,
        size: bytes.byteLength,
      };

      if (baseDir) {
        const filePath = resolveSafePath(key)!;
        fs.mkdirSync(path.dirname(filePath), {recursive: true});
        fs.writeFileSync(filePath, bytes);
        fs.writeFileSync(`${filePath}.meta.json`, JSON.stringify(meta));
      } else {
        memoryStore.set(key, {bytes, meta});
      }

      return {key, size: bytes.byteLength} as unknown as R2Object;
    },

    async delete(keys: string | string[]): Promise<void> {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        if (baseDir) {
          const filePath = resolveSafePath(k)!;
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          if (fs.existsSync(`${filePath}.meta.json`)) fs.unlinkSync(`${filePath}.meta.json`);
        } else {
          memoryStore.delete(k);
        }
      }
    },
  } as unknown as R2Bucket;
}
