import assert from "node:assert/strict";
import test from "node:test";

const launcher = await import("../src/utils/gameLauncher.js").catch(() => ({}));

class MemoryStorage {
  #values = new Map();

  get length() {
    return this.#values.size;
  }

  key(index) {
    return [...this.#values.keys()][index] ?? null;
  }

  getItem(key) {
    return this.#values.has(String(key)) ? this.#values.get(String(key)) : null;
  }

  setItem(key, value) {
    this.#values.set(String(key), String(value));
  }

  removeItem(key) {
    this.#values.delete(String(key));
  }

  clear() {
    this.#values.clear();
  }
}

class FailingStorage extends MemoryStorage {
  constructor(failOnWrite) {
    super();
    this.failOnWrite = failOnWrite;
    this.writeCount = 0;
  }

  setItem(key, value) {
    this.writeCount += 1;
    if (this.writeCount === this.failOnWrite) {
      throw new DOMException("Storage quota exceeded", "QuotaExceededError");
    }
    super.setItem(key, value);
  }
}

test("createCompatibleRandomUUID falls back to getRandomValues on HTTP", () => {
  assert.equal(typeof launcher.createCompatibleRandomUUID, "function");
  const cryptoSource = {
    getRandomValues(bytes) {
      bytes.set(Array.from({ length: 16 }, (_, index) => index));
      return bytes;
    },
  };

  assert.equal(
    launcher.createCompatibleRandomUUID(cryptoSource),
    "00010203-0405-4607-8809-0a0b0c0d0e0f",
  );
});

test("buildMultiGameFrameSrc encodes scope and account without exposing token data", () => {
  assert.equal(typeof launcher.buildMultiGameFrameSrc, "function");
  assert.equal(
    launcher.buildMultiGameFrameSrc("/helper/", {
      scopeId: "mg-0123456789abcdef0123456789abcdef",
      tokenId: "account / 一号",
    }),
    "/helper/game/index.html?scope=mg-0123456789abcdef0123456789abcdef&bin_id=account%20%2F%20%E4%B8%80%E5%8F%B7",
  );
});

test("readActiveMultiGameLaunch rejects malformed and wrong-version manifests", () => {
  assert.equal(typeof launcher.readActiveMultiGameLaunch, "function");
  const storage = new MemoryStorage();
  storage.setItem("multi-game_active_launch_v1", "not-json");
  assert.equal(launcher.readActiveMultiGameLaunch(storage), null);
  storage.setItem(
    "multi-game_active_launch_v1",
    JSON.stringify({ version: 2, sessions: [], failures: [] }),
  );
  assert.equal(launcher.readActiveMultiGameLaunch(storage), null);
});

test("readActiveMultiGameLaunch rejects duplicate scopes and inconsistent order", () => {
  const storage = new MemoryStorage();
  const scope = "mg-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const manifest = {
    version: 1,
    id: "launch-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdAt: 1,
    sessions: [
      { tokenId: "a", name: "A", scopeId: scope, order: 0 },
      { tokenId: "b", name: "B", scopeId: scope, order: 1 },
    ],
    failures: [],
  };
  storage.setItem("multi-game_active_launch_v1", JSON.stringify(manifest));
  assert.equal(launcher.readActiveMultiGameLaunch(storage), null);

  manifest.sessions[1].scopeId = "mg-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  manifest.sessions[1].order = 2;
  storage.setItem("multi-game_active_launch_v1", JSON.stringify(manifest));
  assert.equal(launcher.readActiveMultiGameLaunch(storage), null);
});

test("readActiveMultiGameLaunch rejects malformed failure entries", () => {
  const storage = new MemoryStorage();
  const manifest = {
    version: 1,
    id: "launch-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdAt: 1,
    sessions: [],
    failures: [null],
  };
  storage.setItem("multi-game_active_launch_v1", JSON.stringify(manifest));
  assert.equal(launcher.readActiveMultiGameLaunch(storage), null);

  manifest.failures = [
    { tokenId: "a", name: "A", reason: "unexpected-failure" },
  ];
  storage.setItem("multi-game_active_launch_v1", JSON.stringify(manifest));
  assert.equal(launcher.readActiveMultiGameLaunch(storage), null);
});

