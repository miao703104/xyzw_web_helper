/**
 * 增强脚本注册桥（由 index.html 在 xh.js 之后加载）
 *
 * 作用：把内置的游戏增强脚本登记进「雪花」用户脚本管理器（xh.js），
 * 让每个脚本都以雪花原生面板的行显示出来，自带「开启 / 关闭」按钮
 * （即雪花列表里的 .script-toggle，显示为「运行中 / 已停止」）。
 *
 * 策略（依据你的选择：交给雪花统一管理 + 全部默认关闭 + 只做统一开关页）：
 *   1. index.html 不再静态 <script> 加载这些增强脚本；改由本桥注册。
 *   2. 首次注册时每个脚本 enabled=false（默认关闭），不会自动运行。
 *   3. 已存在（同一 id）则保留用户当前的开关状态，只在文件内容变化时刷新代码，
 *      绝不重复运行，也不覆盖用户对其它已导入脚本的开关。
 *   4. 开关的生效以「重新进入游戏」为准：雪花停用脚本后，只有 enabled=true 的脚本
 *      才会在下次进入时被 loadActiveScripts 自动运行。
 *
 * 依赖的雪花实现细节（public/game/xh.js，均为可读源码中的稳定成员）：
 *   window.scriptManager            // ScriptManager 单例
 *   scriptManager.scripts           // 当前脚本对象数组
 *   scriptManager.saveScripts()     // 持久化到 localStorage['userScripts']
 *   scriptManager.renderScriptList()// 重新渲染列表（含 .script-description）
 */
(function () {
  "use strict";

  if (window.__XYZW_REGISTRY_DONE__) return;
  window.__XYZW_REGISTRY_DONE__ = true;

  // 内置增强脚本清单。file 相对 index.html（游戏根目录）解析。
  var BUILTINS = [
    {
      id: "xyzw-salt-lineup",
      file: "./enhancements/salt-lineup.js",
      name: "盐场阵容 · 自动布阵",
      description:
        "进入俱乐部盐场（军团战）时，按内置方案自动配置出战阵容。开关后需重新进入游戏生效。",
    },
    {
      id: "xyzw-daily-lineup-plus",
      file: "./enhancements/daily-lineup-plus.js",
      name: "日常阵容增强 · 自动换阵",
      description:
        "日常关卡按玩法（格挡/点爆、毒爆、各国阵容等）自动切换推荐阵容。开关后需重新进入游戏生效。",
    },
    {
      id: "xyzw-star-challenge",
      file: "./enhancements/star-challenge.js",
      name: "一键星级挑战",
      description:
        "星级挑战一键自动挑战、连续推进。开关后需重新进入游戏生效。",
    },
    {
      id: "xyzw-peach-garden",
      file: "./enhancements/peach-garden.js",
      name: "蟠桃园自动布阵上船",
      description:
        "蟠桃园自动完成布阵并自动上船。开关后需重新进入游戏生效。",
    },
    {
      id: "xyzw-dungeon-sim",
      file: "./enhancements/dungeon-sim.js",
      name: "副本模拟",
      description:
        "副本 / 关卡模拟辅助工具。开关后需重新进入游戏生效。",
    },
    {
      id: "xyzw-block-login-popup",
      file: "./enhancements/block-login-popup.js",
      name: "屏蔽登录弹窗",
      description:
        "自动拦截并关闭登录后的促销 / 活动弹窗。开关后需重新进入游戏生效。",
    },
    {
      id: "xyzw-quench-cost",
      file: "./enhancements/quench-cost.js",
      name: "淬炼花费显示",
      description:
        "在装备淬炼界面显示每次淬炼的消耗明细。开关后需重新进入游戏生效。",
    },
    {
      id: "xyzw-repeat-click",
      file: "./enhancements/repeat-click.js",
      name: "长按 / 右键连点器",
      description:
        "触屏长按或鼠标右键触发连续点击（真实触摸通道）。开关后需重新进入游戏生效。",
    },
  ];

  function fetchText(url) {
    return fetch(url, { credentials: "same-origin" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      return res.text();
    });
  }

  // 等待雪花 ScriptManager 就绪（它在 DOMContentLoaded 时创建）。
  function waitForManager(timeoutMs) {
    return new Promise(function (resolve, reject) {
      var start = Date.now();
      (function tick() {
        if (window.scriptManager && Array.isArray(window.scriptManager.scripts)) {
          resolve(window.scriptManager);
          return;
        }
        if (Date.now() - start > (timeoutMs || 20000)) {
          reject(new Error("scriptManager 未就绪"));
          return;
        }
        setTimeout(tick, 200);
      })();
    });
  }

  function applyToManager(manager, entries) {
    var nowIso = new Date().toISOString();
    var changed = false;

    entries.forEach(function (b) {
      var existing = null;
      for (var i = 0; i < manager.scripts.length; i++) {
        if (manager.scripts[i] && manager.scripts[i].id === b.id) {
          existing = manager.scripts[i];
          break;
        }
      }

      if (existing) {
        // 已登记：保留用户的开关状态；仅在脚本文件内容变化时刷新代码，不重复运行。
        if (b.code && existing.code !== b.code) {
          existing.code = b.code;
          existing.codeSize = b.code.length;
          changed = true;
          console.log("[registry] 已更新内置脚本代码:", b.name);
        }
        return;
      }

      manager.scripts.push({
        id: b.id,
        name: b.name,
        version: b.version || "",
        author: "内置",
        fileName: b.file.replace(/^.*\//, ""),
        code: b.code || "",
        enabled: false, // 全部默认关闭
        description: b.description || "",
        metadata: { name: b.name, description: b.description || "" },
        createdAt: nowIso,
        iconHidden: false,
        codeSize: (b.code || "").length,
      });
      changed = true;
      console.log("[registry] 已注册内置脚本（默认关闭）:", b.name);
    });

    if (!changed) return;

    try {
      if (typeof manager.saveScripts === "function") manager.saveScripts();
    } catch (e) {
      console.warn("[registry] 保存脚本失败:", e);
    }
    try {
      if (typeof manager.renderScriptList === "function")
        manager.renderScriptList();
    } catch (e) {
      console.warn("[registry] 渲染列表失败:", e);
    }
  }

  // 读取全部脚本代码，然后注册。单个失败不影响其它。
  Promise.all(
    BUILTINS.map(function (b) {
      return fetchText(b.file)
        .then(function (code) {
          b.code = code;
          return true;
        })
        .catch(function (err) {
          console.warn("[registry] 读取脚本失败:", b.file, err);
          b.code = "";
          return false;
        });
    })
  )
    .then(function () {
      return waitForManager(20000);
    })
    .then(function (manager) {
      applyToManager(manager, BUILTINS);
    })
    .catch(function (err) {
      console.warn("[registry] 初始化未完成:", err);
    });
})();
