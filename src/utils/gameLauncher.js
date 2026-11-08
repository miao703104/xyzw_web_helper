import lz4 from "lz4js";

export const MULTI_GAME_ACTIVE_LAUNCH_KEY = "multi-game_active_launch_v1";
// tokenId -> scopeId 的持久化映射，保证同一账号跨次启动复用隔离存储（保留游戏参数记忆）。
export const MULTI_GAME_SCOPE_REGISTRY_KEY = "multi-game_scope_registry_v1";

const SCOPE_PATTERN = /^mg-[a-f0-9]{32}$/;
const FAILURE_REASONS = new Set([
  "missing-bin",
  "read-failed",
  "convert-failed",
]);

function normalizeBaseUrl(baseUrl) {
  return String(baseUrl || "/").replace(/\/?$/, "/");
}

function extractKey(bytes) {
  return (
    (((bytes[2] >> 6) & 1) << 7) |
    (((bytes[2] >> 4) & 1) << 6) |
    (((bytes[2] >> 2) & 1) << 5) |
    ((bytes[2] & 1) << 4) |
    (((bytes[3] >> 6) & 1) << 3) |
    (((bytes[3] >> 4) & 1) << 2) |
    (((bytes[3] >> 2) & 1) << 1) |
    (bytes[3] & 1)
  );
}

function encodeKey(bytes, value) {
  bytes[2] =
    (bytes[2] & 0b10101010) |
    (((value >> 7) & 1) << 6) |
    (((value >> 6) & 1) << 4) |
    (((value >> 5) & 1) << 2) |
    ((value >> 4) & 1);
  bytes[3] =
    (bytes[3] & 0b10101010) |
    (((value >> 3) & 1) << 6) |
    (((value >> 2) & 1) << 4) |
    (((value >> 1) & 1) << 2) |
    (value & 1);
}

function xDecrypt(buffer) {
  const input = new Uint8Array(buffer);
  const key = extractKey(input);
  const output = new Uint8Array(input);
  for (let index = output.length; --index >= 4;) output[index] ^= key;
  return output.subarray(4);
}

function lxEncrypt(plain, random) {
  const compressed = lz4.compress(plain);
  const output = new Uint8Array(compressed.length);
  output.set(compressed);
  const key = 2 + ~~(random() * 248);
  for (let index = Math.min(output.length, 100); --index >= 0;) {
    output[index] ^= key;
  }
  output[0] = 112;
  output[1] = 108;
  encodeKey(output, key);
  return output;
}

export function createCompatibleRandomUUID(cryptoSource = globalThis.crypto) {
  if (typeof cryptoSource?.randomUUID === "function") {
    return cryptoSource.randomUUID();
  }
  if (typeof cryptoSource?.getRandomValues !== "function") {
    throw new TypeError("安全随机UUID生成不可用");
  }

  const bytes = new Uint8Array(16);
  cryptoSource.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}

function uuidHex(randomUUID) {
  const value = randomUUID().replaceAll("-", "").toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(value)) throw new Error("invalid UUID source");
  return value;
}

function storageKeys(storage) {
  const keys = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key !== null) keys.push(key);
  }
  return keys;
}

function readScopeRegistry(storage) {
  try {
    const parsed = JSON.parse(
      storage.getItem(MULTI_GAME_SCOPE_REGISTRY_KEY) || "null",
    );
    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed) ||
      Object.values(parsed).some(
        (scopeId) => typeof scopeId !== "string" || !SCOPE_PATTERN.test(scopeId),
      )
    ) {
      return {};
    }
    return { ...parsed };
  } catch {
    return {};
  }
}

function writeScopeRegistry(storage, registry) {
  try {
    storage.setItem(
      MULTI_GAME_SCOPE_REGISTRY_KEY,
      JSON.stringify(registry),
    );
  } catch {
    // 注册表持久化失败只影响记忆能力，不阻断启动流程。
  }
}

function removeScopeEntries(storage, scopeId) {
  const prefix = `multi-game:${scopeId}:`;
  for (const key of storageKeys(storage)) {
    if (key.startsWith(prefix)) {
      try {
        storage.removeItem(key);
      } catch {
        // Best-effort cleanup.
      }
    }
  }
}

function isSession(value) {
  return Boolean(
    value &&
    typeof value.tokenId === "string" &&
    value.tokenId.length > 0 &&
    typeof value.name === "string" &&
    SCOPE_PATTERN.test(value.scopeId) &&
    Number.isInteger(value.order) &&
    value.order >= 0,
  );
}

function hasValidSessionSequence(sessions) {
  if (!sessions.every(isSession)) return false;
  const scopes = new Set(sessions.map((session) => session.scopeId));
  const tokenIds = new Set(sessions.map((session) => session.tokenId));
  return (
    scopes.size === sessions.length &&
    tokenIds.size === sessions.length &&
    sessions.every((session, index) => session.order === index)
  );
}