test("convertBinToLx preserves lx data and converts x data", () => {
  assert.equal(typeof launcher.convertBinToLx, "function");

  const lx = Uint8Array.from([112, 108, 1, 2, 3]);
  assert.deepEqual(launcher.convertBinToLx(lx.buffer), lx);

  const converted = launcher.convertBinToLx(
    Uint8Array.from([112, 120, 0, 0, 1, 2, 3, 4]).buffer,
    () => 0,
  );
  assert.equal(converted[0], 112);
  assert.equal(converted[1], 108);
  assert.ok(converted.length > 4);
});

test("prepareMultiGameLaunch seeds isolated accounts in display order and records failures", async () => {
  assert.equal(typeof launcher.prepareMultiGameLaunch, "function");
  const local = new MemoryStorage();
  const session = new MemoryStorage();
  const uuids = [
    "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    "11111111-1111-1111-1111-111111111111",
    "22222222-2222-2222-2222-222222222222",
  ];
  const buffers = new Map([
    ["a", Uint8Array.from([112, 108, 1, 2, 3]).buffer],
    ["b", Uint8Array.from([112, 108, 4, 5, 6]).buffer],
  ]);

  const result = await launcher.prepareMultiGameLaunch({
    tokens: [
      { id: "a", name: "账号 A" },
      { id: "missing", name: "缺失账号" },
      { id: "b", name: "账号 B" },
    ],
    getArrayBuffer: async (id) => buffers.get(id) ?? null,
    localStorage: local,
    sessionStorage: session,
    randomUUID: () => uuids.shift(),
    now: () => 1_788_343_200_000,
  });

  assert.deepEqual(
    result.launch.sessions.map(({ tokenId, scopeId, order }) => ({
      tokenId,
      scopeId,
      order,
    })),
    [
      {
        tokenId: "a",
        scopeId: "mg-11111111111111111111111111111111",
        order: 0,
      },
      {
        tokenId: "b",
        scopeId: "mg-22222222222222222222222222222222",
        order: 1,
      },
    ],
  );
  assert.deepEqual(result.failures, [
    { tokenId: "missing", name: "缺失账号", reason: "missing-bin" },
  ]);
  assert.deepEqual(result.launch.failures, result.failures);
  assert.equal(
    local.getItem("multi-game:mg-11111111111111111111111111111111:bin_data_a"),
    "706c010203",
  );
  assert.equal(
    local.getItem(
      "multi-game:mg-22222222222222222222222222222222:current_bin_id",
    ),
    "b",
  );
  assert.deepEqual(
    JSON.parse(
      local.getItem(
        "multi-game:mg-11111111111111111111111111111111:bin_file_list",
      ),
    ),
    [
      {
        id: "a",
        name: "账号 A",
        byteLength: 5,
        size: "0.0 KB",
        order: 0,
      },
    ],
  );
  assert.deepEqual(
    JSON.parse(session.getItem("multi-game_active_launch_v1")),
    result.launch,
  );
  assert.deepEqual(
    JSON.parse(local.getItem("multi-game_scope_registry_v1")),
    {
      a: "mg-11111111111111111111111111111111",
      b: "mg-22222222222222222222222222222222",
    },
  );
});

