import { VaultCryptoError } from '../crypto/vaultCrypto';
import { GistSyncError } from '../sync/gistSync';
import { ZeroPasswordPolicyError, type Language } from '../types/vault';

const ZH: Record<string, string> = {
  MISSING_TOKEN: '请先填写 GitHub / Gitee 访问令牌（Token）。',
  AUTH_FAILED: '令牌验证失败：请确认 Token 有效，且勾选了 gist 权限。',
  NOT_FOUND: '找不到目标 Gist。清空 Gist ID 后重试，会自动查找或新建私有 Gist。',
  NETWORK_ERROR: '网络请求失败，请检查网络后重试。',
  CONFLICT: '本地和云端在上次同步后都改过了，请选择保留本地还是云端。',
  INVALID_REMOTE_DATA: '云端数据格式不正确，可能不是 IdentiDeck 的备份。',
  DECRYPTION_FAILED: '解密失败：口令不对，或数据已损坏。',
  LOCAL_CHANGED: '拉取期间本地有新的修改，为避免覆盖已取消。请再拉取一次。',
  EMPTY_PASSPHRASE: '请输入口令。',
  INVALID_ENVELOPE: '这不是有效的 IdentiDeck 加密备份文件。',
  CRYPTO_UNAVAILABLE: '当前浏览器不支持 Web Crypto，无法加解密（需要 HTTPS 或 localhost）。',
  INVALID_PLAIN_EXPORT: '文件不是有效的 IdentiDeck JSON 备份。',
};

const EN: Record<string, string> = {
  MISSING_TOKEN: 'Add your GitHub / Gitee access token first.',
  AUTH_FAILED: 'Token was rejected. Check it is valid and has the "gist" scope.',
  NOT_FOUND: 'Gist not found. Clear the Gist ID to auto-locate or create a private Gist.',
  NETWORK_ERROR: 'Network request failed. Check your connection and retry.',
  CONFLICT: 'Both local and cloud changed since the last sync. Choose which one to keep.',
  INVALID_REMOTE_DATA: 'Cloud data is malformed or is not an IdentiDeck backup.',
  DECRYPTION_FAILED: 'Decryption failed: wrong passphrase or corrupted data.',
  LOCAL_CHANGED: 'You edited something while pulling, so nothing was overwritten. Pull again.',
  EMPTY_PASSPHRASE: 'Enter a passphrase.',
  INVALID_ENVELOPE: 'Not a valid IdentiDeck encrypted backup.',
  CRYPTO_UNAVAILABLE: 'Web Crypto is unavailable here (needs HTTPS or localhost).',
  INVALID_PLAIN_EXPORT: 'Not a valid IdentiDeck JSON backup.',
};

/**
 * Turns sync / crypto / policy errors into a short message in the UI language.
 * Unknown errors fall back to `fallback` rather than leaking English internals.
 */
export function describeError(err: unknown, lang: Language, fallback: string): string {
  const table = lang === 'zh' ? ZH : EN;
  if (err instanceof GistSyncError || err instanceof VaultCryptoError) {
    const mapped = table[err.code];
    if (mapped) {
      // Keep the HTTP status hint for auth/network errors; it helps debugging.
      const m = err.message.match(/\((\d{3})\)|HTTP (\d{3})/);
      const status = m?.[1] ?? m?.[2];
      return status && (err.code === 'AUTH_FAILED' || err.code === 'NETWORK_ERROR') ? `${mapped} (HTTP ${status})` : mapped;
    }
  }
  if (err instanceof ZeroPasswordPolicyError) {
    return lang === 'zh'
      ? `文件里含有不允许保存的敏感字段（${err.offendingKeys.join(', ')}），已拒绝导入。`
      : `File contains forbidden secret fields (${err.offendingKeys.join(', ')}); import refused.`;
  }
  return fallback;
}