function isFailure(value) {
  return Boolean(
    value &&
    typeof value.tokenId === "string" &&
    value.tokenId.length > 0 &&
    typeof value.name === "string" &&
    FAILURE_REASONS.has(value.reason),
  );
}

export function buildMultiGameFrameSrc(baseUrl, session) {
  const scope = encodeURIComponent(session.scopeId);
  const tokenId = encodeURIComponent(session.tokenId);
  // 新版 game 包只提供 index.html；本地引导层（local-bootstrap.js）
  // 通过 scope/bin_id 参数完成账号种入与存储隔离。
  return `${normalizeBaseUrl(baseUrl)}game/index.html?scope=${scope}&bin_id=${tokenId}`;
}

export function resolveMultiGameFrameMessage({
  event,
  expectedOrigin,
  frames,
  frameElements,
}) {
  if (event.origin !== expectedOrigin) return null;
  const payload = event.data;
  if (
    payload?.channel !== "multi-game" ||
    payload.version !== 1 ||
    !["ready", "fatal"].includes(payload.type)
  ) {
    return null;
  }

  const frame = frames.find((item) => item.scopeId === payload.scope);
  const element = frameElements.get(payload.scope);
  if (!frame || !element || event.source !== element.contentWindow) return null;
  return { scopeId: frame.scopeId, status: payload.type };
}

export function convertBinToLx(buffer, random = Math.random) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length > 4 && bytes[0] === 112 && bytes[1] === 108) {
    return bytes;
  }
  if (bytes.length > 4 && bytes[0] === 112 && bytes[1] === 120) {
    return lxEncrypt(xDecrypt(bytes), random);
  }
  return bytes;
}