test("prepareMultiGameLaunch reuses each account scope so game settings persist", async () => {
  const local = new MemoryStorage();
  const buffers = new Map([
    ["a", Uint8Array.from([112, 108, 1, 2, 3]).buffer],
    ["b", Uint8Array.from([112, 108, 4, 5, 6]).buffer],
  ]);
  const uuids = [
    "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    "11111111-1111-1111-1111-111111111111",
    "22222222-2222-2222-2222-222222222222",
    "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    "33333333-3333-3333-3333-333333333333",
  ];

  const first = await launcher.prepareMultiGameLaunch({
    tokens: [
      { id: "a", name: "账号 A" },
      { id: "b", name: "账号 B" },
    ],
    getArrayBuffer: async (id) => buffers.get(id),
    localStorage: local,
    sessionStorage: new MemoryStorage(),
    randomUUID: () => uuids.shift(),
    now: () => 1,
  });
  const scopeA = first.launch.sessions[0].scopeId;

  // 模拟游戏内保存的参数写入隔离存储。
  local.setItem(`multi-game:${scopeA}:setting`, "arena-3");

  // 浏览器重启后 sessionStorage 为空，再次批量进入同一账号。
  const second = await launcher.prepareMultiGameLaunch({
    tokens: [{ id: "a", name: "账号 A" }],
    getArrayBuffer: async (id) => buffers.get(id),
    localStorage: local,
    sessionStorage: new MemoryStorage(),
    randomUUID: () => uuids.shift(),
    now: () => 2,
  });

  assert.equal(second.launch.sessions[0].scopeId, scopeA);
  assert.equal(local.getItem(`multi-game:${scopeA}:setting`), "arena-3");
  assert.equal(
    local.getItem(`multi-game:${scopeA}:bin_data_a`),
    "706c010203",
  );
  // 未被重新打开的账号记忆不受影响。
  assert.equal(
    local.getItem(
      `multi-game:mg-22222222222222222222222222222222:bin_data_b`,
    ),
    "706c040506",
  );
});

test("prepareMultiGameLaunch isolates a BIN read error from other accounts", async () => {
  const local = new MemoryStorage();
  const session = new MemoryStorage();
  const uuids = [
    "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    "11111111-1111-1111-1111-111111111111",
  ];

  const result = await launcher.prepareMultiGameLaunch({
    tokens: [
      { id: "broken", name: "读取失败" },
      { id: "ready", name: "可用账号" },
    ],
    getArrayBuffer: async (id) => {
      if (id === "broken") throw new Error("IndexedDB failed");
      return Uint8Array.from([112, 108, 7, 8]).buffer;
    },
    localStorage: local,
    sessionStorage: session,
    randomUUID: () => uuids.shift(),
    now: () => 1,
  });

  // 读取失败的账号不会消耗 scope，仅可用账号入册。
  assert.deepEqual(
    JSON.parse(local.getItem("multi-game_scope_registry_v1")),
    { ready: "mg-11111111111111111111111111111111" },
  );
  assert.deepEqual(
    result.launch.sessions.map((item) => item.tokenId),
    ["ready"],
  );
  assert.deepEqual(result.failures, [
    { tokenId: "broken", name: "读取失败", reason: "read-failed" },
  ]);
});

test("prepareMultiGameLaunch rolls back seeds and new scopes when localStorage writes fail", async () => {
  for (let failOnWrite = 1; failOnWrite <= 6; failOnWrite += 1) {
    const local = new FailingStorage(failOnWrite);
    const session = new MemoryStorage();
    const uuids = [
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      "11111111-1111-1111-1111-111111111111",
      "22222222-2222-2222-2222-222222222222",
    ];

    await assert.rejects(
      launcher.prepareMultiGameLaunch({
        tokens: [
          { id: "a", name: "账号 A" },
          { id: "b", name: "账号 B" },
        ],
        getArrayBuffer: async () => Uint8Array.from([112, 108, 1, 2, 3]).buffer,
        localStorage: local,
        sessionStorage: session,
        randomUUID: () => uuids.shift(),
        now: () => 1,
      }),
      { name: "QuotaExceededError" },
    );

    // 失败回滚后不残留任何种子数据，仅允许保留新建条目的注册表。
    for (let index = 0; index < local.length; index += 1) {
      assert.ok(
        local.key(index) === "multi-game_scope_registry_v1",
        `failed write ${failOnWrite}`,
      );
    }
    assert.equal(
      local.getItem(
        "multi-game:mg-11111111111111111111111111111111:bin_data_a",
      ),
      null,
    );
    assert.equal(session.getItem("multi-game_active_launch_v1"), null);
  }
});

