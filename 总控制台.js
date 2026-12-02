(function(){
  if (document.getElementById('yd_console_box')) { alert('控制台已存在'); return; }
  var __consoleDeadline = new Date(2026, 11, 6, 23, 59, 59, 999).getTime();
  function __consoleAllowed() { return Date.now() <= __consoleDeadline; }
  var STOP = { chest: false, artifact: false, norm: false, gold: false, gift: false };
  var ACTIVE = { chest: false, artifact: false, norm: false, gold: false };
  var UI_LOG_LIMIT = 120;
  var UI_RECORD_LIMIT = 20000;
  var UI_LOGS = [];
  var UI_LOG_RECORDS = [];
  var UI_CLICK_RECORDS = [];
  var UI_OPERATION_RECORDS = [];
  var UI_REFINE_DETAILS = [];
  var UI_OPERATION_EVENT_COUNT = 0;
  var UI_SESSION_STARTED_AT = Date.now();
  var UI_REPORT_MERGE_EVERY = {
    chestOpen: 100,
    chestSell: 100,
    soulRefine: 100,
    soulEvolve: 100
  };
  var UI_LOG_FILTER_KEY = "yd_ui_log_filters_v1";
  var UI_LOG_FILTERS = {
    normal: true,
    rateLimit: true,
    error: true
  };
  try {
    var savedLogFilters = JSON.parse(
      window.localStorage.getItem(UI_LOG_FILTER_KEY) || "{}"
    );
    ["normal", "rateLimit", "error"].forEach(function (type) {
      if (typeof savedLogFilters[type] === "boolean") {
        UI_LOG_FILTERS[type] = savedLogFilters[type];
      }
    });
  } catch (e) {}
  var UI_METRICS = {
    chestOpen: { label: "开箱", unit: "个", color: "#8fc6ff" },
    chestSell: { label: "出售装备", unit: "件", color: "#82d6c3" },
    artifactForge: { label: "神器锻造", unit: "次", color: "#ffb879" },
    artifactDecompose: { label: "神器分解", unit: "件", color: "#ff8f70" },
    normalDraw: { label: "普通十连", unit: "次", color: "#ffd67d" },
    goldDraw: { label: "黄金骰子", unit: "次", color: "#f2ca52" },
    diceBought: { label: "补购骰子", unit: "颗", color: "#a8d98f" },
    soulRefine: { label: "魂卡洗练", unit: "次", color: "#c6a8ff" },
    soulEvolve: { label: "魂卡淬炼", unit: "次", color: "#a890ff" },
    rateLimit: { label: "限频", unit: "次", color: "#ff9f5a" },
    error: { label: "异常", unit: "次", color: "#ff6b6b" }
  };
  var UI_STATS = {};
  Object.keys(UI_METRICS).forEach(function (key) { UI_STATS[key] = 0; });

  function uiNow() {
    var date = new Date();
    return [date.getHours(), date.getMinutes(), date.getSeconds()]
      .map(function (part) { return String(part).padStart(2, "0"); })
      .join(":");
  }

  function uiDurationText() {
    var seconds = Math.max(
      0,
      Math.floor((Date.now() - UI_SESSION_STARTED_AT) / 1000)
    );
    var minutes = Math.floor(seconds / 60);
    seconds %= 60;
    return minutes ? minutes + "分" + seconds + "秒" : seconds + "秒";
  }

  function pushBounded(list, item) {
    list.push(item);
    if (list.length > UI_RECORD_LIMIT) list.shift();
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function recordUiClick(button) {
    if (!button) return;
    var text = String(button.innerText || button.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
    pushBounded(UI_CLICK_RECORDS, {
      time: uiNow(),
      text: text || "(无文字按钮)",
      id: button.id || "",
      tag: button.tagName || "BUTTON"
    });
    renderUiStats();
  }

  function uiLogType(level, type) {
    if (type) return type;
    return level === "error" ? "error" : "normal";
  }

  function uiLog(message, level, type) {
    var entry = {
      time: uiNow(),
      message: String(message),
      level: level || "info",
      type: uiLogType(level, type)
    };
    UI_LOGS.push(entry);
    if (UI_LOGS.length > UI_LOG_LIMIT) UI_LOGS.shift();
    pushBounded(UI_LOG_RECORDS, entry);
    renderUiLog();
    renderUiStats();
  }

  function renderUiLog() {
    var logBox = document.getElementById("yd_log");
    if (!logBox) return;
    var colors = {
      info: "#9fd8ff",
      success: "#a8d98f",
      warn: "#ffd67d",
      error: "#ff8f80"
    };
    var typeLabels = {
      normal: "正常",
      rateLimit: "限频",
      error: "报错"
    };
    logBox.innerHTML = "";
    UI_LOGS.filter(function (entry) {
      return UI_LOG_FILTERS[entry.type] !== false;
    }).forEach(function (entry) {
      var row = document.createElement("div");
      row.style.cssText =
        "display:flex;gap:5px;padding:3px 0;border-bottom:1px solid #263126;" +
        "color:" + (colors[entry.level] || colors.info) +
        ";font:11px/1.35 monospace;";
      var time = document.createElement("span");
      time.style.cssText = "color:#788575;flex:none";
      time.textContent = entry.time;
      var type = document.createElement("span");
      type.style.cssText =
        "flex:none;padding:0 3px;border-radius:3px;background:#263126;color:" +
        (entry.type === "error" ? "#ff8f80" :
          entry.type === "rateLimit" ? "#ffb86b" : "#9fd8ff");
      type.textContent = typeLabels[entry.type] || "正常";
      var message = document.createElement("span");
      message.style.cssText = "min-width:0;word-break:break-all";
      message.textContent = entry.message;
      row.appendChild(time);
      row.appendChild(type);
      row.appendChild(message);
      logBox.appendChild(row);
    });
    logBox.scrollTop = logBox.scrollHeight;
  }

  function renderUiStats() {
    var statsBox = document.getElementById("yd_stats");
    if (!statsBox) return;
    var entries = Object.keys(UI_METRICS)
      .map(function (key) {
        return {
          key: key,
          value: Number(UI_STATS[key]) || 0,
          meta: UI_METRICS[key]
        };
      })
      .filter(function (entry) { return entry.value > 0; })
      .sort(function (a, b) { return b.value - a.value; });

    var summary =
      "<div style='display:grid;grid-template-columns:1fr auto;gap:4px;" +
      "margin-bottom:5px;color:#9b9f91;font-size:10px'>" +
      "<span>本次打开辅助 · 用时 " + uiDurationText() + "</span>" +
      "<span>点击 " + UI_CLICK_RECORDS.length + " · 操作 " +
      UI_OPERATION_EVENT_COUNT + " · 限频 " +
      (Number(UI_STATS.rateLimit) || 0) + "</span></div>";
    if (!entries.length) {
      statsBox.innerHTML = summary +
        "<div style='color:#788575;font-size:10px'>等待操作数据...</div>";
      return;
    }

    var max = Math.max.apply(
      null,
      entries.map(function (entry) { return entry.value; })
    );
    statsBox.innerHTML = summary +
      entries.slice(0, 7).map(function (entry) {
        var width = Math.max(3, Math.round(entry.value / max * 100));
        return (
          "<div style='display:grid;grid-template-columns:64px 1fr 66px;" +
          "gap:5px;align-items:center;margin:3px 0;font-size:10px'>" +
          "<span style='color:#c8c5b8'>" + entry.meta.label + "</span>" +
          "<span style='height:7px;border-radius:4px;background:#222d23;" +
          "overflow:hidden'><span style='display:block;width:" + width +
          "%;height:100%;background:" + entry.meta.color + "'></span></span>" +
          "<span style='text-align:right;color:" + entry.meta.color + "'>" +
          entry.value + " " + entry.meta.unit + "</span></div>"
        );
      }).join("");
  }

  function addUiMetric(key, count, message, level) {
    var amount = Number(count) || 0;
    if (Object.prototype.hasOwnProperty.call(UI_STATS, key)) {
      UI_STATS[key] += amount;
    }
    UI_OPERATION_EVENT_COUNT++;
    pushBounded(UI_OPERATION_RECORDS, {
      time: uiNow(),
      key: key,
      label: UI_METRICS[key] ? UI_METRICS[key].label : key,
      count: amount,
      message: message || "",
      level: level || "info"
    });
    if (message) {
      uiLog(
        message,
        level,
        key === "rateLimit"
          ? "rateLimit"
          : key === "error"
          ? "error"
          : "normal"
      );
    }
    renderUiStats();
  }

  function resetUiSession() {
    UI_LOGS = [];
    UI_LOG_RECORDS = [];
    UI_CLICK_RECORDS = [];
    UI_OPERATION_RECORDS = [];
    UI_REFINE_DETAILS = [];
    UI_OPERATION_EVENT_COUNT = 0;
    Object.keys(UI_STATS).forEach(function (key) { UI_STATS[key] = 0; });
    UI_SESSION_STARTED_AT = Date.now();
    var logBox = document.getElementById("yd_log");
    if (logBox) logBox.innerHTML = "";
    renderUiStats();
  }

  function renderStopSummary(prefix) {
    var parts = Object.keys(UI_METRICS)
      .map(function (key) {
        return { meta: UI_METRICS[key], value: Number(UI_STATS[key]) || 0 };
      })
      .filter(function (entry) { return entry.value > 0; })
      .map(function (entry) {
        return entry.meta.label + entry.value + entry.meta.unit;
      });
    var text = (prefix || "停止汇总") + " · 本次已打开" +
      uiDurationText() + " · 点击" + UI_CLICK_RECORDS.length +
      "次 · 操作" + UI_OPERATION_EVENT_COUNT + "条" +
      (parts.length ? " · " + parts.join(" · ") : " · 本次无已完成操作");
    uiLog(text, "warn");
    renderUiStats();
    return text;
  }

  function reportOperationRecords() {
    var output = [];
    var pending = {};

    function aggregate(key, bucket, remainder) {
      var meta = UI_METRICS[key] || { label: key, unit: "" };
      return {
        time: bucket.startTime === bucket.endTime
          ? bucket.startTime
          : bucket.startTime + " - " + bucket.endTime,
        label: meta.label + (remainder ? "（余量）" : "（合并）"),
        count: bucket.count,
        message:
          "合并" + bucket.events + "条记录，共" + bucket.count +
          meta.unit +
          (bucket.lastMessage ? "；最后：" + bucket.lastMessage : "")
      };
    }

    UI_OPERATION_RECORDS.forEach(function (record) {
      var threshold = UI_REPORT_MERGE_EVERY[record.key];
      if (!threshold) {
        output.push(record);
        return;
      }
      if (!pending[record.key]) {
        pending[record.key] = {
          count: 0,
          events: 0,
          startTime: record.time,
          endTime: record.time,
          lastMessage: ""
        };
      }
      var bucket = pending[record.key];
      bucket.count += record.count;
      bucket.events++;
      bucket.endTime = record.time;
      bucket.lastMessage = record.message || bucket.lastMessage;
      if (bucket.count >= threshold) {
        output.push(aggregate(record.key, bucket, false));
        delete pending[record.key];
      }
    });

    Object.keys(pending).forEach(function (key) {
      output.push(aggregate(key, pending[key], true));
    });
    return output;
  }

  function buildSessionReportHtml() {
    var metrics = Object.keys(UI_METRICS).map(function (key) {
      return {
        label: UI_METRICS[key].label,
        unit: UI_METRICS[key].unit,
        value: Number(UI_STATS[key]) || 0
      };
    });
    var metricRows = metrics.map(function (item) {
      return "<tr><td>" + escapeHtml(item.label) + "</td><td>" +
        item.value + " " + escapeHtml(item.unit) + "</td></tr>";
    }).join("");
    var clickRows = UI_CLICK_RECORDS.map(function (item, index) {
      return "<tr><td>" + (index + 1) + "</td><td>" +
        escapeHtml(item.time) + "</td><td>" + escapeHtml(item.text) +
        "</td><td>" + escapeHtml(item.id || "-") + "</td></tr>";
    }).join("") || "<tr><td colspan='4'>暂无点击记录</td></tr>";
    var operationRows = reportOperationRecords().map(function (item, index) {
      return "<tr><td>" + (index + 1) + "</td><td>" +
        escapeHtml(item.time) + "</td><td>" + escapeHtml(item.label) +
        "</td><td>" + item.count + "</td><td>" +
        escapeHtml(item.message || "-") + "</td></tr>";
    }).join("") || "<tr><td colspan='5'>暂无操作记录</td></tr>";
    var refineRows = UI_REFINE_DETAILS.map(function (item, index) {
      var current = "魂力：" + escapeHtml(item.baseCurrent) +
        "<br>觉醒：" + escapeHtml(item.awakeCurrent) +
        (item.divineCurrent !== "无"
          ? "<br>天赐：" + escapeHtml(item.divineCurrent)
          : "");
      var washed = "魂力：" + escapeHtml(item.baseWashed) +
        "<br>觉醒：" + escapeHtml(item.awakeWashed) +
        (item.divineWashed !== "无"
          ? "<br>天赐：" + escapeHtml(item.divineWashed)
          : "");
      return "<tr><td>" + (index + 1) + "</td><td>" +
        escapeHtml(item.time) + "</td><td>" + escapeHtml(item.mode) +
        "</td><td>" + escapeHtml(item.round) + "</td><td>" +
        escapeHtml(item.target) + "<br>" + escapeHtml(item.locks) +
        "</td><td>" + current + "</td><td>" + washed + "</td></tr>";
    }).join("") || "<tr><td colspan='7'>暂无洗练明细</td></tr>";
    var logSections = [
      { key: "normal", title: "正常日志" },
      { key: "rateLimit", title: "限频日志" },
      { key: "error", title: "报错日志" }
    ].filter(function (section) {
      return UI_LOG_FILTERS[section.key] !== false;
    }).map(function (section) {
      var rows = UI_LOG_RECORDS.filter(function (item) {
        if ((item.type || "normal") !== section.key) return false;
        if (section.key === "normal") {
          return item.level !== "info" ||
            /启动|结束|停止|汇总|就绪|材料不足|请求/.test(item.message);
        }
        return true;
      });
      var body = rows.map(function (item, index) {
        return "<tr class='" + escapeHtml(item.level) + "'><td>" +
          (index + 1) + "</td><td>" + escapeHtml(item.time) +
          "</td><td>" + escapeHtml(item.level) + "</td><td>" +
          escapeHtml(item.message) + "</td></tr>";
      }).join("") || "<tr><td colspan='4'>暂无记录</td></tr>";
      return "<h2>" + section.title + "（" + rows.length + "）</h2>" +
        "<table><thead><tr><th>#</th><th>时间</th><th>级别</th>" +
        "<th>内容</th></tr></thead><tbody>" + body + "</tbody></table>";
    }).join("");
    var generated = new Date().toLocaleString("zh-CN");
    return (
      "<!doctype html><html><head><meta charset='utf-8'>" +
      "<title>跃动辅助本次记录</title><style>" +
      "body{margin:20px;background:#111811;color:#e6e0cf;font:14px/1.5 sans-serif}" +
      "h1{color:#ffe6a8}h2{margin-top:28px;color:#9fd8ff}" +
      "table{border-collapse:collapse;width:100%;margin-top:8px}" +
      "th,td{border:1px solid #354231;padding:6px 8px;text-align:left;vertical-align:top}" +
      "th{background:#1e281d;color:#ffd67d}tr:nth-child(even){background:#172018}" +
      ".warn td{color:#ffd67d}.error td{color:#ff8f80}.success td{color:#a8d98f}" +
      ".cards{display:flex;gap:10px;flex-wrap:wrap}.card{padding:10px 14px;" +
      "border:1px solid #465141;border-radius:8px;background:#1c261b}" +
      "</style></head><body><h1>跃动辅助本次记录</h1>" +
      "<div class='cards'><div class='card'>打开时间：" +
      escapeHtml(new Date(UI_SESSION_STARTED_AT).toLocaleString("zh-CN")) +
      "</div><div class='card'>运行时长：" + escapeHtml(uiDurationText()) +
      "</div><div class='card'>点击总数：" + UI_CLICK_RECORDS.length +
      "</div><div class='card'>操作记录：" + UI_OPERATION_EVENT_COUNT +
      "</div><div class='card'>限频次数：" +
      (Number(UI_STATS.rateLimit) || 0) +
      "</div><div class='card'>洗练属性记录：" +
      UI_REFINE_DETAILS.length + "</div></div>" +
      "<h2>分类统计</h2><table><thead><tr><th>操作</th><th>数量</th></tr>" +
      "</thead><tbody>" + metricRows + "</tbody></table>" +
      "<h2>点击记录</h2><table><thead><tr><th>#</th><th>时间</th>" +
      "<th>按钮</th><th>ID</th></tr></thead><tbody>" + clickRows +
      "</tbody></table>" +
      "<h2>操作数据</h2><table><thead><tr><th>#</th><th>时间</th>" +
      "<th>类型</th><th>数量</th><th>说明</th></tr></thead><tbody>" +
      operationRows + "</tbody></table>" +
      "<p style='color:#9b9f91'>高频开箱、出售、洗练和淬炼按累计100个合并；" +
      "不足100的余量保留在最后。</p>" +
      "<h2>魂卡洗练明细</h2><table><thead><tr><th>#</th><th>时间</th>" +
      "<th>模式</th><th>次数</th><th>目标 / 锁定</th><th>洗练后属性</th>" +
      "<th>本次洗出</th></tr></thead><tbody>" + refineRows +
      "</tbody></table>" +
      logSections + "<p style='color:#788575'>生成时间：" +
      escapeHtml(generated) + "</p></body></html>"
    );
  }

  function openSessionReport() {
    var blob = new Blob(
      [buildSessionReportHtml()],
      { type: "text/html;charset=utf-8" }
    );
    var url = URL.createObjectURL(blob);
    var opened = window.open(url, "_blank");
    if (!opened) {
      var link = document.createElement("a");
      link.href = url;
      link.download = "跃动辅助记录_" +
        new Date().toISOString().replace(/[:.]/g, "-") + ".html";
      link.click();
    }
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function downloadSessionReport() {
    var blob = new Blob(
      [buildSessionReportHtml()],
      { type: "text/html;charset=utf-8" }
    );
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "跃动辅助记录_" +
      new Date().toISOString().replace(/[:.]/g, "-") + ".html";
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  var CHEST_SPEEDS = [1, 2, 3, 5];
  var CHEST_PROFILES = {
    1: { factor: 1, sellBatch: 20 },
    2: { factor: 1.2, sellBatch: 20 },
    3: { factor: 1.4, sellBatch: 25 },
    5: { factor: 1.5, sellBatch: 50 }
  };
  var CHEST_SPEED_KEY = "yd_chest_speed";
  var chestSpeed = 1;
  var chestLastResult = null;
  try {
    var savedChestSpeed = Number(window.localStorage.getItem(CHEST_SPEED_KEY));
    if (CHEST_SPEEDS.indexOf(savedChestSpeed) >= 0) chestSpeed = savedChestSpeed;
  } catch (e) {}

  function chestProfile() {
    return CHEST_PROFILES[chestSpeed] || CHEST_PROFILES[1];
  }

  function setChestSpeed(value) {
    if (CHEST_SPEEDS.indexOf(value) < 0) return;
    chestSpeed = value;
    try { window.localStorage.setItem(CHEST_SPEED_KEY, String(value)); } catch (e) {}
  }

  function chestDelay(ms) {
    return Math.max(0, Math.round((Number(ms) || 0) / chestProfile().factor));
  }

  function chestSellBatchSize(baseSize) {
    return Math.min(50, Math.max(Number(baseSize) || 1, chestProfile().sellBatch));
  }

  function chestSpeedText() {
    return "开箱倍速：" + chestSpeed + "x（实际约" + chestProfile().factor + "x）";
  }

  async function runChest() {
  chestLastResult = null;
  const chestRunStartedAt = Date.now();

  // ============================================================
  //                     可调参数
  //        以下时间单位全部为毫秒，1000 = 1秒
  // ============================================================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 100,

    // 每批优先尝试开启的宝箱数量
    boxesPerBatch: 50,

    // 每次出售请求最多提交多少件装备（倍速会放大，最高50件）
    sellBatchSize: 20,

    // 每批“开箱并出售”全部完成后，再等待多久开始下一批
    batchGapMs: 50,

    // 每次出售请求完成后等待多久，再提交下一批出售
    waitAfterSellMs: 50,

    // 服务端拒绝当前开箱数量后，降低数量重试前等待多久
    serverRejectRetryDelayMs: 250,

    // 开箱后等待装备列表同步的最长时间
    openListSyncTimeoutMs: 6000,

    // 等待装备列表同步时的轮询间隔
    openListPollMs: 80,

    // 服务器拒绝开箱数量时，依次尝试的较小数量
    fallbackCounts: [20, 15, 10, 5, 1],

    // 如果连续成功，批次间隔每次恢复多少毫秒
    adaptiveGapRecoveryMs: 5,

    // 触发一次限频后，批次间隔增加多少毫秒
    adaptiveGapIncreaseMs: 50,

    // 限频后批次间隔最大可以增加到多少毫秒
    maxAdaptiveBatchGapMs: 500,

    // 单次请求超过多久视为超时
    requestTimeoutMs: 15000,

    // 同一次操作遇到限频时最多重试几次
    maxRateLimitRetries: 6,

    // 首次限频等待时间，后续按2倍递增
    rateLimitBaseCooldownMs: 2000,

    // 单次限频最长等待时间
    rateLimitMaxCooldownMs: 60000,

    // 限频等待附加的随机抖动上限，避免同时撞频率限制
    rateLimitJitterMs: 300,

    // 是否遵守游戏当前宝箱阶级的单次开箱上限
    respectChestCapacity: true,

    // 数量被拒绝时，是否自动尝试 fallbackCounts
    fallbackWhenRejected: true,

    // 是否直接出售脚本开始前已有的未处理装备
    sellExistingEquipment: true,

    // 是否自动关闭开箱奖励弹窗
    closeRewardPopups: true,

    // 出售类型：0=出售，1=分解
    sellType: 0
  };
  // ============================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const model = G.OpenBoxModel;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const BOX_ITEM_ID = 10400000;

  let adaptiveBatchGapMs = CONFIG.batchGapMs;
  let rateLimitCount = 0;
  let openedBoxes = 0;
  let soldEquipment = 0;
  let completedBatches = 0;

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);
    const jitterMs = Math.floor(
      Math.random() * CONFIG.rateLimitJitterMs
    );

    // 游戏 RPC 已缓存服务端冷却时间；按剩余时间等待，避免固定多等1秒。
    if (serverWaitMs > 0) {
      return Math.min(
        CONFIG.rateLimitMaxCooldownMs,
        serverWaitMs + 100 + jitterMs
      );
    }

    const fallbackWaitMs =
      CONFIG.rateLimitBaseCooldownMs *
      Math.pow(2, attempt - 1);

    const limitedWaitMs = Math.min(
      CONFIG.rateLimitMaxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return limitedWaitMs + jitterMs;
  }

  function increaseBatchGapAfterLimit() {
    adaptiveBatchGapMs = Math.min(
      CONFIG.maxAdaptiveBatchGapMs,
      adaptiveBatchGapMs + CONFIG.adaptiveGapIncreaseMs
    );

    console.warn(
      `检测到限频，后续批次间隔调整为${adaptiveBatchGapMs}ms`
    );
  }

  function recoverBatchGapAfterSuccess() {
    adaptiveBatchGapMs = Math.max(
      CONFIG.batchGapMs,
      adaptiveBatchGapMs - CONFIG.adaptiveGapRecoveryMs
    );
  }

  function closeRewardPopups() {
    if (!CONFIG.closeRewardPopups) return;

    try {
      G.ViewManager.closeEasy("OpenBoxCommonGetRewardWin");
    } catch (error) {
      console.warn("关闭奖励弹窗失败:", error);
    }
  }

  function getBoxStock() {
    return Number(
      model.getItemCountById(BOX_ITEM_ID)
    ) || 0;
  }

  function getValidOpenList() {
    return (model.getOpenList() || []).filter(
      item => item && Number.isFinite(Number(item.uid))
    );
  }

  async function sendRpc(tag, payload, label) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            model.Rpc(tag, payload, resolve, reject);
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          addUiMetric(
            "rateLimit",
            1,
            `${label}触发限频，等待${waitMs}ms后重试`,
            "warn"
          );
          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          increaseBatchGapAfterLimit();
          await sleep(waitMs);
          continue;
        }

        return reply;
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(error, attempt);

          addUiMetric(
            "rateLimit",
            1,
            `${label}触发限频，等待${waitMs}ms后重试`,
            "warn"
          );
          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`,
            error
          );

          increaseBatchGapAfterLimit();
          await sleep(waitMs);
          continue;
        }

        // 开箱或出售超时后不自动重发，避免重复操作
        throw error;
      }
    }

    throw new Error(
      `${label}连续触发限频，达到最大重试次数`
    );
  }

  async function waitForOpenEquipment(stockBefore) {
    const startedAt = Date.now();

    while (
      Date.now() - startedAt <
      CONFIG.openListSyncTimeoutMs
    ) {
      const list = getValidOpenList();
      if (list.length > 0) return list;

      if (getBoxStock() < stockBefore) {
        await sleep(chestDelay(CONFIG.openListPollMs));
        continue;
      }

      await sleep(chestDelay(CONFIG.openListPollMs));
    }

    return getValidOpenList();
  }

  async function sellAllCurrentEquipment() {
    while (true) {
      const list = getValidOpenList();
      if (list.length === 0) return;

      const batch = list.slice(0, chestSellBatchSize(CONFIG.sellBatchSize));

      const uids = batch
        .map(item => Number(item.uid))
        .filter(uid => Number.isFinite(uid) && uid > 0);

      if (uids.length === 0) {
        throw new Error("装备UID无效，无法出售");
      }

      const reply = await sendRpc(
        10002,
        {
          uids,
          type: CONFIG.sellType,
          decomposes: []
        },
        "出售装备"
      );

      console.log("出售返回:", reply);

      if (
        !reply ||
        !Array.isArray(reply.uids) ||
        Number(reply.result) !== 0
      ) {
        throw new Error(
          `出售未完整成功: ${JSON.stringify(reply)}`
        );
      }

      const confirmed = new Set(
        reply.uids.map(uid => Number(uid))
      );

      if (confirmed.size !== uids.length) {
        throw new Error(
          `出售数量不一致：提交${uids.length}件，` +
          `确认${confirmed.size}件`
        );
      }

      const currentList = model.getOpenList();

      for (let i = currentList.length - 1; i >= 0; i--) {
        if (confirmed.has(Number(currentList[i].uid))) {
          currentList.splice(i, 1);
        }
      }

      soldEquipment += confirmed.size;

      console.log(
        `出售完成：本批${confirmed.size}件，` +
        `累计${soldEquipment}件`
      );
      addUiMetric(
        "chestSell",
        confirmed.size,
        `出售装备 ${confirmed.size} 件，累计 ${soldEquipment} 件`,
        "success"
      );

      closeRewardPopups();

      // 每次出售完成后等待
      await sleep(chestDelay(CONFIG.waitAfterSellMs));
    }
  }

  function buildCandidateCounts(
    requestedCount,
    chestCapacity
  ) {
    const candidates = [];

    const primaryCount = CONFIG.respectChestCapacity
      ? Math.min(requestedCount, chestCapacity)
      : requestedCount;

    candidates.push(primaryCount);

    if (CONFIG.fallbackWhenRejected) {
      [
        Math.min(requestedCount, chestCapacity),
        ...CONFIG.fallbackCounts
      ].forEach(count => {
        if (
          Number.isInteger(count) &&
          count > 0 &&
          count <= requestedCount &&
          !candidates.includes(count)
        ) {
          candidates.push(count);
        }
      });
    }

    return candidates;
  }

  async function tryOpenBoxes(
    requestedCount,
    chestCapacity
  ) {
    const candidates = buildCandidateCounts(
      requestedCount,
      chestCapacity
    );

    for (const count of candidates) {
      const stockBefore = getBoxStock();
      const listCountBefore = getValidOpenList().length;

      console.log(
        `尝试开启${count}个宝箱，` +
        `当前库存${stockBefore}个`
      );

      const reply = await sendRpc(
        10000,
        {
          count
        },
        `开启${count}个宝箱`
      );

      console.log("开箱返回:", reply);

      if (
        reply &&
        Number(reply.result) === 0 &&
        Array.isArray(reply.rewards)
      ) {
        addUiMetric(
          "chestOpen",
          count,
          `开箱成功 ${count} 个，库存剩余 ${getBoxStock()} 个`,
          "success"
        );
        return {
          count,
          reply
        };
      }

      const stockChanged =
        getBoxStock() < stockBefore;

      const listChanged =
        getValidOpenList().length > listCountBefore;

      // 回包异常，但服务端已实际扣箱或新增装备
      if (stockChanged || listChanged) {
        console.warn(
          "服务端返回异常结果，但库存或装备列表已经变化，" +
          "按成功处理"
        );

        return {
          count,
          reply
        };
      }

      const hasNextCandidate =
        candidates.indexOf(count) < candidates.length - 1;

      if (
        reply &&
        Number(reply.result) === 1 &&
        hasNextCandidate
      ) {
        console.warn(
          `服务端拒绝开启${count}个宝箱，` +
          `准备尝试较小数量`
        );

        // 服务端拒绝后，降低数量前等待
        await sleep(chestDelay(CONFIG.serverRejectRetryDelayMs));
        continue;
      }

      throw new Error(
        `开箱失败: ${JSON.stringify(reply)}`
      );
    }

    throw new Error("所有候选开箱数量均被服务端拒绝");
  }

  const existingEquipment = getValidOpenList();

  if (existingEquipment.length > 0) {
    if (!CONFIG.sellExistingEquipment) {
      console.error(
        `开始前已有${existingEquipment.length}件装备，` +
        "当前参数禁止自动出售"
      );
      return;
    }

    console.warn(
      `检测到${existingEquipment.length}件已有装备，` +
      "先按要求直接出售"
    );

    try {
      await sellAllCurrentEquipment();
    } catch (error) {
      console.error("出售已有装备失败，停止:", error);
      return;
    }
  }

  const initialStock = getBoxStock();
  const tier = model.getBoxTier();
  const chestCapacity =
    Number(model.getChestCount(tier)) || 1;

  console.log("开始连续开宝箱", {
    宝箱数量: initialStock,
    宝箱阶级: tier,
    当前单次上限: chestCapacity,
    每批期望数量: CONFIG.boxesPerBatch,
    开箱档位: `${chestSpeed}x`,
    实际倍率: `${chestProfile().factor}x`,
    批次间隔: `${chestDelay(CONFIG.batchGapMs)}ms`,
    出售间隔: `${chestDelay(CONFIG.waitAfterSellMs)}ms`,
    出售批量: chestSellBatchSize(CONFIG.sellBatchSize),
    已有装备已出售: existingEquipment.length
  });

  if (initialStock <= 0) {
    console.warn("当前没有宝箱");
    return;
  }

  // 没有总批次上限，一直运行到宝箱库存为0
  while (!STOP.chest) {
    beginLoggedOperation();

    const stockBefore = getBoxStock();

    if (stockBefore <= 0) {
      console.log("宝箱已经全部开完");
      break;
    }

    try {
      const requestedCount = Math.min(
        CONFIG.boxesPerBatch,
        stockBefore
      );

      const result = await tryOpenBoxes(
        requestedCount,
        chestCapacity
      );

      const equipment = await waitForOpenEquipment(
        stockBefore
      );

      if (
        getBoxStock() >= stockBefore &&
        equipment.length === 0
      ) {
        throw new Error(
          "宝箱库存和装备列表均未变化，停止以避免死循环"
        );
      }

      openedBoxes += result.count;
      completedBatches++;

      console.log(
        `开箱完成：本批${result.count}个，` +
        `累计${openedBoxes}个，` +
        `本批开出装备${equipment.length}件`
      );

      closeRewardPopups();

      // 每批开完立即出售
      await sellAllCurrentEquipment();

      if (getValidOpenList().length > 0) {
        throw new Error("出售后仍有装备残留，停止");
      }

      recoverBatchGapAfterSuccess();

      // 每批开箱并出售完成后等待
      await sleep(chestDelay(adaptiveBatchGapMs));
    } catch (error) {
      addUiMetric(
        "error",
        1,
        `第${completedBatches + 1}批异常：` + getErrorMessage(error),
        "error"
      );
      console.error(
        `第${completedBatches + 1}批异常，停止:`,
        error
      );
      break;
    }
  }

  try {
    if (getValidOpenList().length > 0) {
      console.warn("检测到残留装备，最后再出售一次");
      await sellAllCurrentEquipment();
    }
  } catch (error) {
    console.error("最后出售装备失败:", error);
  }

  console.log("开宝箱执行结束", {
    本次开箱数量: openedBoxes,
    完成批次: completedBatches,
    出售装备数量: soldEquipment,
    宝箱剩余: getBoxStock(),
    未处理装备: getValidOpenList().length,
    累计限频: rateLimitCount,
    开箱档位: `${chestSpeed}x`,
    实际倍率: `${chestProfile().factor}x`,
    最终批次间隔: `${chestDelay(adaptiveBatchGapMs)}ms`,
    最终出售批量: chestSellBatchSize(CONFIG.sellBatchSize)
  });
  chestLastResult = {
    openedBoxes,
    completedBatches,
    rateLimitCount,
    speed: chestSpeed,
    factor: chestProfile().factor,
    elapsedMs: Date.now() - chestRunStartedAt
  };

  }
  async function runArtifact() {

  // ============================================================
  //                     可调参数
  //        以下时间单位全部为毫秒，1000 = 1秒
  // ============================================================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    // 0 = 不限制次数，一直锻造到材料不足
    // 大于0时，只执行指定次数
    maxRuns: 0,

    // 是否勾选游戏中的“升级锻造”
    // false = 普通锻造
    // true  = 使用升级材料进行升级锻造
    upgradeArtifact: false,

    // 每完成一次“锻造并分解”后等待的时间
    gapMs: 50,

    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 100,

    // 单次请求最长等待时间
    requestTimeoutMs: 15000,

    // 遇到限频后的最大重试次数
    maxRateLimitRetries: 6,

    // 首次限频等待时间，后续按2倍递增
    rateLimitBaseCooldownMs: 2000,

    // 单次限频最长等待时间
    rateLimitMaxCooldownMs: 60000,

    // 限频等待附加的随机抖动上限
    rateLimitJitterMs: 300,

    // 冒烟测试模式
    // true 时只锻造1次并分解，不会持续运行
    dryRunOnce: false
  };
  // ============================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const artifactModel = G.ArtifactModel;
  const itemModel = G.OpenBoxModel;
  const messageCenter = G.MessageCenter;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const UPGRADE_ITEM_ID = 12800000;

  let completedRuns = 0;
  let rateLimitCount = 0;
  let totalSellRewards = [];

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);

    const fallbackWaitMs =
      CONFIG.rateLimitBaseCooldownMs *
      Math.pow(2, attempt - 1);

    const limitedWaitMs = Math.min(
      CONFIG.rateLimitMaxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return limitedWaitMs +
      Math.floor(Math.random() * CONFIG.rateLimitJitterMs);
  }

  async function sendRpc(tag, payload, label) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            artifactModel.Rpc(tag, payload, resolve, reject);
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          await sleep(waitMs);
          continue;
        }

        return reply;
      } catch (error) {
        if (!isRateLimited(error)) {
          throw error;
        }

        rateLimitCount++;
        const waitMs = rateLimitWaitMs(error, attempt);

        console.warn(
          `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
          `等待${waitMs}ms后重试`,
          error
        );

        await sleep(waitMs);
      }
    }

    throw new Error(
      `${label}连续限频，达到最大重试次数`
    );
  }

  function closeForgeTip() {
    try {
      G.ViewManager.closeEasy("ArtifactMakeRewardTip");
    } catch (_) {}
  }

  function syncForgeResult(reply, upgrade) {
    const artifact = reply?.artifact;

    if (
      !artifact ||
      !Number.isFinite(Number(artifact.uid)) ||
      !Number.isFinite(Number(artifact.id))
    ) {
      throw new Error(
        `锻造返回中没有有效神器: ${JSON.stringify(reply)}`
      );
    }

    const info = artifactModel._info;
    const artifactData = info?.artifactData;

    if (!artifactData || !Array.isArray(artifactData.artifacts)) {
      throw new Error("神器数据尚未加载，无法同步锻造结果");
    }

    if (Number(reply.level) >= 0) {
      artifactData.level = Number(reply.level);
    }

    if (Number(reply.exp) >= 0) {
      artifactData.exp = Number(reply.exp);
    } else {
      artifactData.exp +=
        Number(
          G.Config.KnightsArtifactBaseConfig.forgeExp
        ) || 0;
    }

    if (
      Array.isArray(reply.newMinerals) &&
      reply.newMinerals.length > 0
    ) {
      artifactModel.unlockNewMineHoleInfos(reply.newMinerals);
    }

    const existing = artifactModel.getArtifact(
      Number(artifact.uid)
    );

    if (!existing) {
      artifactData.artifacts.push(artifact);
    }

    try {
      messageCenter.dispatch(175);
    } catch (error) {
      console.warn("刷新锻造界面失败:", error);
    }

    closeForgeTip();

    console.log("锻造成功:", {
      uid: artifact.uid,
      id: artifact.id,
      upgrade
    });

    return artifact;
  }

  async function forgeOnce() {
    if (!artifactModel.checkData()) {
      throw new Error("神器数据尚未加载");
    }

    if (artifactModel.checkArtifactIsFull()) {
      throw new Error("神器背包已满，无法继续锻造");
    }

    if (!artifactModel.checkMaterialEnough()) {
      throw new Error("锻造材料不足");
    }

    if (CONFIG.upgradeArtifact) {
      const needCount =
        Number(artifactModel.getUpgradeItemNeedCount()) || 0;

      if (
        !itemModel.checkItemEnough(
          UPGRADE_ITEM_ID,
          needCount,
          false
        )
      ) {
        throw new Error("升级锻造材料不足");
      }
    }

    const reply = await sendRpc(
      10903,
      {
        upgrade: Boolean(CONFIG.upgradeArtifact)
      },
      "神器锻造"
    );

    console.log("锻造返回:", reply);

    if (
      !reply ||
      (reply.result && Number(reply.result) !== 0)
    ) {
      throw new Error(
        `锻造失败: ${JSON.stringify(reply)}`
      );
    }

    return syncForgeResult(
      reply,
      Boolean(CONFIG.upgradeArtifact)
    );
  }

  function removeLocalArtifact(uid) {
    const artifacts = artifactModel.getAllArtifact();
    const targetUid = Number(uid);

    for (let i = artifacts.length - 1; i >= 0; i--) {
      if (Number(artifacts[i].uid) === targetUid) {
        artifacts.splice(i, 1);
      }
    }

    try {
      messageCenter.dispatch(177);
    } catch (error) {
      console.warn("刷新神器列表失败:", error);
    }
  }

  async function decomposeArtifact(artifact) {
    const uid = Number(artifact.uid);

    if (!Number.isFinite(uid) || uid <= 0) {
      throw new Error("神器UID无效，无法分解");
    }

    const reply = await sendRpc(
      10905,
      {
        uids: [uid]
      },
      "神器分解"
    );

    console.log("分解返回:", reply);

    if (
      !reply ||
      (
        reply.result !== undefined &&
        Number(reply.result) !== 0
      ) ||
      !Array.isArray(reply.rewards)
    ) {
      throw new Error(
        `神器分解失败: ${JSON.stringify(reply)}`
      );
    }

    removeLocalArtifact(uid);

    totalSellRewards.push(...reply.rewards);

    console.log(
      `神器已分解：uid=${uid}，` +
      `奖励${reply.rewards.length}项`
    );

    return reply;
  }

  const initialArtifactCount =
    artifactModel.getAllArtifact().length;
  const initialInventoryMax =
    artifactModel.getArtifactInventoryMax();
  const initialMakeLevel =
    artifactModel.getMakeLv();

  console.log("开始自动锻造并分解神器", {
    锻造等级: initialMakeLevel,
    已有神器: initialArtifactCount,
    神器容量: initialInventoryMax,
    锻造模式: CONFIG.upgradeArtifact
      ? "升级锻造"
      : "普通锻造",
    最大次数: CONFIG.maxRuns === 0
      ? "直到材料耗尽"
      : CONFIG.maxRuns,
    间隔: `${CONFIG.gapMs}ms`
  });

  while (!STOP.artifact) {
    beginLoggedOperation();

    if (
      CONFIG.dryRunOnce &&
      completedRuns >= 1
    ) {
      console.log("冒烟测试完成，停止");
      break;
    }

    if (
      CONFIG.maxRuns > 0 &&
      completedRuns >= CONFIG.maxRuns
    ) {
      console.log(`已达到最大次数${CONFIG.maxRuns}，停止`);
      break;
    }

    try {
      console.log(
        `第${completedRuns + 1}次锻造开始`
      );

      const artifact = await forgeOnce();
      await decomposeArtifact(artifact);

      completedRuns++;
      addUiMetric(
        "artifactForge",
        1,
        `神器锻造成功，累计 ${completedRuns} 次`,
        "success"
      );
      addUiMetric(
        "artifactDecompose",
        1,
        `神器分解完成，累计 ${completedRuns} 件`,
        "success"
      );

      if (
        completedRuns === 1 ||
        completedRuns % CONFIG.logEvery === 0
      ) {
        console.log("当前累计", {
          完成次数: completedRuns,
          剩余材料足够:
            artifactModel.checkMaterialEnough(),
          神器数量:
            artifactModel.getAllArtifact().length,
          累计限频: rateLimitCount
        });
      }
    } catch (error) {
      addUiMetric(
        "error",
        1,
        `第${completedRuns + 1}次锻造或分解失败：` +
        getErrorMessage(error),
        "error"
      );
      console.error(
        `第${completedRuns + 1}次锻造或分解失败，停止:`,
        error
      );
      break;
    }

    await sleep(CONFIG.gapMs);
  }

  const rewardSummary = {};

  for (const reward of totalSellRewards) {
    const id = Number(reward?.id);
    const count = Number(reward?.count ?? reward?.num) || 0;

    if (!Number.isFinite(id) || id <= 0) continue;

    rewardSummary[id] =
      (rewardSummary[id] || 0) + count;
  }

  console.log("自动锻造执行结束", {
    完成次数: completedRuns,
    剩余神器:
      artifactModel.getAllArtifact().length,
    剩余材料足够:
      artifactModel.checkMaterialEnough(),
    累计限频: rateLimitCount,
    分解奖励汇总: rewardSummary
  });

  }
  async function runNormDice() {

  // ==================== 可调参数 ====================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    maxRounds: 10000,                // 最多执行多少轮十连
    drawCount: 10,                   // 每次抽取数量
    gapMs: 100,                      // 正常请求间隔
    maxAdaptiveGapMs: 500,           // 连续限频后的最大间隔

    autoClaimRewards: false,         // 是否自动领取进度奖励和免费骰子
    autoPurchase: true,              // 骰子不足时是否自动购买
    purchaseBatch: 9999,             // 每次尝试购买9999颗
    maxDiamondSpend: 5_000_000,      // 本次最多消耗500万钻石
    expectedDicePrice: 50,           // 每颗骰子预期50钻石

    maxRateLimitRetries: 6,          // 单次操作最多重试次数
    requestTimeoutMs: 12000,         // 单次请求超时
    baseCooldownMs: 2000,            // 首次限频等待
    maxCooldownMs: 60000,            // 单次最大冷却时间
    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 100
  };
  // ===================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const activityModel = G.OpenBoxActivityModel;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const getActivity = () => activityModel.GetActivityDataByType(36);

  let activity = getActivity();

  if (!activity) {
    console.error("未找到秘境寻宝活动，请先进入秘境寻宝页面");
    return;
  }

  let spentDiamonds = 0;
  let purchasedDice = 0;
  let adaptiveGapMs = CONFIG.gapMs;
  let consecutiveSuccess = 0;
  let rateLimitCount = 0;

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function isTimeout(value) {
    const text = getErrorMessage(value).toLowerCase();

    return (
      text.includes("request_timeout") ||
      text.includes("socket_unavailable") ||
      text.includes("timeout") ||
      text.includes("timed out")
    );
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function makeSnapshot() {
    const current = getActivity();
    const costItem = current?.getBaseConfig()?.cost;

    return {
      score: Number(current?.score) || 0,
      diceCount:
        costItem
          ? Number(G.OpenBoxModel.getItemCountById(costItem.id)) || 0
          : 0
    };
  }

  function stateChanged(before, after) {
    return (
      after.score !== before.score ||
      after.diceCount !== before.diceCount
    );
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);
    const fallbackWaitMs =
      CONFIG.baseCooldownMs * Math.pow(2, attempt - 1);

    const waitMs = Math.min(
      CONFIG.maxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return waitMs + Math.floor(Math.random() * 300);
  }

  function increaseGapAfterLimit() {
    adaptiveGapMs = Math.min(
      CONFIG.maxAdaptiveGapMs,
      adaptiveGapMs + Math.max(25, Math.round(adaptiveGapMs * 0.25))
    );

    console.warn(`后续请求间隔调整为${adaptiveGapMs}ms`);
  }

  function reduceGapAfterSuccess() {
    consecutiveSuccess++;

    if (consecutiveSuccess >= 50) {
      consecutiveSuccess = 0;
      adaptiveGapMs = Math.max(
        CONFIG.gapMs,
        adaptiveGapMs - 10
      );
    }
  }

  function closePopups() {
    const view = G.ViewManager;

    view.closeEasy("OpenBoxCommonGetRewardWin");

    setTimeout(() => {
      try {
        view.closeEasy("PleasanceGuessPanel");
        view.closeEasy("PleasanceGuessResultPanel");
        view.closeEasy("PleasanceGuessRewardPanel");
      } catch (error) {
        console.warn("关闭猜数弹窗失败:", error);
      }
    }, 0);
  }

  async function sendActivityRequest(
    module,
    index,
    label,
    checkStateAfterTimeout
  ) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      activity = getActivity() || activity;
      const before = makeSnapshot();

      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            activityModel.sendActivityReward(
              activity.id,
              module,
              index,
              0,
              resolve,
              reject
            );
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        return reply;
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(error, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`,
            error
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        if (checkStateAfterTimeout && isTimeout(error)) {
          console.error(
            `${label}请求超时，等待状态同步，不立即重发`
          );

          await sleep(2500);
          const after = makeSnapshot();

          if (stateChanged(before, after)) {
            console.warn(`${label}超时后状态发生变化，认定已执行`);
            return {
              result: 0,
              message: "confirmed_by_state_after_timeout",
              before,
              after
            };
          }

          throw new Error(
            `${label}超时且状态没有变化，停止以避免重复操作`
          );
        }

        throw error;
      }
    }

    return {
      result: -1,
      error: "rate_limited_retry_exhausted"
    };
  }

  async function claimFreeDice() {
    if (!CONFIG.autoClaimRewards) return;
    if (typeof activity.getPoolSaveDiceCount !== "function") return;
    if (activity.getPoolSaveDiceCount() <= 0) return;

    console.log("领取已恢复的免费骰子");

    const reply = await sendActivityRequest(
      5,
      0,
      "领取免费骰子",
      false
    );

    console.log("免费骰子领取结果:", reply);
    await sleep(150);
  }

  async function claimMilestoneRewards() {
    if (!CONFIG.autoClaimRewards) return;

    for (let count = 0; count < 100; count++) {
      activity = getActivity() || activity;

      const nextStep = activity.getFirstUnclaimedBoxStep();
      const score = Number(activity.getStep()) || 0;

      // 当前没有达到下一档奖励
      if (nextStep > score) break;

      console.log(`领取寻宝进度奖励，档位：${nextStep}`);

      const reply = await sendActivityRequest(
        2,
        nextStep,
        `领取${nextStep}档奖励`,
        false
      );

      console.log("进度奖励领取结果:", reply);

      if (
        !reply ||
        (
          reply.result !== 0 &&
          reply.message !== "pleasance_milestone_already_claimed"
        )
      ) {
        console.warn("进度奖励领取失败，停止领取");
        break;
      }

      await sleep(180);
    }
  }

  async function claimAllAvailableRewards() {
    if (!CONFIG.autoClaimRewards) return;

    await claimFreeDice();
    await claimMilestoneRewards();

    // 进度宝箱也可能触发奖励弹窗
    await closePopups();
  }

  async function buyDice(requestedCount) {
    if (!CONFIG.autoPurchase) {
      console.warn("自动购买骰子已关闭");
      return false;
    }

    const base = activity.getBaseConfig();
    const shopId = base.shop;
    const goods = G.Config.KnightsShopGoodsConfig?.[shopId];
    const unitPrice = Number(goods?.costCount?.[0]);

    // 仅允许普通钻石兑换骰子
    if (
      !goods ||
      Number(goods.payId) > 0 ||
      !Array.isArray(goods.costId) ||
      goods.costId.length !== 1 ||
      Number(goods.costId[0]) !== 10300000 ||
      Number(goods.showAwardType) !== Number(base.cost.id) ||
      Number(goods.count) !== 1
    ) {
      console.error("购买配置不是钻石兑换骰子，停止补购", {
        shopId,
        goods
      });
      return false;
    }

    if (unitPrice !== CONFIG.expectedDicePrice) {
      console.error(
        `骰子当前价格是${unitPrice}钻，` +
        `不是预期的${CONFIG.expectedDicePrice}钻`
      );
      return false;
    }

    const remainingBudget =
      CONFIG.maxDiamondSpend - spentDiamonds;

    const diamonds =
      Number(G.OpenBoxModel.getItemCountById(10300000)) || 0;

    let remainingShopLimit = Number.POSITIVE_INFINITY;

    if (Number(goods.limit) > 0) {
      const records =
        G.OpenBoxModel.info?.rechargeinfo?.records || [];

      const record = records.find(
        row => Number(row.id) === Number(shopId)
      );

      const alreadyBought = Number(record?.count) || 0;

      remainingShopLimit = Math.max(
        0,
        Number(goods.limit) - alreadyBought
      );
    }

    const affordableCount = Math.floor(
      Math.min(remainingBudget, diamonds) / unitPrice
    );

    const purchaseCount = Math.min(
      requestedCount,
      affordableCount,
      remainingShopLimit
    );

    if (!Number.isInteger(purchaseCount) || purchaseCount <= 0) {
      console.error("钻石、预算或商店限购不足，停止补购", {
        剩余预算: remainingBudget,
        当前钻石: diamonds,
        剩余商店限购: remainingShopLimit
      });
      return false;
    }

    const totalCost = purchaseCount * unitPrice;

    console.log(
      `补购${purchaseCount}颗骰子，消耗${totalCost}钻石`
    );

    const reply = await new Promise((resolve, reject) => {
      G.OpenBoxModel.Rpc(
        10020,
        {
          index: shopId,
          count: purchaseCount
        },
        resolve,
        reject
      );
    });

    console.log("购买返回:", reply);

    if (!reply || reply.result !== 0) {
      console.error("购买骰子失败:", reply);
      return false;
    }

    const granted = (reply.items || []).reduce((sum, item) => {
      return sum + (
        item && Number(item.id) === Number(base.cost.id)
          ? Number(item.count) || 0
          : 0
      );
    }, 0);

    if (granted !== purchaseCount) {
      console.error(
        `购买结果异常：到账${granted}颗，预期${purchaseCount}颗`
      );
      return false;
    }

    spentDiamonds += totalCost;
    purchasedDice += purchaseCount;

    G.OpenBoxModel.recordGoodsId?.(
      shopId,
      purchaseCount
    );
    addUiMetric(
      "diceBought",
      purchaseCount,
      `补购骰子 ${purchaseCount} 颗，消耗 ${totalCost} 钻石`,
      "success"
    );

    console.log(
      `补购成功：累计${purchasedDice}颗，` +
      `累计消耗${spentDiamonds}钻石`
    );

    return true;
  }

  console.log("开始普通骰子十连", {
    活动ID: activity.id,
    是否领取奖励: CONFIG.autoClaimRewards,
    是否自动购买: CONFIG.autoPurchase,
    钻石预算: CONFIG.maxDiamondSpend,
    初始间隔: `${adaptiveGapMs}ms`
  });

  closePopups();
  await claimAllAvailableRewards();

  for (let i = 1; i <= CONFIG.maxRounds; i++) {
    beginLoggedOperation();

    if (STOP.norm) {
      console.warn(`已手动停止，在第${i}轮之前`);
      break;
    }

    activity = getActivity() || activity;

    const base = activity.getBaseConfig();
    const costItem = base.cost;
    const required =
      (Number(costItem.count) || 1) * CONFIG.drawCount;

    let currentDice =
      Number(G.OpenBoxModel.getItemCountById(costItem.id)) || 0;

    if (currentDice < required) {
      console.warn(
        `骰子不足：需要${required}颗，当前${currentDice}颗`
      );

      if (!(await buyDice(CONFIG.purchaseBatch))) {
        console.error("无法补购骰子，停止");
        break;
      }

      await sleep(300);

      currentDice =
        Number(G.OpenBoxModel.getItemCountById(costItem.id)) || 0;

      if (currentDice < required) {
        console.error("补购后骰子仍然不足，停止");
        break;
      }
    }

    try {
      const reply = await sendActivityRequest(
        0,
        CONFIG.drawCount,
        "普通十连",
        true
      );

      reduceGapAfterSuccess();

      if (
        i === 1 ||
        i % CONFIG.logEvery === 0 ||
        adaptiveGapMs !== CONFIG.gapMs
      ) {
        console.log(
          `第${i}/${CONFIG.maxRounds}次十连`,
          {
            result: reply?.result,
            message: reply?.message,
            当前间隔: `${adaptiveGapMs}ms`,
            累计限频: rateLimitCount
          }
        );
      }

      if (!reply || reply.result !== 0) {
        addUiMetric(
          "error",
          1,
          `普通十连第${i}次失败：` + getErrorMessage(reply),
          "error"
        );
        console.error("十连失败，停止:", reply);
        break;
      }

      addUiMetric(
        "normalDraw",
        1,
        `普通十连完成第 ${i} 次`,
        "success"
      );
      closePopups();
      await claimAllAvailableRewards();
    } catch (error) {
      addUiMetric(
        "error",
        1,
        `普通十连第${i}次异常：` + getErrorMessage(error),
        "error"
      );
      console.error(`第${i}次十连异常，停止:`, error);
      break;
    }

    await sleep(adaptiveGapMs);
  }

  const latest = getActivity();

  console.log("普通骰子执行结束", {
    当前步数: latest?.score,
    购买骰子: purchasedDice,
    消耗钻石: spentDiamonds,
    剩余预算: CONFIG.maxDiamondSpend - spentDiamonds,
    累计限频: rateLimitCount,
    最终间隔: `${adaptiveGapMs}ms`
  });

  }
  async function runGoldDice() {

  // ==================== 可调参数 ====================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    maxRuns: 1000,                   // 最多使用1000颗黄金骰子
    goldPoint: 6,                    // 固定指定6点
    gapMs: 100,                      // 正常请求间隔
    maxAdaptiveGapMs: 500,           // 连续限频后的最大间隔

    autoClaimRewards: false,         // 是否自动领取进度奖励

    maxRateLimitRetries: 6,          // 单次操作最多重试次数
    requestTimeoutMs: 12000,         // 单次请求超时
    baseCooldownMs: 2000,            // 首次限频等待
    maxCooldownMs: 60000,            // 单次最大冷却时间
    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 1
  };
  // ===================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const activityModel = G.OpenBoxActivityModel;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const getActivity = () => activityModel.GetActivityDataByType(36);

  let activity = getActivity();

  if (!activity) {
    console.error("未找到秘境寻宝活动，请先进入秘境寻宝页面");
    return;
  }

  let adaptiveGapMs = CONFIG.gapMs;
  let consecutiveSuccess = 0;
  let rateLimitCount = 0;

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function isTimeout(value) {
    const text = getErrorMessage(value).toLowerCase();

    return (
      text.includes("request_timeout") ||
      text.includes("socket_unavailable") ||
      text.includes("timeout") ||
      text.includes("timed out")
    );
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function makeSnapshot() {
    const current = getActivity();
    const goldItem = current?.getBaseConfig()?.optionalItem;

    return {
      score: Number(current?.score) || 0,
      goldCount:
        goldItem
          ? Number(G.OpenBoxModel.getItemCountById(goldItem.id)) || 0
          : 0
    };
  }

  function stateChanged(before, after) {
    return (
      after.score !== before.score ||
      after.goldCount !== before.goldCount
    );
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);
    const fallbackWaitMs =
      CONFIG.baseCooldownMs * Math.pow(2, attempt - 1);

    const waitMs = Math.min(
      CONFIG.maxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return waitMs + Math.floor(Math.random() * 300);
  }

  function increaseGapAfterLimit() {
    adaptiveGapMs = Math.min(
      CONFIG.maxAdaptiveGapMs,
      adaptiveGapMs + Math.max(25, Math.round(adaptiveGapMs * 0.25))
    );

    console.warn(`后续请求间隔调整为${adaptiveGapMs}ms`);
  }

  function reduceGapAfterSuccess() {
    consecutiveSuccess++;

    if (consecutiveSuccess >= 50) {
      consecutiveSuccess = 0;
      adaptiveGapMs = Math.max(
        CONFIG.gapMs,
        adaptiveGapMs - 10
      );
    }
  }

  function closePopups() {
    const view = G.ViewManager;

    view.closeEasy("OpenBoxCommonGetRewardWin");

    setTimeout(() => {
      try {
        view.closeEasy("PleasanceGuessPanel");
        view.closeEasy("PleasanceGuessResultPanel");
        view.closeEasy("PleasanceGuessRewardPanel");
      } catch (error) {
        console.warn("关闭猜数弹窗失败:", error);
      }
    }, 0);
  }

  async function sendActivityRequest(
    module,
    index,
    label,
    checkStateAfterTimeout
  ) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      activity = getActivity() || activity;
      const before = makeSnapshot();

      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            activityModel.sendActivityReward(
              activity.id,
              module,
              index,
              0,
              resolve,
              reject
            );
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        return reply;
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(error, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`,
            error
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        if (checkStateAfterTimeout && isTimeout(error)) {
          console.error(
            `${label}请求超时，等待状态同步，不立即重发`
          );

          await sleep(2500);
          const after = makeSnapshot();

          if (stateChanged(before, after)) {
            console.warn(`${label}超时后状态发生变化，认定已执行`);
            return {
              result: 0,
              message: "confirmed_by_state_after_timeout",
              before,
              after
            };
          }

          throw new Error(
            `${label}超时且状态没有变化，停止以避免重复操作`
          );
        }

        throw error;
      }
    }

    return {
      result: -1,
      error: "rate_limited_retry_exhausted"
    };
  }

  async function claimMilestoneRewards() {
    if (!CONFIG.autoClaimRewards) return;

    for (let count = 0; count < 100; count++) {
      activity = getActivity() || activity;

      const nextStep = activity.getFirstUnclaimedBoxStep();
      const score = Number(activity.getStep()) || 0;

      if (nextStep > score) break;

      console.log(`领取寻宝进度奖励，档位：${nextStep}`);

      const reply = await sendActivityRequest(
        2,
        nextStep,
        `领取${nextStep}档奖励`,
        false
      );

      console.log("进度奖励领取结果:", reply);

      if (
        !reply ||
        (
          reply.result !== 0 &&
          reply.message !== "pleasance_milestone_already_claimed"
        )
      ) {
        console.warn("进度奖励领取失败，停止领取");
        break;
      }

      await sleep(180);
    }

    await closePopups();
  }

  const initialConfig = activity.getBaseConfig();
  const initialGoldItem = initialConfig.optionalItem;
  const initialGoldCount =
    initialGoldItem
      ? Number(G.OpenBoxModel.getItemCountById(initialGoldItem.id)) || 0
      : 0;

  console.log("开始黄金骰子固定6点", {
    活动ID: activity.id,
    是否领取奖励: CONFIG.autoClaimRewards,
    黄金骰子ID: initialGoldItem?.id,
    当前数量: initialGoldCount,
    初始间隔: `${adaptiveGapMs}ms`
  });

  closePopups();
  await claimMilestoneRewards();

  for (let i = 1; i <= CONFIG.maxRuns; i++) {
    beginLoggedOperation();

    if (STOP.gold) {
      console.warn(`已手动停止，在第${i}次之前`);
      break;
    }

    activity = getActivity() || activity;

    const base = activity.getBaseConfig();
    const goldItem = base.optionalItem;

    if (!goldItem || !goldItem.id) {
      console.error("活动配置中没有黄金骰子");
      break;
    }

    const consumePerUse = Number(goldItem.count) || 1;
    const goldCount =
      Number(G.OpenBoxModel.getItemCountById(goldItem.id)) || 0;

    if (goldCount < consumePerUse) {
      console.warn(
        `黄金骰子不足：每次需要${consumePerUse}个，` +
        `当前${goldCount}个`
      );
      break;
    }

    try {
      const reply = await sendActivityRequest(
        1,
        CONFIG.goldPoint,
        "黄金骰子",
        true
      );

      reduceGapAfterSuccess();

      if (
        i === 1 ||
        i % CONFIG.logEvery === 0 ||
        adaptiveGapMs !== CONFIG.gapMs
      ) {
        console.log(
          `第${i}/${CONFIG.maxRuns}次黄金骰子：` +
          `${CONFIG.goldPoint}点`,
          {
            result: reply?.result,
            message: reply?.message,
            当前间隔: `${adaptiveGapMs}ms`,
            累计限频: rateLimitCount
          }
        );
      }

      if (!reply || reply.result !== 0) {
        addUiMetric(
          "error",
          1,
          `黄金骰子第${i}次失败：` + getErrorMessage(reply),
          "error"
        );
        console.error("黄金骰子请求失败，停止:", reply);
        break;
      }

      addUiMetric(
        "goldDraw",
        1,
        `黄金骰子完成第 ${i} 次`,
        "success"
      );
      closePopups();
      await claimMilestoneRewards();
    } catch (error) {
      addUiMetric(
        "error",
        1,
        `黄金骰子第${i}次异常：` + getErrorMessage(error),
        "error"
      );
      console.error(`第${i}次黄金骰子异常，停止:`, error);
      break;
    }

    await sleep(adaptiveGapMs);
  }

  const latest = getActivity();
  const finalGoldItem = latest?.getBaseConfig()?.optionalItem;
  const finalGoldCount =
    finalGoldItem
      ? Number(G.OpenBoxModel.getItemCountById(finalGoldItem.id)) || 0
      : 0;

  console.log("黄金骰子执行结束", {
    当前步数: latest?.score,
    黄金骰子剩余: finalGoldCount,
    累计限频: rateLimitCount,
    最终间隔: `${adaptiveGapMs}ms`
  });

  }
  function findOpenSoulNode(skinNames) {
    var stage = null;
    try {
      stage = window.egret && window.egret.MainContext &&
        window.egret.MainContext.instance &&
        window.egret.MainContext.instance.stage;
    } catch (e) {}
    if (!stage) return 0;

    var found = null;
    var wanted = {};
    skinNames.forEach(function(name){ wanted[name] = true; });
    function visit(node) {
      if (!node || found) return;
      try {
        if (wanted[node.skinName]) {
          found = node;
          return;
        }
      } catch (e) {}
      for (var i = 0; i < (node.numChildren || 0); i++) visit(node.getChildAt(i));
    }
    visit(stage);
    return found;
  }

  function findOpenSoulUid(skinNames) {
    var found = findOpenSoulNode(skinNames);
    return found ? Number(found._uid || found.cardUid || 0) : 0;
  }

  function openGiftPanel() {
    var g = window.GameGlobalYDXZ;
    if (!g) { alert("游戏未加载"); return; }
    var cfg = g.Config || {};
    var util = window.OpenBoxUtil;
    var shopNames = {
      41: "每日礼包",
      42: "战魂礼包",
      43: "群雄礼包",
      44: "魂卡礼包",
      45: "战宠礼包",
      46: "魔兽礼包",
      47: "秘宝礼包",
      48: "套装礼包",
      49: "幻铠礼包"
    };
    var rows = [];
    var running = false;

    function T(id) {
      try { return util.ConvertLanguageToText(id); } catch (e) { return id == null ? "" : String(id); }
    }
    function itemName(id) {
      var item = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
      return item ? T(item.name) : ("道具" + id);
    }
    function boughtCount(id, payId) {
      var model = g.OpenBoxModel;
      var a = 0, b = 0;
      try { a = Number(model.getBuyItemCount(id)) || 0; } catch (e) {}
      try { b = payId ? Number(model.getBuyItemCount(payId)) || 0 : 0; } catch (e) {}
      return Math.max(a, b);
    }
    function collectGifts() {
      var result = [];
      for (var shopId = 41; shopId <= 49; shopId++) {
        var shop = cfg.KnightsShopConfig && cfg.KnightsShopConfig[shopId];
        if (!shop || !Array.isArray(shop.goods)) continue;
        for (var i = 0; i < shop.goods.length; i++) {
          var id = Number(shop.goods[i]);
          var goods = cfg.KnightsShopGoodsConfig && cfg.KnightsShopGoodsConfig[id];
          var pack = cfg.KnightsPackageConfig && cfg.KnightsPackageConfig[id];
          if (!goods || !pack) continue;
          if (Number(pack.OpenDay) > 0) continue;
          var pay = cfg.PayItemsConfig && cfg.PayItemsConfig[goods.payId];
          var bought = boughtCount(id, goods.payId);
          var limit = Number(goods.limit);
          if (!Number.isFinite(limit) || limit < 0) limit = 99;
          var remaining = Math.max(0, Math.min(99, limit - bought));
          var costId = goods.costId && goods.costId.length ? goods.costId[0] : 0;
          var costCount = goods.costCount && goods.costCount.length ? Number(goods.costCount[0]) || 0 : 0;
          var isPaid = !costCount && Number(goods.payId) > 0;
          var superDay = 0;
          try { superDay = Number(g.OpenBoxModel.getMonthCardSuperDay()) || 0; } catch (e) {}
          var canClaimFree = !isPaid && costCount <= 0 && superDay > 0;
          var name = pay && pay.nameCN ? String(pay.nameCN) : "";
          if (!name && pack.itemDesc && pack.itemDesc.length) name = T(pack.itemDesc[0]);
          if (!name) name = "礼包 " + id;
          var rewards = [];
          for (var ri = 0; ri < (pack.item || []).length && ri < 4; ri++) {
            rewards.push(itemName(pack.item[ri]) + "×" + (pack.count[ri] || 0));
          }
          var priceText = "免费/条件领取";
          if (isPaid) priceText = "¥" + (Number(pay && pay.cash || 0) / 10).toFixed(1);
          else if (costCount > 0) priceText = itemName(costId) + "×" + costCount;
          result.push({
            id: id,
            shopId: shopId,
            category: shopNames[shopId] || T(shop.name),
            name: name,
            rewards: rewards.join(" · "),
            priceText: priceText,
            isPaid: isPaid,
            payId: Number(goods.payId) || 0,
            costId: costId,
            costCount: costCount,
            bought: bought,
            limit: limit,
            remaining: remaining,
            canClaimFree: canClaimFree
          });
        }
      }
      return result;
    }

    var box = document.createElement("div");
    box.style.cssText = "position:fixed;top:34px;right:10px;z-index:1000001;background:#151d16;color:#e6e0cf;padding:10px;border:2px solid #d7b46a;border-radius:10px;font:12px/1.4 sans-serif;width:min(520px,calc(100vw - 20px));max-height:92vh;overflow:auto;box-shadow:0 8px 34px #000b";
    box.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center'>" +
        "<div><div style='font-size:17px;font-weight:bold;color:#ffe6a8'>礼包清单与批量购买</div>" +
        "<div style='font-size:10px;color:#9b9f91'>勾选不同礼包后可一次提交；付费礼包仍需逐笔完成支付确认</div></div>" +
        "<button id='gp_close' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<div id='gp_st' style='margin:7px 0;padding:6px 8px;background:#1e281d;border:1px solid #354231;border-radius:6px;color:#9fd8ff'>正在读取礼包...</div>" +
      "<div style='display:flex;gap:5px;margin:6px 0'>" +
        "<button id='gp_all' style='flex:1'>全选可购买</button>" +
        "<button id='gp_none' style='flex:1'>全不选</button>" +
        "<button id='gp_refresh' style='flex:1'>刷新列表</button>" +
      "</div>" +
      "<div id='gp_list' style='max-height:58vh;overflow:auto;padding:2px'></div>" +
      "<button id='gp_buy' style='display:block;width:100%;margin-top:8px;padding:9px;border:1px solid #c8a35a;border-radius:7px;background:#60451f;color:#ffe3a0;font-weight:bold'>批量购买已勾选礼包</button>";
    document.body.appendChild(box);

    var listBox = box.querySelector("#gp_list");
    var st = box.querySelector("#gp_st");
    function selectedRows() {
      return rows.filter(function(row) {
        var input = listBox.querySelector("input[data-gift='" + row.id + "']");
        if (!input || !input.checked) return false;
        var qtyInput = listBox.querySelector("input[data-qty='" + row.id + "']");
        var qty = Number(qtyInput && qtyInput.value) || 1;
        row.qty = Math.max(1, Math.min(row.remaining, Math.floor(qty)));
        return true;
      });
    }
    function render() {
      var html = "", lastCategory = "";
      rows.forEach(function(row) {
        if (row.category !== lastCategory) {
          lastCategory = row.category;
          html += "<div style='margin:8px 1px 4px;color:#ffd67d;font-weight:bold'>" + row.category + "</div>";
        }
        var disabled = row.remaining <= 0;
        var status = disabled ? "已限购" : ("剩余 " + row.remaining);
        html +=
          "<label style='display:flex;align-items:center;gap:6px;padding:6px;margin:3px 0;border:1px solid #354231;border-radius:7px;background:" +
          (disabled ? "#232720" : "#1b251a") + ";color:" + (disabled ? "#777f70" : "#e6e0cf") + "'>" +
            "<input type='checkbox' data-gift='" + row.id + "' " + (disabled ? "disabled" : "") + ">" +
            "<div style='flex:1;min-width:0'>" +
              "<div style='font-weight:bold;color:" + (disabled ? "#777f70" : "#f0e8d3") + "'>" + row.name + "</div>" +
              "<div style='font-size:10px;color:#8f9787;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + row.rewards + "</div>" +
            "</div>" +
            "<div style='width:90px;text-align:right;color:" + (row.isPaid ? "#ffbd7c" : "#a8d98d") + "'>" + row.priceText + "</div>" +
            "<div style='width:62px;text-align:right;color:#8fb4ff'>" + status + "</div>" +
            "<input data-qty='" + row.id + "' type='number' min='1' max='" + Math.max(1, row.remaining) + "' value='1' " +
              (disabled ? "disabled" : "") + " style='width:42px;padding:2px;background:#111811;color:#e6e0cf;border:1px solid #465141;border-radius:4px'>" +
          "</label>";
      });
      listBox.innerHTML = html || "<div style='padding:12px;color:#9b9f91'>没有读取到礼包</div>";
      st.textContent = "共识别 " + rows.length + " 个礼包，其中可购买 " +
        rows.filter(function(row){ return row.remaining > 0; }).length + " 个";
    }
    function refresh() {
      rows = collectGifts();
      render();
    }
    async function wait(ms) { return new Promise(function(resolve){ setTimeout(resolve, ms); }); }
    async function waitBought(row, before, timeoutMs) {
      var end = Date.now() + timeoutMs;
      while (Date.now() < end) {
        if (STOP.gift) return false;
        await wait(500);
        if (boughtCount(row.id, row.payId) > before) return true;
      }
      return false;
    }
    async function buySelected() {
      if (running) return;
      var chosen = selectedRows();
      if (!chosen.length) { st.textContent = "请先勾选要购买的礼包"; return; }

      var coinRows = chosen.filter(function(row){ return !row.isPaid && row.costCount > 0; });
      var paidRows = chosen.filter(function(row){ return row.isPaid; });
      var freeRows = chosen.filter(function(row){ return !row.isPaid && row.costCount <= 0 && row.canClaimFree; });
      var skippedRows = chosen.filter(function(row){ return !row.isPaid && row.costCount <= 0 && !row.canClaimFree; });
      var paidTotal = paidRows.reduce(function(sum, row) {
        return sum + (Number(g.Config.PayItemsConfig[row.payId] && g.Config.PayItemsConfig[row.payId].cash) || 0) * row.qty / 10;
      }, 0);
      var message = "将购买 " + chosen.length + " 种礼包：\n" +
        "游戏货币礼包 " + coinRows.length + " 种\n" +
        "付费礼包 " + paidRows.length + " 种，合计约 ¥" + paidTotal.toFixed(2) + "\n" +
        "可一键领取礼包 " + freeRows.length + " 种\n" +
        "需广告/特殊条件礼包 " + skippedRows.length + " 种（跳过）\n\n" +
        "付费礼包仍需逐笔完成游戏支付确认。确定开始吗？";
      if (!window.confirm(message)) return;

      running = true;
      STOP.gift = false;
      var purchased = 0;
      try {
        var batchRows = coinRows.concat(freeRows);
        if (batchRows.length) {
          st.textContent = "正在提交 " + batchRows.length + " 种礼包...";
          if (g.OpenBoxModel && typeof g.OpenBoxModel.sendBuyItemsRequest === "function") {
            g.OpenBoxModel.sendBuyItemsRequest(
              batchRows.map(function(row){ return row.id; }),
              batchRows.map(function(row){ return row.qty; })
            );
          } else {
            for (var ci = 0; ci < batchRows.length; ci++) {
              g.OpenBoxModel.sendBuyItem(batchRows[ci].id, batchRows[ci].qty);
              await wait(700);
            }
          }
          await wait(1600);
          purchased += batchRows.length;
        }
        for (var pi = 0; pi < paidRows.length; pi++) {
          var row = paidRows[pi];
          var recharge = g.RechargeModel;
          if (!recharge || typeof recharge.sendRecharge !== "function") {
            st.textContent = "无法调用付费接口，第 " + (pi + 1) + " 个礼包未购买：" + row.name;
            break;
          }
          var before = boughtCount(row.id, row.payId);
          st.textContent = "付费礼包 " + (pi + 1) + "/" + paidRows.length + "：" + row.name +
            " ×" + row.qty + "，请在支付窗口确认";
          recharge.sendRecharge(row.payId, row.qty);
          var ok = await waitBought(row, before, 60000);
          if (!ok) {
            st.textContent = STOP.gift
              ? "批量购买已停止"
              : "未检测到支付完成，已暂停：" + row.name + "。剩余付费礼包未发起";
            refresh();
            return;
          }
          purchased++;
          refresh();
        }
        refresh();
        st.textContent = "批量购买完成：已处理 " + purchased + " 种礼包" +
          (skippedRows.length ? "；跳过 " + skippedRows.length + " 个需广告/特殊条件礼包" : "");
      } catch (e) {
        st.textContent = "批量购买出错：" + (e && e.message || e);
      } finally {
        running = false;
      }
    }

    box.querySelector("#gp_close").onclick = function(){ STOP.gift = true; if (box.parentNode) box.parentNode.removeChild(box); };
    box.querySelector("#gp_refresh").onclick = function(){ if (!running) refresh(); };
    box.querySelector("#gp_all").onclick = function() {
      Array.prototype.forEach.call(listBox.querySelectorAll("input[data-gift]"), function(input) {
        if (!input.disabled) input.checked = true;
      });
      st.textContent = "已选择 " + selectedRows().length + " 种可购买礼包";
    };
    box.querySelector("#gp_none").onclick = function() {
      Array.prototype.forEach.call(listBox.querySelectorAll("input[data-gift]"), function(input) { input.checked = false; });
      st.textContent = "已取消全部选择";
    };
    box.querySelector("#gp_buy").onclick = function(){ if (__consoleAllowed()) buySelected(); };
    refresh();
  }

  function openSoulEvolvePanel() {
  var g = window.GameGlobalYDXZ;
  if (!g) { alert("游戏未加载"); return; }
  var cfg = g.Config, model = g.SoulCardModel, util = window.OpenBoxUtil;
  function T(id){ try { return util.ConvertLanguageToText(id); } catch(e){ return id; } }
  function attrName(type){ var c = cfg.KnightsAttributeConfig[type]; return T(c && c.name); }
  function valueText(type, value){
    var c = cfg.KnightsAttributeConfig[type];
    return c && Number(c.type) === 2 ? (Number(value || 0) / 100).toFixed(2) + "%" : String(Number(value || 0));
  }
  function getEquippedCards(){
    var base = model._baseInfo, result = [];
    if (!base || !base.pages) return result;
    var pageKeys = Object.keys(base.pages);
    for (var ki = 0; ki < pageKeys.length; ki++) {
      var pageKey = pageKeys[ki], page = base.pages[pageKey], equips = page && page.equips;
      if (!equips) continue;
      var slotKeys = Object.keys(equips);
      for (var si = 0; si < slotKeys.length; si++) {
        var uid = equips[slotKeys[si]];
        if (!uid) continue;
        var card = model.getSoulCardByUid(uid);
        if (!card) continue;
        var c2 = cfg.SoulCardConfig[card.id];
        result.push({ page: Number(pageKey), uid: uid, id: card.id, name: T(c2 && c2.nameDesc), lv: card.lv || 0, star: card.starLv || 0 });
      }
    }
    return result;
  }

  var equipped = getEquippedCards();
  if (!equipped.length) { alert("没有读到镶嵌的魂卡"); return; }
  var initialUid = findOpenSoulUid(["SoulCardEvolvePanelSkin", "SoulCardQuenchingPanelSkin"]);
  var autoLoadedCard = !!initialUid;
  if (!initialUid) initialUid = equipped[0].uid;
  var groups = { 1: [], 2: [], 3: [] };
  equipped.forEach(function(c){
    var cfg2 = cfg.SoulCardConfig[c.id];
    var ct = cfg2 && cfg2.cardType;
    if (groups[ct]) groups[ct].push(c);
  });
  var cardOpts = "";
  [[1, "攻击"], [2, "防御"], [3, "特殊"]].forEach(function(gp){
    if (!groups[gp[0]].length) return;
    cardOpts += "<optgroup label='" + gp[1] + "（" + groups[gp[0]].length + "张）'>";
    groups[gp[0]].forEach(function(c){
      cardOpts += "<option value='" + c.uid + "'>" + c.name + " +" + c.lv + " " + ("★".repeat(Math.min(c.star,8))) + " (" + c.uid + ")</option>";
    });
    cardOpts += "</optgroup>";
  });

  var box = document.createElement("div");
  box.style.cssText = "position:fixed;top:35px;right:10px;z-index:999999;background:#172018;color:#e6e0cf;padding:10px;border:2px solid #d7b46a;border-radius:10px;font:12px/1.45 sans-serif;width:420px;max-height:92vh;overflow:auto;box-shadow:0 6px 30px #0008";
  box.innerHTML =
    "<div id='se_drag' style='cursor:move;user-select:none;color:#ffe6a8;font-size:16px;font-weight:bold;margin-bottom:6px'>魂卡淬炼</div>" +
    "<div style='margin:4px 0'>选择魂卡：<select id='se_card' style='width:250px'>" + cardOpts + "</select></div>" +
    "<div style='margin:4px 0;color:#aabac2'>默认全选；当前词条满值后自动淬炼下一条</div>" +
    "<div id='se_list' style='max-height:390px;overflow:auto;background:#0f150e;border:1px solid #3d4a33;border-radius:6px;padding:4px'></div>" +
    "<div style='margin:6px 0'><button id='se_all'>全选</button> <button id='se_none'>全不选</button></div>" +
    "<div id='se_st' style='margin:6px 0;color:#9fd8ff;min-height:34px'>就绪</div>" +
    "<button id='se_go'>开始淬炼所选</button> <button id='se_stop'>停止</button> <button id='se_close'>关闭</button>";
  document.body.appendChild(box);

  var cardSel = box.querySelector("#se_card");
  var listBox = box.querySelector("#se_list");
  var st = box.querySelector("#se_st");
  var running = false, cur = null, selected = {};

  function slp(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function cardRows(card){
    var cardCfg = cfg.SoulCardConfig[card.id];
    var groups2 = [
      { line: 0, prefix: "魂", attrs: card.baseAttr || [] },
      { line: 1, prefix: "觉", attrs: card.awakeAttr || [] },
      { line: 2, prefix: "天", attrs: card.divineAttr || [] }
    ];
    var rows = [];
    groups2.forEach(function(group){
      group.attrs.forEach(function(attr, index){
        var key = group.line + ":" + index;
        var max = Number(model.getEvolveMax(attr.type, cardCfg.quality, group.line)) || 0;
        var isMax = !!model.getEvolveAttrIsMax(attr.type, cardCfg.quality, attr.value, group.line);
        if (selected[key] === undefined) selected[key] = true;
        rows.push({
          key: key, line: group.line, index: index, prefix: group.prefix,
          attr: attr, name: attrName(attr.type), max: max, isMax: isMax, selected: selected[key] !== false
        });
      });
    });
    return rows;
  }

  function renderRows(){
    if (!cur) return;
    var card = model.getSoulCardByUid(cur.uid);
    if (!card) { listBox.textContent = "读不到卡"; return; }
    var rows = cardRows(card);
    listBox.innerHTML = rows.map(function(row){
      var color = row.isMax ? "#a8cf7a" : (row.selected ? "#e9e2cf" : "#858d7c");
      return "<label style='display:flex;align-items:center;gap:6px;padding:4px;margin:2px 0;border-radius:4px;background:" +
        (row.isMax ? "#23372f" : (row.selected ? "#2f3e29" : "#242920")) + ";color:" + color + "'>" +
        "<input type='checkbox' data-key='" + row.key + "' " + (row.selected ? "checked" : "") + " " + (row.isMax ? "disabled" : "") + ">" +
        "<span>" + row.prefix + (row.index + 1) + " " + row.name + " " + valueText(row.attr.type, row.attr.value) +
        " / " + valueText(row.attr.type, row.max) + (row.isMax ? " 已满" : "") + "</span></label>";
    }).join("");
    Array.prototype.forEach.call(listBox.querySelectorAll("input[data-key]"), function(input){
      input.onchange = function(){ selected[input.getAttribute("data-key")] = input.checked; renderRows(); };
    });
    st.textContent = "已选 " + rows.filter(function(row){ return row.selected; }).length + "/" + rows.length +
      " 条，满值 " + rows.filter(function(row){ return row.isMax; }).length + " 条" + (running ? "，淬炼中..." : "");
  }

  function loadCard(uid, autoLoaded){
    var card = model.getSoulCardByUid(uid);
    if (!card) { st.textContent = "读不到卡"; return; }
    var cardCfg = cfg.SoulCardConfig[card.id];
    var qualityCfg = cfg.SoulCardQualityConfig[cardCfg.quality] || {};
    cur = { uid: uid, id: card.id, name: T(cardCfg.nameDesc), quality: cardCfg.quality, qualityCfg: qualityCfg };
    selected = {};
    cardSel.value = String(uid);
    renderRows();
    if (!model.isOpenEvolve || !model.isOpenEvolve(cur.quality)) st.textContent = "品质不足，完美及以上才能淬炼";
    else st.textContent = (autoLoaded ? "已自动带入当前打开的魂卡：" : "已选择魂卡：") + cur.name;
  }

  function costState(){
    var costs = cur && cur.qualityCfg && cur.qualityCfg.evolveCost;
    var missing = [];
    if (!costs || !costs.length) return { ok: false, missing: missing };
    for (var i = 0; i < costs.length; i++) {
      var need = Number(costs[i].count || 0);
      var have = Number(g.OpenBoxModel.getItemCountById(costs[i].id) || 0);
      if (have < need) missing.push({ id: costs[i].id, need: need, have: have });
    }
    return { ok: missing.length === 0, missing: missing };
  }

  function missingCostText(missing){
    if (!missing.length) return "材料配置缺失";
    return missing.map(function(item){
      return "道具" + item.id + " 需要" + item.need + "，现有" + item.have;
    }).join("；");
  }

  async function runSelected(){
    if (running || !cur || !__consoleAllowed()) return;
    if (!model.isOpenEvolve || !model.isOpenEvolve(cur.quality)) { st.textContent = "品质不足"; return; }
    var startCard = model.getSoulCardByUid(cur.uid);
    if (!startCard) { st.textContent = "读不到卡"; return; }
    if ((startCard.baseQuenchAttr || []).length || (startCard.awakeQuenchAttr || []).length || (startCard.divineQuenchAttr || []).length) {
      st.textContent = "请先处理洗练的保留/替换"; return;
    }
    var allRows = cardRows(startCard);
    var selectedRows = allRows.filter(function(row){ return row.selected; });
    var chosen = selectedRows.filter(function(row){ return !row.isMax; });
    if (!selectedRows.length) { st.textContent = "未选择任何词条"; return; }
    if (!chosen.length) { st.textContent = "所选词条均已满值，无需淬炼"; return; }
    var cost = costState();
    if (!cost.ok) {
      st.textContent = "淬炼材料不足，无法开始：" + missingCostText(cost.missing);
      return;
    }

    running = true;
    uiLog("魂卡淬炼开始", "info");
    var stopMessage = "";
    for (var ci = 0; ci < chosen.length && running; ci++) {
      var row = chosen[ci], guard = 0;
      while (running) {
        var card = model.getSoulCardByUid(cur.uid);
        if (!card) { st.textContent = "魂卡数据丢失"; running = false; break; }
        var attrs = row.line === 0 ? card.baseAttr : (row.line === 1 ? card.awakeAttr : card.divineAttr);
        var attr = attrs && attrs[row.index];
        if (!attr) { running = false; break; }
        if (model.getEvolveAttrIsMax(attr.type, cur.quality, attr.value, row.line)) break;
        cost = costState();
        if (!cost.ok) {
          stopMessage = "淬炼材料不足，已停止：" + missingCostText(cost.missing);
          running = false;
          break;
        }
        var before = Number(attr.value) || 0;
        st.textContent = "正在淬炼 " + row.prefix + (row.index + 1) + " " + row.name + "，当前 " +
          valueText(attr.type, before) + " / " + valueText(attr.type, row.max);
        model.sendSoulCardEvolve(cur.uid, row.index, row.line);
        addUiMetric(
          "soulEvolve",
          1,
          UI_STATS.soulEvolve % 10 === 0
            ? "魂卡淬炼累计 " + UI_STATS.soulEvolve + " 次"
            : "",
          "info"
        );
        var updated = false;
        for (var wait = 0; wait < 24; wait++) {
          await slp(100);
          card = model.getSoulCardByUid(cur.uid);
          attrs = card && (row.line === 0 ? card.baseAttr : (row.line === 1 ? card.awakeAttr : card.divineAttr));
          attr = attrs && attrs[row.index];
          if (attr && Number(attr.value) !== before) { updated = true; break; }
        }
        renderRows();
        if (!updated) { st.textContent = "淬炼没有响应，已停止"; running = false; break; }
        guard++;
        if (guard >= 1000) { st.textContent = "单条达到1000次上限，停止"; running = false; break; }
        await slp(90);
      }
    }
    running = false;
    renderRows();
    st.textContent = stopMessage || "所选词条已全部淬炼满值";
    renderStopSummary("魂卡淬炼结束");
  }

  cardSel.onchange = function(){ if (running) { st.textContent = "运行中不能换卡"; return; } loadCard(Number(cardSel.value)); };
  box.querySelector("#se_all").onclick = function(){
    if (running || !__consoleAllowed()) return;
    cardRows(model.getSoulCardByUid(cur.uid)).forEach(function(row){ if (!row.isMax) selected[row.key] = true; });
    renderRows();
  };
  box.querySelector("#se_none").onclick = function(){
    if (running || !__consoleAllowed()) return;
    cardRows(model.getSoulCardByUid(cur.uid)).forEach(function(row){ selected[row.key] = false; });
    renderRows();
  };
  box.querySelector("#se_go").onclick = function(){ if (!__consoleAllowed()) return; runSelected(); };
  box.querySelector("#se_stop").onclick = function(){ if (!__consoleAllowed()) return; running = false; st.textContent = "已停止"; renderStopSummary("魂卡淬炼停止"); };
  box.querySelector("#se_close").onclick = function(){ if (!__consoleAllowed()) return; running = false; if (box.parentNode) box.parentNode.removeChild(box); };

  var dragHeader = box.querySelector("#se_drag");
  var dragging = false, dragX = 0, dragY = 0;
  function moveBox(e) {
    if (!dragging) return;
    var point = e.touches ? e.touches[0] : e;
    box.style.left = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, point.clientX - dragX)) + "px";
    box.style.top = Math.max(0, Math.min(window.innerHeight - 60, point.clientY - dragY)) + "px";
    box.style.right = "auto";
    if (e.cancelable) e.preventDefault();
  }
  function endDrag() {
    dragging = false;
    document.removeEventListener("mousemove", moveBox);
    document.removeEventListener("mouseup", endDrag);
    document.removeEventListener("touchmove", moveBox);
    document.removeEventListener("touchend", endDrag);
  }
  dragHeader.addEventListener("mousedown", function(e){
    var point = e.touches ? e.touches[0] : e, rect = box.getBoundingClientRect();
    dragging = true; dragX = point.clientX - rect.left; dragY = point.clientY - rect.top;
    document.addEventListener("mousemove", moveBox); document.addEventListener("mouseup", endDrag);
  });
  dragHeader.addEventListener("touchstart", function(e){
    var point = e.touches ? e.touches[0] : e, rect = box.getBoundingClientRect();
    dragging = true; dragX = point.clientX - rect.left; dragY = point.clientY - rect.top;
    document.addEventListener("touchmove", moveBox, { passive: false }); document.addEventListener("touchend", endDrag);
  }, { passive: false });

  loadCard(initialUid, autoLoadedCard);
  console.log("[魂卡淬炼] 镶嵌卡数量=" + equipped.length);
  }

  function openSoulPanel() {

  var g = window.GameGlobalYDXZ;
  if (!g) { alert("游戏未加载"); return; }
  var cfg = g.Config, model = g.SoulCardModel, util = window.OpenBoxUtil;
  function T(id){ try { return util.ConvertLanguageToText(id); } catch(e){ return id; } }
  function attrName(type){ var c = cfg.KnightsAttributeConfig[type]; return T(c && c.name); }
  function isTop(type, value, line){ try { return model.getIsTopAttrValue(type, value, line); } catch(e){ return false; } }
  function attrValueText(value){
    return (Number(value || 0) / 100).toFixed(2) + "%";
  }
  var ATTR_TIER_COLORS = [
    "#9aa7b2",
    "#39d778",
    "#3aa6ff",
    "#b45cff",
    "#ff9f1c",
    "#ff4f5e",
    "#ffd84d"
  ];

  function attrTierIndex(type, value, line){
    try {
      if (typeof model.getSoulCardAttrTierImage === "function") {
        var image = model.getSoulCardAttrTierImage(
          Number(type),
          Number(value),
          Number(line)
        );
        var matched = /dian([1-7])/.exec(String(image || ""));
        if (matched) return Number(matched[1]) - 1;
      }
    } catch (e) {}

    try {
      var table = cfg.SoulCardEntryColorConfig &&
        cfg.SoulCardEntryColorConfig[Number(type)];
      if (!table) return 0;
      var keys = Object.keys(table).map(Number).sort(function(a, b){
        return a - b;
      });
      if (!keys.length) return 0;
      var first = table[keys[0]], last = table[keys[keys.length - 1]];
      var min = Number(
        line === 0 ? first.min : line === 1 ? first.awakeMin : first.divineMin
      );
      var max = Number(
        line === 0 ? last.max : line === 1 ? last.awakeMax : last.divineMax
      );
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
        return 0;
      }
      var ratio = (Number(value) - min) / (max - min);
      var thresholds = cfg.SoulCardBaseConfig &&
        cfg.SoulCardBaseConfig.entryColor || [];
      for (var i = thresholds.length - 1; i >= 0; i--) {
        if (ratio >= Number(thresholds[i])) return i;
      }
    } catch (e) {}
    return 0;
  }

  function attrColor(type, value, line){
    return ATTR_TIER_COLORS[
      Math.max(0, Math.min(
        ATTR_TIER_COLORS.length - 1,
        attrTierIndex(type, value, line)
      ))
    ];
  }
  function attrHtml(attr, line){
    if (!attr) return "";
    var color = attrColor(attr.type, attr.value, line);
    return (
      "<span style='color:" + color + "'>●</span> " +
      "<span style='color:" + color + "'>" + attrName(attr.type) + "</span> " +
      "<span style='color:#6cff62;font-weight:bold'>" +
      attrValueText(attr.value) + "</span>"
    );
  }

  function soulAttrText(attrs, line){
    return (attrs || []).map(function(attr){
      return attrName(attr.type) + " " + attrValueText(attr.value) +
        (isTop(attr.type, attr.value, line) ? "★" : "");
    }).join(" · ") || "无";
  }

  function recordSoulRefineDetail(mode, card, round, extra){
    if (!card) return;
    pushBounded(UI_REFINE_DETAILS, {
      time: uiNow(),
      mode: mode,
      round: round,
      card: cur ? cur.name : String(card.id || ""),
      target: extra && extra.target || "",
      locks: extra && extra.locks || "",
      baseCurrent: soulAttrText(card.baseAttr, 0),
      baseWashed: soulAttrText(card.baseQuenchAttr, 0),
      awakeCurrent: soulAttrText(card.awakeAttr, 1),
      awakeWashed: soulAttrText(card.awakeQuenchAttr, 1),
      divineCurrent: soulAttrText(card.divineAttr, 2),
      divineWashed: soulAttrText(card.divineQuenchAttr, 2)
    });
  }

  function syncNativeSoulLocks(baseLocks, awakeLocks){
    var nativePanel = findOpenSoulNode(["SoulCardQuenchingPanelSkin"]);
    if (!nativePanel) return false;
    baseLocks = baseLocks || [];
    awakeLocks = awakeLocks || [];
    nativePanel.baseAttrLockPos = {};
    nativePanel.awakeAttrLosckPos = {};
    baseLocks.forEach(function(index){
      nativePanel.baseAttrLockPos[index] = true;
    });
    awakeLocks.forEach(function(index){
      nativePanel.awakeAttrLosckPos[index] = true;
    });
    nativePanel.lockAttrCount = baseLocks.length + awakeLocks.length;
    if (cur && cur.maxLock) nativePanel.maxLockAttrCount = cur.maxLock;
    try {
      if (typeof nativePanel.refreshUI === "function") {
        nativePanel.refreshUI(cur && cur.uid, false);
      } else if (typeof nativePanel.upDateInfoUI === "function") {
        nativePanel.upDateInfoUI();
      }
    } catch (e) {}
    return true;
  }

  function getEquippedCards(){
    var base = model._baseInfo, result = [];
    if (!base || !base.pages) return result;
    var pageKeys = Object.keys(base.pages);
    for (var ki = 0; ki < pageKeys.length; ki++) {
      var pageKey = pageKeys[ki], page = base.pages[pageKey], equips = page && page.equips;
      if (!equips) continue;
      var slotKeys = Object.keys(equips);
      for (var si = 0; si < slotKeys.length; si++) {
        var uid = equips[slotKeys[si]];
        if (!uid) continue;
        var card = model.getSoulCardByUid(uid);
        if (!card) continue;
        var c2 = cfg.SoulCardConfig[card.id];
        result.push({ page: Number(pageKey), uid: uid, id: card.id, name: T(c2 && c2.nameDesc), lv: card.lv || 0, star: card.starLv || 0 });
      }
    }
    return result;
  }
  var equipped = getEquippedCards();
  if (!equipped.length) { alert("没有读到镶嵌的魂卡"); return; }
  var initialUid = findOpenSoulUid(["SoulCardQuenchingPanelSkin"]);
  var autoLoadedCard = !!initialUid;
  if (!initialUid) initialUid = equipped[0].uid;

  var box = document.createElement("div");
  box.id = "yd_soul_panel";
  box.style.cssText = "position:fixed;top:40px;right:10px;z-index:999999;background:#1a2118;color:#e6e0cf;padding:10px;border:2px solid #d7b46a;border-radius:10px;font:12px/1.45 sans-serif;width:380px;max-height:88vh;overflow:auto;box-shadow:0 6px 30px #0008";
  if (!document.getElementById("yd_soul_panel_style")) {
    var soulStyle = document.createElement("style");
    soulStyle.id = "yd_soul_panel_style";
    soulStyle.textContent =
      "#yd_soul_panel .yd-soul-field{display:grid;grid-template-columns:82px minmax(0,1fr);" +
      "gap:8px;align-items:center;margin:6px 0;color:#d8d2c3}" +
      "#yd_soul_panel .yd-soul-select{width:100%;min-width:0;height:32px;box-sizing:border-box;" +
      "padding:5px 30px 5px 10px;border:1px solid #587064;border-radius:7px;" +
      "background-color:#1b2a25;background-image:" +
      "linear-gradient(45deg,transparent 50%,#d9c77a 50%)," +
      "linear-gradient(135deg,#d9c77a 50%,transparent 50%);" +
      "background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%;" +
      "background-size:5px 5px,5px 5px;background-repeat:no-repeat;" +
      "color:#f3ead2;font:13px sans-serif;outline:none;color-scheme:dark;" +
      "-webkit-appearance:none;appearance:none;box-shadow:inset 0 1px 0 #ffffff0d}" +
      "#yd_soul_panel .yd-soul-select:hover{border-color:#c8a95d;background-color:#24382f}" +
      "#yd_soul_panel .yd-soul-select:focus{border-color:#e0c06a;" +
      "box-shadow:0 0 0 2px #e0c06a33}" +
      "#yd_soul_panel .yd-soul-select option{background:#1b2118;color:#f3ead2}" +
      "#yd_soul_panel .yd-soul-select-compact{width:92px}" +
      "#yd_soul_panel button{min-height:34px;min-width:96px;padding:7px 16px;" +
      "border:1px solid #7d6a43;border-radius:8px;cursor:pointer;" +
      "background:linear-gradient(180deg,#4b3a1d,#2b2214);" +
      "color:#ffe6a8;font:bold 13px sans-serif;text-shadow:0 1px 2px #000;" +
      "box-shadow:inset 0 1px 0 #ffffff18,0 2px 5px #0008;transition:.12s}" +
      "#yd_soul_panel button:hover{filter:brightness(1.15);transform:translateY(-1px)}" +
      "#yd_soul_panel button:active{transform:translateY(1px);box-shadow:inset 0 2px 5px #0008}" +
      "#yd_soul_panel button:disabled{opacity:.45;cursor:not-allowed;transform:none}" +
      "#yd_soul_panel #sk_goBA,#yd_soul_panel #sk_goD{min-width:152px;" +
      "border-color:#7cf2a2;background:linear-gradient(180deg,#35d86f,#178743);" +
      "color:#fff;text-shadow:0 1px 2px #064c25}" +
      "#yd_soul_panel #sk_stop{border-color:#e18e7c;" +
      "background:linear-gradient(180deg,#7a3b30,#431f1a);color:#ffd6cb}" +
      "#yd_soul_panel #sk_close{border-color:#6c7467;" +
      "background:linear-gradient(180deg,#343b32,#20251f);color:#ddd8ca}";
    document.head.appendChild(soulStyle);
  }
  var groups = { 1: [], 2: [], 3: [] };
  equipped.forEach(function(c){
    var cfg2 = cfg.SoulCardConfig[c.id];
    var ct = cfg2 && cfg2.cardType;
    if (groups[ct]) groups[ct].push(c);
  });
  var cardOpts = "";
  [[1, "攻击"], [2, "防御"], [3, "特殊"]].forEach(function(g){
    if (!groups[g[0]].length) return;
    cardOpts += "<optgroup label='" + g[1] + "（" + groups[g[0]].length + "张）'>";
    groups[g[0]].forEach(function(c){
      cardOpts += "<option value='" + c.uid + "'>" + c.name + " +" + c.lv + " " + ("★".repeat(Math.min(c.star,8))) + " (" + c.uid + ")</option>";
    });
    cardOpts += "</optgroup>";
  });
  box.innerHTML =
    "<div id='sk_drag' style='cursor:move;user-select:none;color:#ffe6a8;font-size:16px;font-weight:bold;margin:-2px 0 6px;padding:2px 0'>魂卡洗练</div>" +
    "<div class='yd-soul-field'><span>选择魂卡</span><select id='sk_card' class='yd-soul-select'>" + cardOpts + "</select></div>" +
    "<div id='sk_attrs' style='margin:4px 0;padding:5px;background:linear-gradient(180deg,rgba(24,43,58,.82),rgba(19,34,46,.9));border:1px solid rgba(154,187,211,.25);border-radius:7px'></div>" +
    "<div id='sk_body'></div>" +
    "<div id='sk_st' style='margin:6px 0;color:#9fd8ff;min-height:32px'>就绪</div>" +
    "<button id='sk_stop'>停止</button> <button id='sk_close'>关闭</button>";
  document.body.appendChild(box);

  var body = box.querySelector("#sk_body");
  var attrBox = box.querySelector("#sk_attrs");
  var st = box.querySelector("#sk_st");
  var cardSel = box.querySelector("#sk_card");
  var running = false, cur = null;
  var refineLocks = { base: [], awake: [] };

  function slp(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function makeOptions(baseId){
    if (!baseId) return [];
    var vc = cfg.SoulCardEntryValueConfig[baseId];
    return (vc && vc.entryAttr || []).map(function(a){ return { type: a.id, name: attrName(a.id) }; });
  }
  function selHtml(label, opts){
    var s = "<div class='yd-soul-field'><span>" + label + "</span>" +
      "<select class='yd-soul-select'>";
    opts.forEach(function(o){ s += "<option value='" + o.type + "'>" + o.name + "</option>"; });
    return s + "</select></div>";
  }

  var COL = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 3px;box-sizing:border-box";
  function cell(txt, color){ return "<div style='" + COL + ";width:168px;color:" + color + "'>" + txt + "</div>"; }
  function renderAttrs(){
    if (!cur) return;
    var c = model.getSoulCardByUid(cur.uid);
    if (!c) { attrBox.textContent = "读不到卡"; return; }
    function block(name, curArr, newArr, li, lockIndexes){
      curArr = curArr || []; newArr = newArr || [];
      lockIndexes = lockIndexes || [];
      if (!curArr.length && !newArr.length) return "";
      var html =
        "<div style='margin-top:7px'>" +
          "<div style='display:flex;align-items:center;gap:7px;margin:0 3px 4px;color:#fff;font-weight:bold;text-shadow:0 1px 2px #000'>" +
            "<span style='flex:1;height:1px;background:linear-gradient(90deg,transparent,#8ea6c9)'></span>" +
            "<span style='white-space:nowrap'>" + name + "</span>" +
            "<span style='flex:1;height:1px;background:linear-gradient(90deg,#8ea6c9,transparent)'></span>" +
          "</div>" +
          "<div style='padding:3px 5px;background:rgba(31,48,60,.72);border:1px solid rgba(154,187,211,.22);border-radius:7px'>";
      var n = Math.max(curArr.length, newArr.length);
      for (var i = 0; i < n; i++) {
        var a = curArr[i], b = newArr[i];
        var lockMark = a && lockIndexes.indexOf(i) >= 0
          ? "<span style='color:#d7e3e9;text-shadow:0 0 2px #000'>🔒</span>"
          : "";
        html +=
          "<div style='display:grid;grid-template-columns:20px 1fr 20px 1fr;gap:4px;align-items:center;min-height:21px;border-bottom:1px solid rgba(154,187,211,.12)'>" +
            "<div style='text-align:center'>" + lockMark + "</div>" +
            "<div style='min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" +
              (a ? attrHtml(a, li) : "") + "</div>" +
            "<div style='color:#35f08b;font-weight:bold;text-align:center'>" +
              (a || b ? "➜" : "") + "</div>" +
            "<div style='min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" +
              (b ? attrHtml(b, li) : "") + "</div>" +
          "</div>";
      }
      return html + "</div></div>";
    }
    var html = block("魂力", c.baseAttr, c.baseQuenchAttr, 0, refineLocks.base)
      + block("觉醒魂力", c.awakeAttr, c.awakeQuenchAttr, 1, refineLocks.awake)
      + block("天赐", c.divineAttr, c.divineQuenchAttr, 2, []);
    attrBox.innerHTML = html || "（无属性）";
  }

  function loadCard(uid, autoLoaded){
    var card = model.getSoulCardByUid(uid);
    if (!card) { st.textContent = "读不到卡"; return; }
    var cardCfg = cfg.SoulCardConfig[card.id];
    var entry = cfg.SoulCardEntryConfig[card.id] || {};
    var qc = cfg.SoulCardQualityConfig[cardCfg.quality] || {};
    refineLocks.base = [];
    refineLocks.awake = [];
    syncNativeSoulLocks([], []);
    cur = { uid: uid, id: card.id, name: T(cardCfg.nameDesc), maxLock: Number(qc.entryLockCountLimit) || 0,
      hasDivine: !!entry.divineEntryBase,
      baseOpts: makeOptions(entry.normalEntryBase), awakeOpts: makeOptions(entry.awakeEntryBase), divineOpts: makeOptions(entry.divineEntryBase) };
    cardSel.value = String(uid);
    var html = "<div style='color:#9fc6a0;font-size:11px'>锁定上限：" + cur.maxLock + "（觉醒优先，再魂力1条）</div>" +
      "<div style='color:#ffd27a'>— 魂力 + 觉醒 —</div>" +
      selHtml("魂力目标", cur.baseOpts) + selHtml("觉醒目标", cur.awakeOpts) +
      "<button id='sk_goBA'>开始洗 魂力+觉醒</button>";
    if (cur.hasDivine) {
      html += "<div style='margin-top:5px;color:#ffd27a'>— 天赐（无锁定，达到最少条数就替换） —</div>" +
        selHtml("天赐目标", cur.divineOpts) +
      "<div class='yd-soul-field'><span>最少条数</span><select id='sk_divmin' class='yd-soul-select yd-soul-select-compact'>" +
        "<option value='1'>1条</option><option value='2'>2条</option><option value='3' selected>3条</option></select></div>" +
        "<button id='sk_goD'>开始洗 天赐</button>";
    }
    body.innerHTML = html;
    body.querySelector("#sk_goBA").onclick = runBaseAwake;
    if (cur.hasDivine) body.querySelector("#sk_goD").onclick = runDivine;
    renderAttrs();
    st.textContent = (autoLoaded ? "已自动带入当前打开的魂卡：" : "已选择魂卡：") + cur.name + " (uid=" + uid + ")";
  }

  function normalizeCosts(value){
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.reduce(function(all, item){
        return all.concat(normalizeCosts(item));
      }, []);
    }
    if (typeof value === "object") {
      var id = Number(value.id || value.costId) || 0;
      var count = Number(value.count || value.costCount) || 0;
      return id > 0 && count > 0 ? [{ id: id, count: count }] : [];
    }
    return [];
  }

  function soulQualityConfig(){
    var cardCfg = cur && cfg.SoulCardConfig[cur.id];
    return cardCfg && cfg.SoulCardQualityConfig[cardCfg.quality] || {};
  }

  function quenchCosts(divine, lockCount){
    var quality = soulQualityConfig();
    if (divine) return normalizeCosts(quality.divineRemodelCost);
    var costs = [{
      id: Number(cfg.SoulCardBaseConfig.remodelCostMaterial) || 0,
      count: Number(quality.remodelCost) || 0
    }];
    if (lockCount > 0) {
      costs = costs.concat(normalizeCosts(
        quality.entryLockCost && quality.entryLockCost[lockCount - 1]
      ));
    }
    return costs.filter(function(cost){ return cost.id > 0 && cost.count > 0; });
  }

  function missingQuenchCosts(costs){
    return costs.filter(function(cost){
      return (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0) < cost.count;
    });
  }

  function missingQuenchText(costs){
    if (!costs.length) return "材料配置缺失";
    return costs.map(function(cost){
      return "道具" + cost.id + " 需要" + cost.count + "，现有" +
        (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0);
    }).join("；");
  }

  function materialSnapshot(costs){
    var snapshot = {};
    costs.forEach(function(cost){
      snapshot[cost.id] =
        (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0);
    });
    return snapshot;
  }

  function materialConsumed(before, costs){
    return costs.some(function(cost){
      return (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0) <
        (Number(before[cost.id]) || 0);
    });
  }

  async function waitForMaterialConsumed(before, costs, timeoutMs){
    var end = Date.now() + (timeoutMs || 2000);
    while (Date.now() < end) {
      if (materialConsumed(before, costs)) return true;
      await slp(100);
    }
    return materialConsumed(before, costs);
  }

  async function runBaseAwake(){
    if (running || !cur) return;
    running = true;
    var sels = body.querySelectorAll("select");
    var tb = Number(sels[0].value), ta = Number(sels[1].value);
    var baseLock = [], awakeLock = [], rounds = 0;
    uiLog("魂卡魂力/觉醒洗练开始", "info");
    while (running) {
      var c = model.getSoulCardByUid(cur.uid);
      var bq = c.baseQuenchAttr || [], aq = c.awakeQuenchAttr || [];
      var awakeTotal = (c.awakeAttr || []).length;
      aq.forEach(function(a, i){
        if (awakeLock.length < awakeTotal && awakeLock.indexOf(i) < 0 && a.type === ta && isTop(a.type, a.value, 1) && (baseLock.length + awakeLock.length) < cur.maxLock) awakeLock.push(i);
      });
      if (awakeLock.length >= awakeTotal && baseLock.length < 1) {
        for (var i = 0; i < bq.length; i++) {
          if (baseLock.indexOf(i) < 0 && bq[i].type === tb && isTop(bq[i].type, bq[i].value, 0)) { baseLock.push(i); break; }
        }
      }
      refineLocks.base = baseLock.slice();
      refineLocks.awake = awakeLock.slice();
      syncNativeSoulLocks(baseLock, awakeLock);
      renderAttrs();
      var costs = quenchCosts(false, baseLock.length + awakeLock.length);
      var missing = missingQuenchCosts(costs);
      if (missing.length) {
        st.textContent = "洗练材料不足，已停止：" + missingQuenchText(missing);
        uiLog(
          "魂卡洗练材料不足，已停止：" + missingQuenchText(missing),
          "error",
          "error"
        );
        running = false;
        break;
      }
      model.sendSoulCardQuenchSelect(cur.uid, 0, false);
      await slp(300);
      c = model.getSoulCardByUid(cur.uid);
      var baseArr = c.baseAttr || [], awakeArr = c.awakeAttr || [];
      var baseRight = baseArr.filter(function(a){ return a.type === tb; }).length;
      var awakeRight = awakeArr.filter(function(a){ return a.type === ta; }).length;
      renderAttrs();
      if (baseRight === baseArr.length && awakeRight === awakeArr.length) {
        st.innerHTML = cur.name + " 魂力+觉醒 完成！共 " + rounds + " 次";
        running = false; break;
      }
      var beforeMaterials = materialSnapshot(costs);
      model.sendSoulCardQuench(cur.uid, false, baseLock.slice(), awakeLock.slice(), false);
      if (!(await waitForMaterialConsumed(beforeMaterials, costs, 2200))) {
        st.textContent = "洗练未扣除材料或请求失败，已停止";
        uiLog(
          "魂卡洗练请求未成功，未扣除材料，已停止",
          "error",
          "error"
        );
        running = false;
        break;
      }
      await slp(100);
      var afterCard = model.getSoulCardByUid(cur.uid);
      recordSoulRefineDetail(
        "魂力+觉醒",
        afterCard,
        rounds + 1,
        {
          target: attrName(tb) + " / " + attrName(ta),
          locks: "魂力" + baseLock.length + " · 觉醒" + awakeLock.length
        }
      );
      rounds++;
      addUiMetric(
        "soulRefine",
        1,
        UI_STATS.soulRefine % 10 === 0
          ? "魂卡洗练累计 " + UI_STATS.soulRefine + " 次"
          : "",
        "info"
      );
      st.textContent = cur.name + " 第" + rounds + "次 | 红锁 觉" + awakeLock.length + "/" + awakeTotal + " 魂" + baseLock.length + "/1 | 类型对 魂" + baseRight + "/" + baseArr.length;
      renderAttrs();
      if (rounds >= 8000) { st.textContent = "达到8000次，停止"; running = false; break; }
    }
    renderStopSummary("魂卡魂力/觉醒结束");
  }

  async function runDivine(){
    if (running || !cur || !cur.hasDivine) return;
    running = true;
    var divSel = body.querySelector("#sk_divmin");
    var minCount = divSel ? Number(divSel.value) : 3;
    var td = Number(body.querySelectorAll("select")[2].value);
    var rounds = 0;
    refineLocks.base = [];
    refineLocks.awake = [];
    syncNativeSoulLocks([], []);
    uiLog("魂卡天赐洗练开始", "info");
    while (running) {
      var costs = quenchCosts(true, 0);
      var missing = missingQuenchCosts(costs);
      if (missing.length) {
        st.textContent = "天赐洗练材料不足，已停止：" + missingQuenchText(missing);
        uiLog(
          "魂卡天赐洗练材料不足，已停止：" + missingQuenchText(missing),
          "error",
          "error"
        );
        running = false;
        break;
      }
      var beforeMaterials = materialSnapshot(costs);
      model.sendSoulCardDivine(cur.uid);
      if (!(await waitForMaterialConsumed(beforeMaterials, costs, 2200))) {
        st.textContent = "天赐洗练未扣除材料或请求失败，已停止";
        uiLog(
          "魂卡天赐洗练请求未成功，未扣除材料，已停止",
          "error",
          "error"
        );
        running = false;
        break;
      }
      await slp(100);
      var c = model.getSoulCardByUid(cur.uid);
      recordSoulRefineDetail(
        "天赐",
        c,
        rounds + 1,
        {
          target: attrName(td) + " ≥" + minCount,
          locks: "无锁定"
        }
      );
      var dq = c.divineQuenchAttr || [];
      var okCount = dq.filter(function(a){ return a.type === td; }).length;
      renderAttrs();
      if (okCount >= minCount) {
        model.sendSoulCardDivineSelect(cur.uid, 0);
        await slp(200);
        renderAttrs();
        st.innerHTML = cur.name + " 天赐 达成！（目标 " + okCount + "/" + dq.length + "，要求≥" + minCount + "）共 " + rounds + " 次";
        running = false; break;
      } else {
        model.sendSoulCardDivineSelect(cur.uid, -1);
      }
      rounds++;
      addUiMetric(
        "soulRefine",
        1,
        UI_STATS.soulRefine % 10 === 0
          ? "魂卡天赐洗练累计 " + UI_STATS.soulRefine + " 次"
          : "",
        "info"
      );
      st.textContent = cur.name + " 天赐 第" + rounds + "次 | 目标 " + okCount + "/" + dq.length + "（需≥" + minCount + "）";
      await slp(300);
      if (rounds >= 20000) { st.textContent = "达到20000次，停止"; running = false; break; }
    }
    renderStopSummary("魂卡天赐洗练结束");
  }

  cardSel.onchange = function(){ if (running) { st.textContent = "运行中不能换卡"; return; } loadCard(Number(cardSel.value)); };
  box.querySelector("#sk_stop").onclick = function(){ running = false; st.textContent = "已停止"; renderStopSummary("魂卡洗练停止"); };
  box.querySelector("#sk_close").onclick = function(){ running = false; if (box.parentNode) box.parentNode.removeChild(box); };

  var skDragHeader = box.querySelector("#sk_drag");
  var skDragging = false, skDragX = 0, skDragY = 0;
  function skMoveBox(e){
    if (!skDragging) return;
    var point = e.touches ? e.touches[0] : e;
    var width = box.offsetWidth || 380;
    box.style.left = Math.max(
      6,
      Math.min(window.innerWidth - width - 6, point.clientX - skDragX)
    ) + "px";
    box.style.top = Math.max(
      6,
      Math.min(window.innerHeight - 60, point.clientY - skDragY)
    ) + "px";
    box.style.right = "auto";
    if (e.cancelable) e.preventDefault();
  }
  function skEndDrag(){
    skDragging = false;
    document.removeEventListener("mousemove", skMoveBox);
    document.removeEventListener("mouseup", skEndDrag);
    document.removeEventListener("touchmove", skMoveBox);
    document.removeEventListener("touchend", skEndDrag);
  }
  function skBeginDrag(e){
    var point = e.touches ? e.touches[0] : e;
    var rect = box.getBoundingClientRect();
    skDragging = true;
    skDragX = point.clientX - rect.left;
    skDragY = point.clientY - rect.top;
    document.addEventListener("mousemove", skMoveBox);
    document.addEventListener("mouseup", skEndDrag);
    document.addEventListener("touchmove", skMoveBox, { passive: false });
    document.addEventListener("touchend", skEndDrag);
    if (e.cancelable) e.preventDefault();
  }
  skDragHeader.addEventListener("mousedown", skBeginDrag);
  skDragHeader.addEventListener("touchstart", skBeginDrag, { passive: false });

  loadCard(initialUid, autoLoadedCard);
  console.log("[魂卡洗练] 镶嵌卡数量=" + equipped.length);

  }
  var box = document.createElement("div");
  box.id = "yd_console_box";
  box.style.cssText = "position:fixed;top:46px;right:12px;z-index:999998;background:#151d16;color:#e6e0cf;padding:11px;border:2px solid #d7b46a;border-radius:12px;font:13px/1.4 sans-serif;width:304px;max-height:90vh;overflow:auto;box-shadow:0 8px 34px #000b";
  box.innerHTML =
    "<div id='yd_drag' style='display:flex;align-items:flex-start;cursor:move;user-select:none;margin:-3px -3px 7px;padding:3px;color:#ffe6a8'>" +
      "<div style='flex:1'>" +
        "<div style='font-size:17px;font-weight:bold'>跃动控制台</div>" +
        "<div style='font-size:10px;color:#9b9f91'>总功能入口 · 点进后选择子功能</div>" +
      "</div>" +
      "<button id='yd_settings_toggle' type='button' title='设置' style='width:30px;height:28px;padding:0;border:1px solid #6b715f;border-radius:7px;background:#282d25;color:#e8d9a8;font-size:18px;line-height:24px'>⚙</button>" +
    "</div>" +
    "<div id='yd_settings_panel' style='display:none;position:absolute;right:8px;top:47px;width:226px;padding:10px;border:1px solid #7d6a43;border-radius:10px;background:#151d16;box-shadow:0 8px 26px #000d;z-index:20;box-sizing:border-box'>" +
      "<div style='color:#ffe6a8;font-weight:bold;margin-bottom:7px'>日志与记录设置</div>" +
      "<div id='yd_log_filters' style='display:flex;gap:10px;align-items:center;margin-bottom:8px;color:#c8c5b8;font-size:11px'>" +
        "<span style='color:#788575'>日志：</span>" +
        "<label><input type='checkbox' data-log-type='normal'> 正常</label>" +
        "<label><input type='checkbox' data-log-type='rateLimit'> 限频</label>" +
        "<label><input type='checkbox' data-log-type='error'> 报错</label>" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:1fr 1fr;gap:6px'>" +
        "<button id='yd_open_report' type='button' style='padding:6px;border:1px solid #5f816d;border-radius:7px;background:#20352a;color:#b8f0c9;font-size:11px'>打开HTML</button>" +
        "<button id='yd_download_report' type='button' style='padding:6px;border:1px solid #6b715f;border-radius:7px;background:#282d25;color:#d8d2c3;font-size:11px'>下载HTML</button>" +
      "</div>" +
      "<div style='margin-top:6px;color:#788575;font-size:9px'>记录仅保存在当前页面内存；导出时才生成HTML文件。</div>" +
      "<button id='yd_settings_close' type='button' style='width:100%;margin-top:8px;padding:5px;border:1px solid #465141;border-radius:6px;background:#222c21;color:#c8c5b8;font-size:11px'>关闭设置</button>" +
    "</div>" +
    "<div id='yd_st' style='margin:5px 0 8px;padding:6px 8px;border:1px solid #354231;border-radius:7px;background:#1e281d;color:#9fd8ff;min-height:30px;box-sizing:border-box'>就绪（可并行；普通/黄金骰子互斥）</div>" +
    "<div id='yd_content'></div>" +
    "<div id='yd_stats' style='margin-top:8px;padding:7px 8px;border:1px solid #354231;border-radius:7px;background:#172018;color:#e6e0cf'></div>" +
    "<div id='yd_log' style='margin-top:7px;padding:4px 8px;border:1px solid #354231;border-radius:7px;background:#111811;max-height:112px;overflow:auto'></div>" +
    "<div style='display:flex;gap:6px;margin-top:8px'>" +
      "<button id='yd_stop' style='flex:1;padding:7px 3px;border:1px solid #c87555;border-radius:7px;background:#4a251c;color:#ffd2b7;font-weight:bold'>全部停止</button>" +
      "<button id='yd_close' style='flex:1;padding:7px 3px;border:1px solid #6b715f;border-radius:7px;background:#282d25;color:#c8c5b8'>关闭面板</button>" +
    "</div>";
  document.body.appendChild(box);
  var st = box.querySelector("#yd_st");
  var content = box.querySelector("#yd_content");
  var settingsToggle = box.querySelector("#yd_settings_toggle");
  var settingsPanel = box.querySelector("#yd_settings_panel");
  function setSettingsVisible(visible) {
    settingsPanel.style.display = visible ? "block" : "none";
  }
  settingsToggle.onclick = function (event) {
    event.stopPropagation();
    setSettingsVisible(settingsPanel.style.display !== "block");
  };
  settingsToggle.addEventListener("mousedown", function (event) {
    event.stopPropagation();
  });
  settingsToggle.addEventListener("touchstart", function (event) {
    event.stopPropagation();
  }, { passive: true });
  box.querySelector("#yd_settings_close").onclick = function () {
    setSettingsVisible(false);
  };
  Array.prototype.forEach.call(
    box.querySelectorAll("#yd_log_filters input[data-log-type]"),
    function (input) {
      var type = input.getAttribute("data-log-type");
      input.checked = UI_LOG_FILTERS[type] !== false;
      input.onchange = function () {
        UI_LOG_FILTERS[type] = !!input.checked;
        try {
          window.localStorage.setItem(
            UI_LOG_FILTER_KEY,
            JSON.stringify(UI_LOG_FILTERS)
          );
        } catch (e) {}
        renderUiLog();
      };
    }
  );
  resetUiSession();
  uiLog("控制台就绪，等待操作", "info");
  document.addEventListener("click", function(event) {
    var button = event.target && event.target.closest
      ? event.target.closest("button")
      : null;
    if (!button) return;
    if (
      button.closest("#yd_console_box") ||
      /^(yd_|sk_|se_)/.test(button.id || "")
    ) {
      recordUiClick(button);
    }
  }, true);
  document.addEventListener("click", function (event) {
    if (
      settingsPanel.style.display === "block" &&
      !settingsPanel.contains(event.target) &&
      !settingsToggle.contains(event.target)
    ) {
      setSettingsVisible(false);
    }
  });
  var NAME = { chest: "开箱", artifact: "神器", norm: "普通骰子", gold: "黄金骰子" };
  var FN = { chest: runChest, artifact: runArtifact, norm: runNormDice, gold: runGoldDice };
  var FEATURES = [
    { name: "秘境寻宝", icon: "宝", color: "#ffd67d", note: "普通骰子 · 黄金骰子", buttons: [
      { key: "norm", text: "普通骰子十连", note: "步数玩法 · 连续执行" },
      { key: "gold", text: "黄金骰子冲6点", note: "目标点数 · 自动领奖" }
    ] },
    { name: "魂卡", icon: "卡", color: "#c6a8ff", note: "洗练属性 · 淬炼提升", buttons: [
      { key: "soul", text: "魂卡洗练", note: "当前/洗出对照 · 目标属性" },
      { key: "soulEvolve", text: "魂卡淬炼", note: "自动带入当前魂卡 · 批量提升" }
    ] },
    { name: "开箱", icon: "箱", color: "#8fc6ff", note: "批量开启 · 自动出售 · 1/2/3/5倍", buttons: [
      { key: "chest", text: "开箱50并出售", note: "批量开箱 · 自动清理" },
      { key: "chestSpeed", text: chestSpeedText(), note: "1x稳定 · 2x温和 · 3/5极限" }
    ] },
    { name: "神器", icon: "器", color: "#ffb879", note: "锻造装备 · 自动分解", buttons: [
      { key: "artifact", text: "神器锻造并分解", note: "锻造升级 · 自动分解" }
    ] }
  ];
  var activeFeature = -1;

  function actionStyle() {
    return "display:block;width:100%;margin:3px 0;padding:7px 9px;border:1px solid #4a5845;border-radius:7px;background:#222c21;color:#f1ead8;text-align:left;font:12px sans-serif;box-sizing:border-box";
  }

  function renderConsole() {
    content.innerHTML = "";
    if (activeFeature < 0) {
      FEATURES.forEach(function(feature, featureIndex) {
        var button = document.createElement("button");
        button.type = "button";
        button.style.cssText = "display:flex;align-items:center;width:100%;margin:5px 0;padding:8px;border:1px solid #465141;border-radius:9px;background:#1c261b;color:#f1ead8;text-align:left;font:12px sans-serif;box-sizing:border-box";
        button.innerHTML =
          "<div style='width:38px;height:38px;line-height:38px;text-align:center;border:1px solid " +
          feature.color + ";border-radius:9px;background:#273024;color:" + feature.color +
          ";font-weight:bold;font-size:16px'>" + feature.icon + "</div>" +
          "<div style='flex:1;margin-left:9px'>" +
            "<div style='font-weight:bold;color:" + feature.color + ";font-size:14px'>" + feature.name + "</div>" +
            "<div style='font-size:10px;color:#939b8b;margin-top:1px'>" + feature.note + "</div>" +
          "</div>" +
          "<div style='color:#8e9384;font-size:18px'>›</div>";
        button.onclick = function() {
          if (!__consoleAllowed()) return;
          activeFeature = featureIndex;
          renderConsole();
        };
        content.appendChild(button);
      });
      return;
    }

    var feature = FEATURES[activeFeature];
    var head = document.createElement("div");
    head.style.cssText = "display:flex;align-items:center;padding:5px 2px 7px;border-bottom:1px solid #354231";
    head.innerHTML =
      "<button id='yd_back' type='button' style='width:58px;padding:5px;border:1px solid #6f7668;border-radius:6px;background:#282d25;color:#d5d0c2'>‹ 返回</button>" +
      "<div style='flex:1;margin-left:9px'>" +
        "<div style='font-size:14px;font-weight:bold;color:" + feature.color + "'>" + feature.name + "</div>" +
        "<div style='font-size:10px;color:#8e9384'>" + feature.buttons.length + " 个子功能</div>" +
      "</div>";
    content.appendChild(head);
    head.querySelector("#yd_back").onclick = function() {
      activeFeature = -1;
      renderConsole();
    };

    feature.buttons.forEach(function(item) {
      var button = document.createElement("button");
      button.type = "button";
      button.style.cssText = actionStyle();
      button.innerHTML =
        "<div style='font-weight:bold;color:#ffe3a0'>" + item.text + "</div>" +
        "<div style='font-size:10px;color:#939b8b;margin-top:1px'>" + item.note + "</div>";
      button.onclick = function() {
        if (!__consoleAllowed()) return;
        if (item.key === "soul") {
          try { openSoulPanel(); } catch(e) { st.textContent = "魂卡面板出错：" + (e && e.message || e); }
        } else if (item.key === "soulEvolve") {
          try { openSoulEvolvePanel(); } catch(e) { st.textContent = "魂卡淬炼出错：" + (e && e.message || e); }
        } else if (item.key === "chestSpeed") {
          var speedIndex = CHEST_SPEEDS.indexOf(chestSpeed);
          setChestSpeed(CHEST_SPEEDS[(speedIndex + 1) % CHEST_SPEEDS.length]);
          item.text = chestSpeedText();
          var speedTitle = button.querySelector("div");
          if (speedTitle) speedTitle.textContent = item.text;
          refreshStatus();
          st.textContent = "开箱倍速已设为 " + chestSpeed + "x" +
            (ACTIVE.chest ? "，当前任务立即生效" : "");
          uiLog(
            "开箱倍速切换为 " + chestSpeed + "x（实际约" +
            chestProfile().factor + "x）",
            "info"
          );
        } else {
          start(item.key);
        }
      };
      content.appendChild(button);
    });
  }

  function refreshStatus() {
    var list = [];
    for (var k in ACTIVE) {
      if (ACTIVE[k]) list.push(k === "chest" ? NAME[k] + " " + chestSpeed + "x" : NAME[k]);
    }
    st.textContent = list.length ? ("运行中：" + list.join("、")) : "就绪（可并行；普通/黄金骰子互斥）";
  }
  function start(kind) {
    if (!__consoleAllowed()) return;
    if (ACTIVE[kind]) { st.textContent = NAME[kind] + " 已在运行"; return; }
    if (kind === "norm" && ACTIVE.gold) { STOP.gold = true; }
    if (kind === "gold" && ACTIVE.norm) { STOP.norm = true; }
    ACTIVE[kind] = true; STOP[kind] = false; refreshStatus();
    uiLog("启动任务：" + NAME[kind], "info");
    Promise.resolve().then(FN[kind]).then(function(){
      ACTIVE[kind] = false;
      refreshStatus();
      uiLog("任务结束：" + NAME[kind], "success");
      if (kind === "chest" && chestLastResult) {
        const sec = Math.max(0.1, chestLastResult.elapsedMs / 1000).toFixed(1);
        st.textContent =
          "开箱结束：" + chestLastResult.completedBatches + "批 · " +
          chestLastResult.speed + "档（约" + chestLastResult.factor + "x） · " +
          "限频" + chestLastResult.rateLimitCount + "次 · 用时" + sec + "秒";
      }
      if (!Object.keys(ACTIVE).some(function (key) { return ACTIVE[key]; })) {
        renderStopSummary("任务结束汇总");
      }
    }).catch(function(e){
      ACTIVE[kind] = false;
      refreshStatus();
      st.textContent = NAME[kind] + " 出错：" + (e && e.message || e);
      addUiMetric(
        "error",
        1,
        NAME[kind] + "异常：" + (e && e.message || e),
        "error"
      );
      if (!Object.keys(ACTIVE).some(function (key) { return ACTIVE[key]; })) {
        renderStopSummary("任务异常停止汇总");
      }
    });
  }
  box.querySelector("#yd_stop").onclick = function(){
    var activeBeforeStop = Object.keys(ACTIVE)
      .filter(function (key) { return ACTIVE[key]; })
      .map(function (key) { return NAME[key]; });
    for (var k in STOP) STOP[k] = true;
    ACTIVE.artifact = false;
    ACTIVE.norm = false;
    ACTIVE.gold = false;
    uiLog(
      activeBeforeStop.length
        ? "请求停止：" + activeBeforeStop.join("、")
        : "当前没有运行任务",
      "warn"
    );
    if (ACTIVE.chest) {
      refreshStatus();
      st.textContent = "开箱正在停止：当前批装备出售完成后结束";
    } else {
      ACTIVE.chest = false;
      st.textContent = "已停止全部";
    }
    renderStopSummary("停止汇总");
  };
  box.querySelector("#yd_open_report").onclick = openSessionReport;
  box.querySelector("#yd_download_report").onclick = downloadSessionReport;
  box.querySelector("#yd_close").onclick = function(){ for (var k in STOP) STOP[k] = true; for (var k2 in ACTIVE) ACTIVE[k2] = false; if (box.parentNode) box.parentNode.removeChild(box); };

  var dragHeader = box.querySelector("#yd_drag");
  var dragging = false, dragX = 0, dragY = 0;
  function moveBox(e) {
    if (!dragging) return;
    var point = e.touches ? e.touches[0] : e;
    box.style.left = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, point.clientX - dragX)) + "px";
    box.style.top = Math.max(0, Math.min(window.innerHeight - 60, point.clientY - dragY)) + "px";
    box.style.right = "auto";
    if (e.cancelable) e.preventDefault();
  }
  function endDrag() {
    dragging = false;
    document.removeEventListener("mousemove", moveBox);
    document.removeEventListener("mouseup", endDrag);
    document.removeEventListener("touchmove", moveBox);
    document.removeEventListener("touchend", endDrag);
  }
  function beginDrag(e) {
    var point = e.touches ? e.touches[0] : e;
    var rect = box.getBoundingClientRect();
    dragging = true;
    dragX = point.clientX - rect.left;
    dragY = point.clientY - rect.top;
    document.addEventListener("mousemove", moveBox);
    document.addEventListener("mouseup", endDrag);
    document.addEventListener("touchmove", moveBox, { passive: false });
    document.addEventListener("touchend", endDrag);
    if (e.cancelable) e.preventDefault();
  }
  dragHeader.addEventListener("mousedown", beginDrag);
  dragHeader.addEventListener("touchstart", beginDrag, { passive: false });

  renderConsole();
  console.log("[跃动控制台] 已加载（并行版）");
})();
