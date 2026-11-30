/**
 * Image Database Utility (IndexedDB + API sync)
 * High capacity image storage for user posts, profile avatars, shop covers, and reviews.
 */

import { accountRequest, API_BASE_URL } from './accountApi';

const DB_NAME = 'MinimalSiteImageDB';
const DB_VERSION = 1;
const STORE_NAME = 'user_images';

let dbPromise = null;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Throws a user-friendly Error unless the file is a JPEG/PNG/WebP photo of at most 5 MB. */
export function validateImageFile(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP photos can be uploaded.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`Photos must be ${MAX_IMAGE_BYTES / (1024 * 1024)} MB or smaller.`);
  }
}

function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

/**
 * Save an uploaded image (Base64 data URL or File object) to IndexedDB and backend API.
 * @param {string|File} imageInput Base64 string or File object
 * @param {string} category 'post' | 'avatar' | 'shop_cover' | 'verification'
 * @returns {Promise<{id: string, url: string}>}
 */
export async function saveUploadedImage(imageInput, category = 'general') {
  const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let base64Data = '';

  if (typeof imageInput === 'string') {
    base64Data = imageInput;
  } else if (imageInput instanceof File || imageInput instanceof Blob) {
    validateImageFile(imageInput);
    base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(imageInput);
    });
  }

  const record = {
    id,
    dataUrl: base64Data,
    category,
    createdAt: new Date().toISOString(),
  };

  // 1. Save to local IndexedDB for instant offline-first high capacity storage
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
  } catch (err) {
    console.warn('Failed to save image to IndexedDB:', err);
  }

  // 2. Upload to the FastAPI backend (requires a signed-in user; server re-validates everything)
  try {
    const result = await accountRequest('/api/upload-image', {
      method: 'POST',
      body: JSON.stringify({
        image_base64: base64Data,
        category,
        filename: `${id}.jpg`,
      }),
    });
    const url = result.url?.startsWith('/') ? `${API_BASE_URL}${result.url}` : result.url;
    return { id: result.id || id, url: url || base64Data };
  } catch (err) {
    console.log('Backend upload optional fallback active:', err);
  }

  return { id, url: base64Data };
}

/**
 * Retrieve stored images by category from IndexedDB
 * @param {string} category Image Category
 * @returns {Promise<Array<{id: string, dataUrl: string, createdAt: string}>>}
 */
export async function getImagesByCategory(category) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('category');
    return new Promise((resolve) => {
      const request = index.getAll(category);
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

/**
 * Remove old cached images exceeding max limit to optimize IndexedDB storage efficiency
 * @param {number} maxCount Maximum number of images to retain per category
 */
export async function cleanupOldImages(maxCount = 50) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('createdAt');
    const request = index.getAllKeys();

    request.onsuccess = () => {
      const keys = request.result || [];
      if (keys.length > maxCount) {
        const keysToRemove = keys.slice(0, keys.length - maxCount);
        keysToRemove.forEach((k) => store.delete(k));
      }
    };
  } catch (err) {
    console.warn('Image DB cleanup skipped:', err);
  }
}