test("prepareMultiGameLaunch keeps account memory when the manifest write fails", async () => {
  const local = new MemoryStorage();
  const session = new FailingStorage(1);
  const uuids = [
    "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    "11111111-1111-1111-1111-111111111111",
  ];

  await assert.rejects(
    launcher.prepareMultiGameLaunch({
      tokens: [{ id: "a", name: "账号 A" }],
      getArrayBuffer: async () => Uint8Array.from([112, 108, 1, 2, 3]).buffer,
      localStorage: local,
      sessionStorage: session,
      randomUUID: () => uuids.shift(),
      now: () => 1,
    }),
    { name: "QuotaExceededError" },
  );

  // 回滚移除本次写入的种子数据，并将新建的注册表条目回收。
  assert.equal(local.length, 1);
  assert.deepEqual(
    JSON.parse(local.getItem("multi-game_scope_registry_v1")),
    {},
  );
  assert.equal(
    local.getItem(
      "multi-game:mg-11111111111111111111111111111111:bin_data_a",
    ),
    null,
  );
  assert.equal(session.getItem("multi-game_active_launch_v1"), null);
});

test("clearMultiGameLaunch removes the manifest while keeping scoped memory", () => {
  assert.equal(typeof launcher.clearMultiGameLaunch, "function");
  const local = new MemoryStorage();
  const session = new MemoryStorage();
  const scope = "mg-33333333333333333333333333333333";
  local.setItem("multi-game_scope_registry_v1", JSON.stringify({ a: scope }));
  local.setItem(`multi-game:${scope}:current_bin_id`, "a");
  local.setItem(`multi-game:${scope}:setting`, "arena-3");
  local.setItem("bin_data_single-game", "keep");
  session.setItem(
    "multi-game_active_launch_v1",
    JSON.stringify({
      version: 1,
      id: "launch-44444444444444444444444444444444",
      createdAt: 1,
      sessions: [{ tokenId: "a", name: "A", scopeId: scope, order: 0 }],
      failures: [],
    }),
  );

  launcher.clearMultiGameLaunch({
    localStorage: local,
    sessionStorage: session,
  });

  assert.equal(local.getItem(`multi-game:${scope}:current_bin_id`), "a");
  assert.equal(local.getItem(`multi-game:${scope}:setting`), "arena-3");
  assert.equal(local.getItem("bin_data_single-game"), "keep");
  assert.equal(session.getItem("multi-game_active_launch_v1"), null);
});

