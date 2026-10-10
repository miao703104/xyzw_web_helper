// ==UserScript==
// @name         版本绕过 + 网络注入（更新弹窗抑制 / Referer·UA 拦截 / authuser serverId 改写）
// @version      2
// @description  1) hook 游戏运行时版本检查与"更新客户端"弹窗，验证新玩法(盐场/蟠桃)在旧客户端下能否直接进入；2) 忠实移植参考启动器(runtime-patch.js)的网络拦截层：XMLHttpRequest 的 Referer/User-Agent 保留与覆盖、/login/authuser 请求体 serverId 改写。网络层全部"默认休眠 + 异常回退原始字节"，不影响正常登录。
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  var TAG = "[注入]";

  // ---------------------------------------------------------------------------
  // 配置：全部默认关闭 / 为空，只有你在页面里显式设置后才会生效。
  //   window.__versionBypassHeaders = { referer: "...", userAgent: "..." }
  //     -> 覆盖/补全游戏 XHR 的 Referer、User-Agent。
  //     注意：浏览器禁止脚本设置这两个头，纯 Web 下是空操作；
  //           只有在 Electron webRequest / worker 代理层里才会真正生效。
  //   window.__versionBypassServerMap = { "<fromId>": "<toId>" } 或 function(fromId){return toId}
  //     -> 改写 /login/authuser 请求体里的 serverId（多账号区服路由用），与版本问题无关。
  // ---------------------------------------------------------------------------
  function getHeaderOverride() {
    try {
      return window.__versionBypassHeaders || null;
    } catch (e) {
      return null;
    }
  }
  function getServerMap() {
    try {
      return window.__versionBypassServerMap || null;
    } catch (e) {
      return null;
    }
  }

  // ===========================================================================
  // 第一部分：版本检查 / 更新弹窗 hook
  // ===========================================================================
  var installed = {
    appVer: false, // AppVersionTask._checkVer
    updateDialog: false, // NativeCheckUpdateState._showUpdateDialog
    net: false, // XMLHttpRequest 拦截层
  };

  // 幂等地给某个原型方法安装替换实现，成功返回 true。
  function hookProto(proto, method, makeReplacement) {
    if (!proto || typeof proto[method] !== "function") return false;
    var orig = proto[method];
    if (orig.__versionBypassHooked__) return true; // 已装过
    var rep;
    try {
      rep = makeReplacement(orig);
    } catch (e) {
      return false;
    }
    if (typeof rep !== "function") return false;
    try {
      Object.defineProperty(rep, "__versionBypassHooked__", {
        value: true,
        configurable: true,
      });
    } catch (e) {}
    proto[method] = rep;
    return true;
  }

  // 1) AppVersionTask._checkVer -> 直接返回"无需更新"
  function tryHookAppVersionTask() {
    if (installed.appVer) return;
    try {
      var mod = window.__require("AppVersionTask");
      var C = mod && mod.AppVersionTask;
      if (!C || !C.prototype) return;
      var ok = hookProto(C.prototype, "_checkVer", function () {
        return function () {
          console.log(TAG + "AppVersionTask._checkVer 已强制返回 false(无需更新)");
          return Promise.resolve(false);
        };
      });
      if (ok) {
        installed.appVer = true;
        console.log(TAG + "✅ AppVersionTask._checkVer hook 成功");
      }
    } catch (e) {
      // 模块尚未加载，等待下次轮询
    }
  }

  // 2) NativeCheckUpdateState._showUpdateDialog -> 不弹更新框，尽量把状态机切回登录
  function tryHookUpdateDialog() {
    if (installed.updateDialog) return;
    try {
      var mod = window.__require("native-check-update");
      var C = mod && mod.NativeCheckUpdateState;
      if (!C || !C.prototype) return;
      var ok = hookProto(C.prototype, "_showUpdateDialog", function () {
        return function () {
          // 与原方案一致：清理 LRU 缓存，避免反复触发
          try {
            if (this && typeof this._clearLRUStorage === "function") {
              this._clearLRUStorage();
            }
          } catch (e) {}
          // 尝试用状态机把流程切回"游戏登录"，跳过更新弹窗
          try {
            var tc = window.__require("types-common");
            var GLogin = tc && tc.GameState && tc.GameState.GameLogin;
            if (
              this &&
              this.stateMachine &&
              typeof this.stateMachine.transition === "function" &&
              GLogin !== undefined
            ) {
              console.log(TAG + "抑制更新弹窗，状态机切回 GameLogin");
              return this.stateMachine.transition(GLogin);
            }
          } catch (e) {}
          console.log(TAG + "已抑制更新弹窗（无可用的状态机降级，直接吞掉）");
          return;
        };
      });
      if (ok) {
        installed.updateDialog = true;
        console.log(TAG + "✅ NativeCheckUpdateState._showUpdateDialog hook 成功");
      }
    } catch (e) {
      // 模块尚未加载，等待下次轮询
    }
  }

  // ===========================================================================
  // 第二部分：网络拦截层（Referer/User-Agent + authuser serverId）
  //   移植自参考 runtime-patch.js 的 _0x1ea4c9，改写为可读实现，且默认休眠。
  // ===========================================================================

  // 用游戏自身加密模块改写 authuser 请求体的 serverId；失败一律返回 null（回退原始字节）。
  // 依赖 __require("13") 暴露的 encMsg/decMsg + lz4XorEncode/lz4XorDecode
  // （即项目 wechatForceLogout.ts 已验证过的同一套 API）。
  function rewriteAuthUserBin(bytes, map) {
    try {
      var dm = window.__require && window.__require("13");
      if (!dm) return null;

      var codecs = { decrypt: dm.lz4XorDecode, encrypt: dm.lz4XorEncode };
      var decFn = dm.decMsg || dm.decryptMsg || dm.decodeMsg;
      var encFn = dm.encMsg || dm.encryptMsg;
      if (typeof decFn !== "function" || typeof encFn !== "function") return null;

      // 解出登录对象
      var obj = null;
      try {
        obj = decFn.call(dm, bytes, codecs);
      } catch (e) {
        return null;
      }
      if (!obj || typeof obj !== "object" || obj.serverId == null) return null;

      // 计算目标 serverId
      var cur = String(obj.serverId);
      var target = typeof map === "function" ? map(cur) : map[cur];
      if (target == null) return null;

      // 重新编码（保持其余字段不变）
      var next = {};
      for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) next[k] = obj[k];
      }
      next.serverId = Number(target);

      var out = encFn.call(dm, next, codecs);
      if (out instanceof Uint8Array) return out;
      if (out && out.byteLength != null) return new Uint8Array(out);
      return null;
    } catch (e) {
      return null; // 任何异常都回退原始字节，绝不破坏登录
    }
  }

  var netHookInstalled = false;
  function installNetworkHooks() {
    if (netHookInstalled) return;
    if (typeof XMLHttpRequest === "undefined") return;
    netHookInstalled = true;

    var origOpen = XMLHttpRequest.prototype.open;
    var origSend = XMLHttpRequest.prototype.send;
    var origSetHeader = XMLHttpRequest.prototype.setRequestHeader;

    // 暴露原生 send，供外部（参考里的 _originalSendXhr 用法）需要真实发送时使用。
    window._originalSendXhr = origSend;

    XMLHttpRequest.prototype.open = function (method, url) {
      try {
        this.__vb = { method: method, url: String(url || ""), headers: {} };
      } catch (e) {}
      return origOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
      var ln = String(name).toLowerCase();
      try {
        if (this.__vb && (ln === "referer" || ln === "user-agent")) {
          this.__vb.headers[ln] = value; // 记录，供 send 阶段兜底重设
        }
      } catch (e) {}

      // 覆盖：仅当显式配置了 __versionBypassHeaders 才改写（默认不动）。
      var ov = getHeaderOverride();
      if (ov) {
        if (ln === "referer" && ov.referer) {
          return origSetHeader.call(this, "Referer", ov.referer);
        }
        if (ln === "user-agent" && ov.userAgent) {
          return origSetHeader.call(this, "User-Agent", ov.userAgent);
        }
      }
      return origSetHeader.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function (body) {
      try {
        var meta = this.__vb;
        var ov = getHeaderOverride();

        // 若调用方没显式设置、但配置了覆盖，则补设（浏览器对禁止头可能忽略，代理层可生效）。
        if (ov) {
          if (ov.referer && !meta.headers["referer"]) {
            try {
              origSetHeader.call(this, "Referer", ov.referer);
            } catch (e) {}
          }
          if (ov.userAgent && !meta.headers["user-agent"]) {
            try {
              origSetHeader.call(this, "User-Agent", ov.userAgent);
            } catch (e) {}
          }
        }

        // authuser serverId 改写（默认休眠：未配置 map 时完全不介入）。
        var map = getServerMap();
        if (
          map &&
          /\/login\/authuser(\?|$)/.test(meta ? meta.url : "") &&
          body instanceof Uint8Array
        ) {
          var nb = rewriteAuthUserBin(body, map);
          if (nb) {
            console.log(TAG + "已改写 authuser serverId");
            body = nb;
          }
        }
      } catch (e) {
        // 忽略：保持原始 body 发送
      }
      return origSend.call(this, body);
    };

    installed.net = true;
    console.log(TAG + "✅ 网络拦截层已安装（Referer/UA 覆盖、authuser serverId 均默认休眠）");
  }

  // ===========================================================================
  // 安装 / 轮询
  // ===========================================================================
  function tryInstall() {
    // 网络层不依赖 __require，尽早装。
    installNetworkHooks();
    // 版本 hook 需要游戏模块加载，靠轮询等待。
    if (typeof window.__require !== "function") return;
    tryHookAppVersionTask();
    tryHookUpdateDialog();
  }

  // 这些模块在登录/进入主界面阶段才会被游戏加载，用轮询直到两个 hook 都装上或超时。
  var tries = 0;
  var MAX_TRIES = 600; // 600 * 300ms ≈ 3 分钟
  var timer = setInterval(function () {
    tries++;
    tryInstall();
    if ((installed.appVer && installed.updateDialog) || tries > MAX_TRIES) {
      clearInterval(timer);
      if (installed.appVer && installed.updateDialog) {
        console.log(TAG + "版本 hook 全部安装完成，停止轮询");
      } else {
        console.warn(TAG + "轮询结束但版本 hook 未满装:", installed);
      }
    }
  }, 300);

  // 首次尽早尝试一次
  tryInstall();

  // 暴露状态与手动开关，便于在控制台确认 / 调试。
  window.__versionBypass = {
    installed: installed,
    retry: tryInstall,
    // 需要伪装渠道时（例如 minigame）：
    //   __versionBypass.setHeaders({ referer: "...", userAgent: "..." })
    setHeaders: function (h) {
      window.__versionBypassHeaders = h || null;
    },
    // 需要多账号区服路由时：
    //   __versionBypass.setServerMap({ "27001": "27002" })
    setServerMap: function (m) {
      window.__versionBypassServerMap = m || null;
    },
  };
})();
