import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  deleteMediaFile,
  handleFirestoreError,
  OperationType,
  uploadMediaWithDetails,
} from '@/lib/firebase';
import { DEFAULT_SITE_CONTENT } from '@/content/defaultCms';
import type { CmsService, MediaService } from '../interfaces';
import type { MediaAsset, SiteContent } from '@/types/models';
import {
  mergeSiteContentWithDefaults,
  normalizeSiteContent,
} from '../../../shared/cms';
import { apiRequest, makeId, stripUndefined } from './helpers';

export { normalizeSiteContent };

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function subscribePublishedCms(
  onUpdate: (content: SiteContent) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'cms', 'published'),
    (snap) => {
      if (snap.exists()) {
        onUpdate(mergeSiteContentWithDefaults(snap.data() as Partial<SiteContent>, 'published'));
      } else {
        onUpdate(clone(DEFAULT_SITE_CONTENT));
      }
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

async function readImageDimensions(file: File): Promise<{ width?: number; height?: number }> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return {};
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        width: img.naturalWidth > 0 ? Math.min(20000, Math.floor(img.naturalWidth)) : undefined,
        height: img.naturalHeight > 0 ? Math.min(20000, Math.floor(img.naturalHeight)) : undefined,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({});
    };
    img.src = objectUrl;
  });
}

const ALLOWED_MEDIA_FOLDERS = [
  'cms/hero',
  'cms/sections',
  'cms/about',
  'cms',
  'collections',
  'products',
] as const;

function inferFolderFromKey(key?: string): string | undefined {
  if (!key) return undefined;
  const clean = key.trim().replace(/^\/+/, '').toLowerCase();
  return ALLOWED_MEDIA_FOLDERS.find((folder) => clean.startsWith(`${folder}/`));
}

async function uploadAssetToR2AndFirestore(
  file: File,
  opts: { folder?: string; variant?: MediaAsset['variant']; replaceKey?: string } = {},
): Promise<{ asset: MediaAsset; replacedOldKey: boolean }> {
  const dims = await readImageDimensions(file);
  const uploaded = await uploadMediaWithDetails(file, opts.folder ?? 'cms', {
    replaceKey: opts.replaceKey,
  });

  const id = makeId('media');
  const asset: MediaAsset = stripUndefined({
    id,
    url: uploaded.url,
    name: (file.name || 'image').slice(0, 200),
    contentType: uploaded.contentType || file.type || 'image/jpeg',
    sizeBytes: Math.max(1, Math.min(5242880, Math.floor(uploaded.sizeBytes ?? file.size))),
    width: dims.width ?? uploaded.width,
    height: dims.height ?? uploaded.height,
    variant: opts.variant ?? 'general',
    storageProvider: uploaded.storageProvider,
    storagePath: uploaded.storagePath,
    storageKey: uploaded.storageKey,
    createdAt: new Date().toISOString(),
  });

  try {
    await setDoc(doc(db, 'mediaAssets', id), asset);
    return { asset, replacedOldKey: Boolean(uploaded.replacedOldKey) };
  } catch (err) {
    void deleteMediaFile({
      storageProvider: uploaded.storageProvider,
      storagePath: uploaded.storagePath,
      storageKey: uploaded.storageKey,
      url: uploaded.url,
      rollback: true,
    }).catch(() => {});
    handleFirestoreError(err, OperationType.CREATE, `mediaAssets/${id}`);
  }
}