test("closeMultiGameSession keeps account memory for the next launch", () => {
  assert.equal(typeof launcher.closeMultiGameSession, "function");
  const local = new MemoryStorage();
  const session = new MemoryStorage();
  const scopes = [
    "mg-11111111111111111111111111111111",
    "mg-22222222222222222222222222222222",
    "mg-33333333333333333333333333333333",
  ];
  const launch = {
    version: 1,
    id: "launch-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdAt: 1,
    sessions: scopes.map((scopeId, order) => ({
      tokenId: String.fromCharCode(97 + order),
      name: `账号 ${order + 1}`,
      scopeId,
      order,
    })),
    failures: [{ tokenId: "missing", name: "缺失账号", reason: "missing-bin" }],
  };
  session.setItem("multi-game_active_launch_v1", JSON.stringify(launch));
  for (const [index, scope] of scopes.entries()) {
    local.setItem(
      `multi-game:${scope}:current_bin_id`,
      launch.sessions[index].tokenId,
    );
    local.setItem(`multi-game:${scope}:setting`, `value-${index}`);
  }
  local.setItem("outside", "keep");

  const result = launcher.closeMultiGameSession({
    scopeId: scopes[1],
    localStorage: local,
    sessionStorage: session,
  });

  assert.deepEqual(
    result.sessions.map(({ tokenId, scopeId, order }) => ({
      tokenId,
      scopeId,
      order,
    })),
    [
      { tokenId: "a", scopeId: scopes[0], order: 0 },
      { tokenId: "c", scopeId: scopes[2], order: 1 },
    ],
  );
  assert.deepEqual(result.failures, launch.failures);
  assert.deepEqual(
    JSON.parse(session.getItem("multi-game_active_launch_v1")),
    result,
  );
  // 关闭窗口仅移除清单条目，账号的游戏参数记忆保留供下次启动使用。
  assert.equal(
    local.getItem(`multi-game:${scopes[1]}:current_bin_id`),
    "b",
  );
  assert.equal(local.getItem(`multi-game:${scopes[1]}:setting`), "value-1");
  assert.equal(local.getItem(`multi-game:${scopes[0]}:setting`), "value-0");
  assert.equal(local.getItem(`multi-game:${scopes[2]}:setting`), "value-2");
  assert.equal(local.getItem("outside"), "keep");
});

test("closeMultiGameSession keeps scoped data when the updated manifest cannot be saved", () => {
  const local = new MemoryStorage();
  const session = new FailingStorage(2);
  const scopeId = "mg-11111111111111111111111111111111";
  const launch = {
    version: 1,
    id: "launch-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdAt: 1,
    sessions: [{ tokenId: "a", name: "账号 A", scopeId, order: 0 }],
    failures: [],
  };
  session.setItem("multi-game_active_launch_v1", JSON.stringify(launch));
  local.setItem(`multi-game:${scopeId}:current_bin_id`, "a");

  assert.throws(
    () =>
      launcher.closeMultiGameSession({
        scopeId,
        localStorage: local,
        sessionStorage: session,
      }),
    { name: "QuotaExceededError" },
  );

  assert.deepEqual(
    JSON.parse(session.getItem("multi-game_active_launch_v1")),
    launch,
  );
  assert.equal(local.getItem(`multi-game:${scopeId}:current_bin_id`), "a");
});

test("moveMultiGameSession swaps adjacent sessions and persists their order", () => {
  const session = new MemoryStorage();
  const scopes = [
    "mg-11111111111111111111111111111111",
    "mg-22222222222222222222222222222222",
    "mg-33333333333333333333333333333333",
  ];
  session.setItem(
    "multi-game_active_launch_v1",
    JSON.stringify({
      version: 1,
      id: "launch-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      createdAt: 1,
      sessions: scopes.map((scopeId, order) => ({
        tokenId: String.fromCharCode(97 + order),
        name: `账号 ${order + 1}`,
        scopeId,
        order,
      })),
      failures: [],
    }),
  );

  const result = launcher.moveMultiGameSession({
    scopeId: scopes[1],
    direction: 1,
    sessionStorage: session,
  });

  assert.deepEqual(
    result.sessions.map(({ scopeId, order }) => ({ scopeId, order })),
    [
      { scopeId: scopes[0], order: 0 },
      { scopeId: scopes[2], order: 1 },
      { scopeId: scopes[1], order: 2 },
    ],
  );
  assert.deepEqual(
    JSON.parse(session.getItem("multi-game_active_launch_v1")),
    result,
  );
  assert.equal(
    launcher.moveMultiGameSession({
      scopeId: scopes[1],
      direction: 1,
      sessionStorage: session,
    }),
    null,
  );
});

