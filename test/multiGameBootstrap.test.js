import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const bootstrapScript = await readFile(
  new URL("../public/game/local-bootstrap.js", import.meta.url),
  "utf8",
);

const HEX = "706c010203"; // lx 头 + 数据
const EXPECTED_BASE64 = Buffer.from(HEX, "hex").toString("base64");

function makeStorage(backing) {
  return {
    getItem: (key) =>
      Object.prototype.hasOwnProperty.call(backing, key) ? backing[key] : null,
    setItem: (key, value) => {
      backing[key] = String(value);
    },
    removeItem: (key) => {
      delete backing[key];
    },
  };
}

// 运行 local-bootstrap.js，root 即沙箱 globalThis。
// expectedBinId 用于让存储隔离桥的安装回调还原出正确的未加前缀账号。
function runBootstrap({ search, localStorage, expectedBinId }) {
  const sessionBacking = {};
  const installCalls = [];
  const messages = [];
  const context = vm.createContext({
    URLSearchParams,
    btoa: (value) => Buffer.from(value, "binary").toString("base64"),
    Date,
    setTimeout: () => 0,
    location: { search, origin: "https://helper.example" },
    document: { body: { textContent: "" }, addEventListener() {} },
    localStorage: makeStorage(localStorage),
    sessionStorage: makeStorage(sessionBacking),
    fetch: () => Promise.resolve({ ok: true, json: () => ({}) }),
    parent: {
      postMessage: (payload) => messages.push(payload),
    },
    cc: {},
    MultiGameStorageBridge: {
      validateScope: () => true,
      createScopedStorageAdapter: () => {},
      install: (root, scope) => {
        installCalls.push(scope);
        // 模拟桥接后：按 scope 暴露未加前缀的账号键。
        root.localStorage = makeStorage({
          current_bin_id: expectedBinId,
          [`bin_data_${expectedBinId}`]: HEX,
        });
      },
    },
  });
  context.globalThis = context;

  vm.runInContext(bootstrapScript, context);

  return { context, installCalls, messages, sessionBacking };
}

test("single account seeds a session and stubs the /api/h5 context fetch", async () => {
  const { context, messages, sessionBacking } = runBootstrap({
    search: "",
    localStorage: { current_bin_id: "acc-1", "bin_data_acc-1": HEX },
    expectedBinId: "acc-1",
  });

  const session = JSON.parse(sessionBacking.xyfb_h5_session_v1);
  assert.match(session.cookieName, /^XYFB_H5_[A-Za-z0-9_-]{16,128}$/);
  assert.ok(session.expiresAt > Date.now());
  // 单账号不安装隔离桥、不向父窗口上报。
  assert.deepEqual(messages, []);

  const body = await (await context.fetch("/api/h5/sessions/context")).json();
  assert.equal(body.success, true);
  assert.equal(body.data.accountBase64, EXPECTED_BASE64);
  assert.ok(Array.isArray(body.data.scripts));
});

test("missing bin leaves the page untouched for session-gate to fail", () => {
  const { sessionBacking, installCalls } = runBootstrap({
    search: "",
    localStorage: {},
    expectedBinId: "",
  });
  assert.equal(sessionBacking.xyfb_h5_session_v1, undefined);
  assert.deepEqual(installCalls, []);
});

test("multi account installs the storage bridge and marks readiness", () => {
  const scope = "mg-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const { context, installCalls, messages } = runBootstrap({
    search: `?scope=${scope}&bin_id=acc-1`,
    localStorage: {
      [`multi-game:${scope}:current_bin_id`]: "acc-1",
      [`multi-game:${scope}:bin_data_acc-1`]: HEX,
    },
    expectedBinId: "acc-1",
  });

  assert.deepEqual(installCalls, [scope]);
  assert.equal(context.__MULTI_GAME_BRIDGE_READY__.scope, scope);
  assert.equal(context.__MULTI_GAME_BRIDGE_READY__.binId, "acc-1");
  // 场景未就绪（cc 为空对象），本轮不发送 ready。
  assert.deepEqual(messages, []);
});

test("multi account reports fatal without installing the bridge when seed missing", () => {
  const scope = "mg-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  const { context, installCalls, messages } = runBootstrap({
    search: `?scope=${scope}&bin_id=acc-9`,
    localStorage: {},
    expectedBinId: "acc-9",
  });

  assert.deepEqual(installCalls, []);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].channel, "multi-game");
  assert.equal(messages[0].type, "fatal");
  assert.equal(messages[0].code, "bridge-install-failed");
  assert.equal(context.__MULTI_GAME_BRIDGE_READY__, undefined);
});