export const firebaseCmsService: CmsService = {
  async getPublished(): Promise<SiteContent> {
    try {
      const snap = await getDoc(doc(db, 'cms', 'published'));
      if (snap.exists()) {
        return mergeSiteContentWithDefaults(snap.data() as Partial<SiteContent>, 'published');
      }
      return clone(DEFAULT_SITE_CONTENT);
    } catch (err) {
      if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.GET, 'cms/published');
      }
      return clone(DEFAULT_SITE_CONTENT);
    }
  },

  async getDraft(): Promise<SiteContent> {
    try {
      const snap = await getDoc(doc(db, 'cms', 'draft'));
      if (snap.exists()) {
        return mergeSiteContentWithDefaults(snap.data() as Partial<SiteContent>, 'draft');
      }
      const pub = await this.getPublished();
      return { ...pub, id: 'draft' };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'cms/draft');
    }
  },

  async saveDraft(content: SiteContent): Promise<SiteContent> {
    const now = new Date().toISOString();
    const curVer = Number.isFinite(Number(content.version)) ? Math.floor(Number(content.version)) : 0;
    const next = normalizeSiteContent(content, 'draft', {
      version: Math.max(1, curVer + 1),
      updatedAt: now,
    });
    try {
      await setDoc(doc(db, 'cms', 'draft'), next);
      return next;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cms/draft');
    }
  },

  async publish(content?: SiteContent): Promise<SiteContent> {
    const source = content ?? (await this.getDraft());
    const now = new Date().toISOString();
    const curVer = Number.isFinite(Number(source.version)) ? Math.floor(Number(source.version)) : 0;
    const nextVersion = Math.max(1, curVer + 1);
    const draftDoc = normalizeSiteContent(source, 'draft', {
      version: nextVersion,
      updatedAt: now,
      publishedAt: now,
    });
    const publishedDoc = normalizeSiteContent(source, 'published', {
      version: nextVersion,
      updatedAt: now,
      publishedAt: now,
    });
    try {
      await setDoc(doc(db, 'cms', 'draft'), draftDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cms/draft');
    }
    try {
      await setDoc(doc(db, 'cms', 'published'), publishedDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cms/published');
    }
    return publishedDoc;
  },
};

export const firebaseMediaService: MediaService = {
  async list(): Promise<MediaAsset[]> {
    try {
      const snap = await getDocs(query(collection(db, 'mediaAssets'), limit(200)));
      const items = snap.docs.map((d) => d.data() as MediaAsset);
      return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'mediaAssets');
    }
  },

  async upload(
    file: File,
    opts: { folder?: string; variant?: MediaAsset['variant']; replaceKey?: string } = {},
  ): Promise<MediaAsset> {
    const { asset } = await uploadAssetToR2AndFirestore(file, opts);
    return asset;
  },

  async replace(
    oldAsset: MediaAsset,
    file: File,
    opts: { folder?: string; variant?: MediaAsset['variant'] } = {},
  ): Promise<MediaAsset> {
    const oldKey = oldAsset.storageKey || oldAsset.storagePath;
    const inferredFolder = inferFolderFromKey(oldKey) ?? 'cms';
    const { asset: nextAsset, replacedOldKey } = await uploadAssetToR2AndFirestore(file, {
      folder: opts.folder ?? inferredFolder,
      variant: opts.variant ?? oldAsset.variant,
      replaceKey: oldKey,
    });
    if (replacedOldKey) {
      await deleteDoc(doc(db, 'mediaAssets', oldAsset.id)).catch(() => {});
    }
    return nextAsset;
  },

  async remove(asset: MediaAsset): Promise<void> {
    // Delete object storage first (server checks product/collection/CMS references and blocks 409 if in use)
    await deleteMediaFile({
      storageProvider: asset.storageProvider,
      storagePath: asset.storagePath,
      storageKey: asset.storageKey,
      url: asset.url,
    });
    try {
      await deleteDoc(doc(db, 'mediaAssets', asset.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `mediaAssets/${asset.id}`);
    }
  },

  async cleanupAbandoned(opts: { dryRun?: boolean; minAgeMinutes?: number } = {}) {
    return apiRequest('POST', '/admin/media/cleanup', {
      body: {
        dryRun: opts.dryRun ?? false,
        minAgeMinutes: opts.minAgeMinutes ?? 60,
      },
      requireAuthToken: true,
    });
  },
};
