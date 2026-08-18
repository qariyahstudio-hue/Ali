import { GoogleGenAI } from "@google/genai";
import { GeminiApiKey, KeyValidationStatus, QuotaErrorLog, ApiKeyManagerStats } from "../types";

const STORAGE_KEYS_VAULT = 'chimp_gemini_keys_vault';
const STORAGE_QUOTA_LOGS = 'chimp_gemini_quota_logs';
const STORAGE_ACTIVE_PROJECT = 'chimp_gemini_active_project';

// Application Obfuscation Salt
const VAULT_SALT = 'CHIMP_STUDIO_AI_VIRAL_REEL_VAULT_2026';

/**
 * Obfuscate key for secure local storage
 */
const encryptKey = (plainKey: string): string => {
  if (!plainKey) return '';
  try {
    const saltChars = VAULT_SALT.split('').map((c) => c.charCodeAt(0));
    const saltVal = saltChars.reduce((a, b) => a ^ b, 0);
    return plainKey
      .split('')
      .map((c) => {
        const code = c.charCodeAt(0) ^ saltVal;
        return ('0' + Number(code).toString(16)).slice(-2);
      })
      .join('');
  } catch (e) {
    // Fallback base64
    return btoa(plainKey);
  }
};

/**
 * De-obfuscate key for runtime API usage
 */
const decryptKey = (cipherText: string): string => {
  if (!cipherText) return '';
  try {
    const saltChars = VAULT_SALT.split('').map((c) => c.charCodeAt(0));
    const saltVal = saltChars.reduce((a, b) => a ^ b, 0);
    const matches = cipherText.match(/.{1,2}/g);
    if (!matches) return '';

    return matches
      .map((hex) => parseInt(hex, 16) ^ saltVal)
      .map((charCode) => String.fromCharCode(charCode))
      .join('');
  } catch (e) {
    try {
      return atob(cipherText);
    } catch {
      return cipherText;
    }
  }
};

/**
 * Mask API key for secure UI presentation (never show full key in UI)
 */
export const maskApiKey = (key: string): string => {
  if (!key) return '';
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••••';
  const start = trimmed.substring(0, 6);
  const end = trimmed.substring(trimmed.length - 4);
  return `${start}...${end}`;
};

/**
 * Retrieve all configured API keys from the secure vault
 */
export const getApiKeys = (): GeminiApiKey[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS_VAULT);
    if (raw) {
      const parsed: GeminiApiKey[] = JSON.parse(raw);
      return parsed.map(k => ({
        ...k,
        key: decryptKey(k.key),
      }));
    }
  } catch (e) {
    console.error('Failed to load API keys from vault', e);
  }

  // Auto-seed default environment key if available
  const envKey = process.env.API_KEY || (process.env as any).GEMINI_API_KEY;
  if (envKey && envKey.trim()) {
    const defaultEntry: GeminiApiKey = {
      id: 'default-env-key',
      name: 'Default Environment Key',
      projectName: 'Default AI Studio Project',
      key: envKey.trim(),
      status: 'valid',
      statusMessage: 'Ready for viral generation',
      isActive: true,
      createdAt: Date.now(),
      successCount: 0,
      failureCount: 0,
    };
    saveRawKeys([defaultEntry]);
    return [defaultEntry];
  }

  return [];
};

/**
 * Save raw keys back to local storage securely encrypted
 */
const saveRawKeys = (keys: GeminiApiKey[]) => {
  try {
    const encrypted = keys.map(k => ({
      ...k,
      key: encryptKey(k.key),
    }));
    localStorage.setItem(STORAGE_KEYS_VAULT, JSON.stringify(encrypted));
  } catch (e) {
    console.error('Failed to save encrypted keys to vault', e);
  }
};

/**
 * Add a new Gemini API Key
 */