export function readActiveMultiGameLaunch(storage) {
  try {
    const parsed = JSON.parse(
      storage.getItem(MULTI_GAME_ACTIVE_LAUNCH_KEY) || "null",
    );
    if (
      parsed?.version !== 1 ||
      typeof parsed.id !== "string" ||
      typeof parsed.createdAt !== "number" ||
      !Array.isArray(parsed.sessions) ||
      !hasValidSessionSequence(parsed.sessions) ||
      !Array.isArray(parsed.failures) ||
      !parsed.failures.every(isFailure)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearMultiGameLaunch({ sessionStorage }) {
  // 仅移除本次启动清单；各账号的隔离存储按注册表长期保留，
  // 以便下次批量进入同一账号时恢复游戏参数等设置。
  sessionStorage.removeItem(MULTI_GAME_ACTIVE_LAUNCH_KEY);
}

export function closeMultiGameSession({
  scopeId,
  localStorage,
  sessionStorage,
}) {
  const launch = readActiveMultiGameLaunch(sessionStorage);
  if (!launch) return null;

  const target = launch.sessions.find((session) => session.scopeId === scopeId);
  if (!target) return launch;

  const updatedLaunch = {
    ...launch,
    sessions: launch.sessions
      .filter((session) => session.scopeId !== scopeId)
      .map((session, order) => ({ ...session, order })),
  };
  sessionStorage.setItem(
    MULTI_GAME_ACTIVE_LAUNCH_KEY,
    JSON.stringify(updatedLaunch),
  );
  // 该账号的隔离存储（游戏参数、脚本数据等）保留在 localStorage 中，
  // 由账号与注册表的生命周期管理，关闭窗口不再清除记忆。
  return updatedLaunch;
}

export function moveMultiGameSession({ scopeId, direction, sessionStorage }) {
  const launch = readActiveMultiGameLaunch(sessionStorage);
  if (!launch || (direction !== -1 && direction !== 1)) return null;

  const currentIndex = launch.sessions.findIndex(
    (session) => session.scopeId === scopeId,
  );
  const targetIndex = currentIndex + direction;
  if (
    currentIndex < 0 ||
    targetIndex < 0 ||
    targetIndex >= launch.sessions.length
  ) {
    return null;
  }

  const sessions = [...launch.sessions];
  [sessions[currentIndex], sessions[targetIndex]] = [
    sessions[targetIndex],
    sessions[currentIndex],
  ];
  const updatedLaunch = {
    ...launch,
    sessions: sessions.map((session, order) => ({ ...session, order })),
  };
  sessionStorage.setItem(
    MULTI_GAME_ACTIVE_LAUNCH_KEY,
    JSON.stringify(updatedLaunch),
  );
  return updatedLaunch;
}

export async function prepareMultiGameLaunch({
  tokens,
  getArrayBuffer,
  localStorage,
  sessionStorage,
  randomUUID = createCompatibleRandomUUID,
  now = () => Date.now(),
}) {
  clearMultiGameLaunch({ sessionStorage });
  const launchId = `launch-${uuidHex(randomUUID)}`;
  const scopeRegistry = readScopeRegistry(localStorage);
  const previousRegistry = { ...scopeRegistry };
  const createdScopeIds = new Set();
  const usedScopeIds = new Set();
  const prepared = await Promise.all(
    tokens.map(async (token) => {
      let buffer;
      try {
        buffer = await getArrayBuffer(token.id);
      } catch {
        return {
          failure: {
            tokenId: token.id,
            name: token.name || "Token",
            reason: "read-failed",
          },
        };
      }

      if (!buffer) {
        return {
          failure: {
            tokenId: token.id,
            name: token.name || "Token",
            reason: "missing-bin",
          },
        };
      }

      try {
        return {
          token,
          originalSize: buffer.byteLength,
          bytes: convertBinToLx(buffer),
        };
      } catch {
        return {
          failure: {
            tokenId: token.id,
            name: token.name || "Token",
            reason: "convert-failed",
          },
        };
      }
    }),
  );

  const sessions = [];
  const failures = [];
  const localEntries = [];
  for (const result of prepared) {
    if (result.failure) {
      failures.push(result.failure);
      continue;
    }

    // 同一账号始终复用同一 scope，隔离存储跨次启动保留游戏参数记忆。
    let scopeId = scopeRegistry[result.token.id];
    if (!scopeId || usedScopeIds.has(scopeId)) {
      scopeId = `mg-${uuidHex(randomUUID)}`;
      scopeRegistry[result.token.id] = scopeId;
      if (!createdScopeIds.has(scopeId)) createdScopeIds.add(scopeId);
    }
    usedScopeIds.add(scopeId);
    const order = sessions.length;
    const name = result.token.name || "Token";
    const prefix = `multi-game:${scopeId}:`;
    const hex = Array.from(result.bytes, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");

    localEntries.push(
      [`${prefix}bin_data_${result.token.id}`, hex],
      [`${prefix}current_bin_id`, result.token.id],
      [
        `${prefix}bin_file_list`,
        JSON.stringify([
          {
            id: result.token.id,
            name,
            byteLength: result.originalSize,
            size: `${(result.originalSize / 1024).toFixed(1)} KB`,
            order: 0,
          },
        ]),
      ],
    );
    sessions.push({ tokenId: result.token.id, name, scopeId, order });
  }

  const launch = {
    version: 1,
    id: launchId,
    createdAt: now(),
    sessions,
    failures,
  };
  const serializedLaunch = JSON.stringify(launch);
  const attemptedLocalKeys = [];
  try {
    for (const [key, value] of localEntries) {
      attemptedLocalKeys.push(key);
      localStorage.setItem(key, value);
    }
    writeScopeRegistry(localStorage, scopeRegistry);
    sessionStorage.setItem(MULTI_GAME_ACTIVE_LAUNCH_KEY, serializedLaunch);
  } catch (error) {
    for (const key of attemptedLocalKeys.reverse()) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Continue best-effort rollback for the remaining scoped keys.
      }
    }
    // 写入失败时回收本次新建的 scope 并将注册表还原到启动前状态，
    // 已有账号的记忆存储保持原样不受影响。
    for (const scopeId of createdScopeIds) {
      removeScopeEntries(localStorage, scopeId);
    }
    writeScopeRegistry(localStorage, previousRegistry);
    try {
      sessionStorage.removeItem(MULTI_GAME_ACTIVE_LAUNCH_KEY);
    } catch {
      // Preserve the original storage error for the caller.
    }
    throw error;
  }
  return { launch, failures };
}

/**
 * 删除账号时同步移除其隔离存储与注册表条目，避免残留垃圾数据。
 */
export function removeMultiGameScope({ tokenId, localStorage }) {
  const registry = readScopeRegistry(localStorage);
  if (!(tokenId in registry)) return false;
  removeScopeEntries(localStorage, registry[tokenId]);
  delete registry[tokenId];
  writeScopeRegistry(localStorage, registry);
  return true;
}

/**
 * 清理注册表中已不在账号列表内的残留 scope（如在其他入口删除的账号）。
 * 仅删除存储条目，注册表元数据体积很小且误删代价高，予以保留。
 */
export function pruneMultiGameScopes({ tokenIds, localStorage }) {
  const owned = new Set(tokenIds);
  const registry = readScopeRegistry(localStorage);
  let removed = 0;
  for (const [tokenId, scopeId] of Object.entries(registry)) {
    if (owned.has(tokenId)) continue;
    if (localStorage.getItem(`multi-game:${scopeId}:current_bin_id`) === null) {
      continue;
    }
    removeScopeEntries(localStorage, scopeId);
    delete registry[tokenId];
    removed += 1;
  }
  if (removed > 0) writeScopeRegistry(localStorage, registry);
  return removed;
}