test("removeMultiGameScope clears the account storage and registry entry", () => {
  const local = new MemoryStorage();
  const scope = "mg-11111111111111111111111111111111";
  local.setItem(
    "multi-game_scope_registry_v1",
    JSON.stringify({ a: scope, b: "mg-22222222222222222222222222222222" }),
  );
  local.setItem(`multi-game:${scope}:current_bin_id`, "a");
  local.setItem(`multi-game:${scope}:setting`, "arena-3");

  assert.equal(
    launcher.removeMultiGameScope({ tokenId: "a", localStorage: local }),
    true,
  );
  assert.equal(local.getItem(`multi-game:${scope}:current_bin_id`), null);
  assert.equal(local.getItem(`multi-game:${scope}:setting`), null);
  assert.deepEqual(
    JSON.parse(local.getItem("multi-game_scope_registry_v1")),
    { b: "mg-22222222222222222222222222222222" },
  );
  // 未知账号不报错、不清除。
  assert.equal(
    launcher.removeMultiGameScope({ tokenId: "zz", localStorage: local }),
    false,
  );
});

test("pruneMultiGameScopes deletes stored scopes of removed accounts only", () => {
  const local = new MemoryStorage();
  const staleScope = "mg-11111111111111111111111111111111";
  const activeScope = "mg-22222222222222222222222222222222";
  const orphanScope = "mg-33333333333333333333333333333333";
  local.setItem(
    "multi-game_scope_registry_v1",
    JSON.stringify({ gone: staleScope, kept: activeScope, ghost: orphanScope }),
  );
  local.setItem(`multi-game:${staleScope}:current_bin_id`, "gone");
  local.setItem(`multi-game:${staleScope}:setting`, "stale");
  local.setItem(`multi-game:${activeScope}:current_bin_id`, "kept");
  local.setItem(`multi-game:${activeScope}:setting`, "memory");

  assert.equal(
    launcher.pruneMultiGameScopes({
      tokenIds: ["kept"],
      localStorage: local,
    }),
    1,
  );
  assert.equal(local.getItem(`multi-game:${staleScope}:current_bin_id`), null);
  assert.equal(local.getItem(`multi-game:${staleScope}:setting`), null);
  assert.equal(local.getItem(`multi-game:${activeScope}:setting`), "memory");
  assert.deepEqual(
    JSON.parse(local.getItem("multi-game_scope_registry_v1")),
    { kept: activeScope, ghost: orphanScope },
  );
});

test("resolveMultiGameFrameMessage accepts only the matching same-origin iframe", () => {
  assert.equal(typeof launcher.resolveMultiGameFrameMessage, "function");
  const expectedSource = {};
  const frames = [{ scopeId: "mg-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }];
  const frameElements = new Map([
    [frames[0].scopeId, { contentWindow: expectedSource }],
  ]);
  const baseEvent = {
    origin: "https://helper.example",
    source: expectedSource,
    data: {
      channel: "multi-game",
      version: 1,
      type: "ready",
      scope: frames[0].scopeId,
    },
  };

  assert.deepEqual(
    launcher.resolveMultiGameFrameMessage({
      event: baseEvent,
      expectedOrigin: "https://helper.example",
      frames,
      frameElements,
    }),
    { scopeId: frames[0].scopeId, status: "ready" },
  );
  assert.equal(
    launcher.resolveMultiGameFrameMessage({
      event: { ...baseEvent, origin: "https://attacker.example" },
      expectedOrigin: "https://helper.example",
      frames,
      frameElements,
    }),
    null,
  );
  assert.equal(
    launcher.resolveMultiGameFrameMessage({
      event: { ...baseEvent, source: {} },
      expectedOrigin: "https://helper.example",
      frames,
      frameElements,
    }),
    null,
  );
  assert.equal(
    launcher.resolveMultiGameFrameMessage({
      event: { ...baseEvent, data: { ...baseEvent.data, type: "unknown" } },
      expectedOrigin: "https://helper.example",
      frames,
      frameElements,
    }),
    null,
  );
});

export { MemoryStorage };