export const addApiKey = (
  name: string,
  projectName: string,
  key: string,
  setAsActive: boolean = false
): GeminiApiKey => {
  const cleanKey = key.trim();
  const cleanName = name.trim() || `API Key ${new Date().toLocaleDateString()}`;
  const cleanProject = projectName.trim() || 'Default Project';

  const currentKeys = getApiKeys();

  const newKeyItem: GeminiApiKey = {
    id: `key_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: cleanName,
    projectName: cleanProject,
    key: cleanKey,
    status: 'untested',
    isActive: setAsActive || currentKeys.length === 0,
    createdAt: Date.now(),
    successCount: 0,
    failureCount: 0,
  };

  let updatedKeys = [...currentKeys];
  if (newKeyItem.isActive) {
    updatedKeys = updatedKeys.map(k => ({ ...k, isActive: false }));
  }
  updatedKeys.push(newKeyItem);

  saveRawKeys(updatedKeys);
  return newKeyItem;
};

/**
 * Update an existing Gemini API Key
 */
export const updateApiKey = (
  id: string,
  updates: Partial<GeminiApiKey>
): GeminiApiKey => {
  const currentKeys = getApiKeys();
  const index = currentKeys.findIndex(k => k.id === id);
  if (index === -1) {
    throw new Error('API Key not found');
  }

  let updatedList = [...currentKeys];

  if (updates.isActive) {
    updatedList = updatedList.map(k => ({ ...k, isActive: false }));
  }

  const updatedItem: GeminiApiKey = {
    ...updatedList[index],
    ...updates,
    key: updates.key !== undefined ? updates.key.trim() : updatedList[index].key,
  };

  updatedList[index] = updatedItem;
  saveRawKeys(updatedList);
  return updatedItem;
};

/**
 * Delete an API Key
 */
export const deleteApiKey = (id: string): void => {
  const currentKeys = getApiKeys();
  const toDelete = currentKeys.find(k => k.id === id);
  const remaining = currentKeys.filter(k => k.id !== id);

  // If deleted key was active, activate the first remaining key
  if (toDelete?.isActive && remaining.length > 0) {
    remaining[0].isActive = true;
  }

  saveRawKeys(remaining);
};

/**
 * Set an API key as active
 */
export const setActiveApiKey = (id: string): void => {
  const currentKeys = getApiKeys();
  const updated = currentKeys.map(k => ({
    ...k,
    isActive: k.id === id,
  }));
  saveRawKeys(updated);
};

/**
 * Get the currently active API Key (or fallback to environment variable)
 */
export const getActiveApiKey = (): GeminiApiKey | null => {
  const keys = getApiKeys();
  const active = keys.find(k => k.isActive);
  if (active && active.key) {
    return active;
  }
  if (keys.length > 0) {
    return keys[0];
  }
  
  const envKey = process.env.API_KEY || (process.env as any).GEMINI_API_KEY;
  if (envKey) {
    return {
      id: 'env-default',
      name: 'System Default Key',
      projectName: 'Chimp Studio',
      key: envKey,
      status: 'valid',
      isActive: true,
      createdAt: Date.now(),
      successCount: 0,
      failureCount: 0,
    };
  }

  return null;
};

/**
 * Get next available working API key for auto-failover / rotation
 */
export const getNextAvailableApiKey = (excludeKeyId?: string, projectFilter?: string): GeminiApiKey | null => {
  const keys = getApiKeys();
  
  // Filter out excluded key and non-viable keys
  const candidates = keys.filter(k => {
    if (excludeKeyId && k.id === excludeKeyId) return false;
    if (projectFilter && projectFilter !== 'ALL' && k.projectName !== projectFilter) return false;
    // Don't pick keys known to have invalid authentication or permission denied
    if (k.status === 'invalid' || k.status === 'permission_denied') return false;
    return true;
  });

  if (candidates.length === 0) {
    // If no clean keys, try any other key not equal to excludeKeyId
    const fallback = keys.filter(k => k.id !== excludeKeyId);
    return fallback.length > 0 ? fallback[0] : null;
  }

  // Prefer valid & untested keys over quota-exhausted keys
  candidates.sort((a, b) => {
    const score = (k: GeminiApiKey) => {
      if (k.status === 'valid') return 3;
      if (k.status === 'untested') return 2;
      if (k.status === 'quota_exceeded') return 1;
      return 0;
    };
    return score(b) - score(a);
  });

  return candidates[0];
};

/**
 * Validate a Gemini API Key via a lightweight API test call
 */
export const validateGeminiApiKey = async (rawKey: string): Promise<{
  status: KeyValidationStatus;
  message: string;
  details?: string;
}> => {
  const cleanKey = rawKey.trim();
  if (!cleanKey) {
    return {
      status: 'invalid',
      message: 'API Key cannot be empty',
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cleanKey });
    
    // Perform lightweight probe
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: 'Ping',
      config: {
        maxOutputTokens: 2,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    if (response.text !== undefined) {
      return {
        status: 'valid',
        message: 'Valid • API Key verified and active',
      };
    }

    return {
      status: 'valid',
      message: 'Valid • Connected to Gemini API',
    };
  } catch (error: any) {
    const errString = String(error?.message || error || '').toLowerCase();
    const statusNumber = error?.status || error?.statusCode;

    if (
      statusNumber === 429 ||
      errString.includes('429') ||
      errString.includes('resource_exhausted') ||
      errString.includes('quota') ||
      errString.includes('rate limit')
    ) {
      return {
        status: 'quota_exceeded',
        message: 'Quota Exceeded • Rate limit reached (429 RESOURCE_EXHAUSTED)',
        details: error?.message,
      };
    }

    if (
      statusNumber === 403 ||
      errString.includes('403') ||
      errString.includes('permission_denied') ||
      errString.includes('permission')
    ) {
      return {
        status: 'permission_denied',
        message: 'Permission Denied • API key lacks required model permissions (403)',
        details: error?.message,
      };
    }

    if (
      statusNumber === 400 ||
      statusNumber === 401 ||
      errString.includes('api_key_invalid') ||
      errString.includes('invalid api key') ||
      errString.includes('invalid_argument') ||
      errString.includes('unauthenticated')
    ) {
      return {
        status: 'invalid',
        message: 'Invalid • API key is not recognized or expired (400/401)',
        details: error?.message,
      };
    }

    return {
      status: 'invalid',
      message: `Validation Error: ${error?.message || 'Connection probe failed'}`,
      details: error?.message,
    };
  }
};

/**
 * Record usage statistics for an API key
 */
export const recordKeyUsage = (keyId: string, success: boolean, error?: string): void => {
  const keys = getApiKeys();
  const index = keys.findIndex(k => k.id === keyId);
  if (index === -1) return;

  const keyItem = keys[index];
  keyItem.lastUsedAt = Date.now();

  if (success) {
    keyItem.successCount = (keyItem.successCount || 0) + 1;
    keyItem.status = 'valid';
    keyItem.statusMessage = 'Active & Operational';
  } else {
    keyItem.failureCount = (keyItem.failureCount || 0) + 1;
    keyItem.lastError = error;

    const errStr = (error || '').toLowerCase();
    if (errStr.includes('429') || errStr.includes('quota') || errStr.includes('resource_exhausted')) {
      keyItem.status = 'quota_exceeded';
      keyItem.statusMessage = 'Quota Exceeded (429)';
    } else if (errStr.includes('403') || errStr.includes('permission')) {
      keyItem.status = 'permission_denied';
      keyItem.statusMessage = 'Permission Denied (403)';
    } else if (errStr.includes('invalid') || errStr.includes('400') || errStr.includes('401')) {
      keyItem.status = 'invalid';
      keyItem.statusMessage = 'Invalid Key';
    }
  }

  saveRawKeys(keys);
};

/**
 * Record a Quota Error and Failover rotation event in history
 */
export const recordQuotaFailover = (
  failedKey: GeminiApiKey,
  nextKey: GeminiApiKey | null,
  error: any
): void => {
  try {
    const errString = String(error?.message || error || '').toLowerCase();
    let errorType: QuotaErrorLog['errorType'] = 'unknown';

    if (errString.includes('429') || errString.includes('quota') || errString.includes('resource_exhausted')) {
      errorType = 'quota_exceeded';
    } else if (errString.includes('403') || errString.includes('permission')) {
      errorType = 'permission_denied';
    } else if (errString.includes('invalid') || errString.includes('400') || errString.includes('401')) {
      errorType = 'invalid_key';
    } else if (errString.includes('rate')) {
      errorType = 'rate_limit';
    }

    const log: QuotaErrorLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      keyId: failedKey.id,
      keyName: failedKey.name,
      projectName: failedKey.projectName,
      timestamp: Date.now(),
      errorType,
      message: error?.message || 'Quota limit reached or request failed',
      rotatedToKeyId: nextKey?.id,
      rotatedToKeyName: nextKey?.name,
    };

    const history = getQuotaHistory();
    history.unshift(log);
    // Keep max 50 logs
    const trimmed = history.slice(0, 50);
    localStorage.setItem(STORAGE_QUOTA_LOGS, JSON.stringify(trimmed));
  } catch (e) {
    console.error('Failed to write quota failover log', e);
  }
};

/**
 * Retrieve Quota Error & Failover History
 */
export const getQuotaHistory = (): QuotaErrorLog[] => {
  try {
    const raw = localStorage.getItem(STORAGE_QUOTA_LOGS);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to read quota logs', e);
  }
  return [];
};

/**
 * Clear Quota History
 */
export const clearQuotaHistory = (): void => {
  localStorage.removeItem(STORAGE_QUOTA_LOGS);
};

/**
 * Get distinct list of project names
 */
export const getUniqueProjects = (): string[] => {
  const keys = getApiKeys();
  const projects = new Set<string>();
  keys.forEach(k => {
    if (k.projectName) projects.add(k.projectName.trim());
  });
  return Array.from(projects);
};

/**
 * Get aggregated statistics for the Key Usage Dashboard
 */
export const getApiKeyStats = (): ApiKeyManagerStats => {
  const keys = getApiKeys();
  const active = keys.find(k => k.isActive);

  const totalKeys = keys.length;
  const validKeys = keys.filter(k => k.status === 'valid').length;
  const exhaustedKeys = keys.filter(k => k.status === 'quota_exceeded').length;
  const failedKeys = keys.filter(k => k.status === 'invalid' || k.status === 'permission_denied').length;

  const totalRequests = keys.reduce((acc, k) => acc + (k.successCount || 0) + (k.failureCount || 0), 0);
  const successfulRequests = keys.reduce((acc, k) => acc + (k.successCount || 0), 0);
  const failedRequests = keys.reduce((acc, k) => acc + (k.failureCount || 0), 0);

  return {
    totalKeys,
    validKeys,
    exhaustedKeys,
    failedKeys,
    totalRequests,
    successfulRequests,
    failedRequests,
    activeKeyName: active?.name,
    activeProjectName: active?.projectName,
  };
};

/**
 * Active project filter persistence
 */
export const getSavedActiveProject = (): string => {
  return localStorage.getItem(STORAGE_ACTIVE_PROJECT) || 'ALL';
};

export const saveActiveProject = (project: string): void => {
  localStorage.setItem(STORAGE_ACTIVE_PROJECT, project);
};
