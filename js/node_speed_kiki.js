/**
 * 节点测速 v1.0.4
 * Loon Generic script; long-press a node and run. Measures real download
 * throughput pinned to that node via $httpClient node parameter.
 *
 * Key fixes in v1.0.4:
 * - Multi-source fallback: auto tries Cloudflare first; on HTTP 403 / challenge
 *   (Cf-Mitigated) immediately trips and switches to Range-based static CDNs
 *   (CacheFly / OVH), with optional Fast.com (Netflix OCA) source selector.
 * - Strict byte budget with inFlightBytes so downloads never overshoot size_mb.
 * - Memory-safe dynamic chunk sizing (<=16 MB peak in-flight buffer).
 * - Merged active-window timing over successful segments only (dead/slow 403
 *   tails never drag down measured Mbps) plus post-warmup steady estimate.
 * - Recursive setTimeout progress notifications (Loon setInterval fires once).
 * - binary-mode + Accept-Encoding: identity + full Safari UA + HTML escaping.
 *
 * Maintainer: https://github.com/kiki0-zz/QX_rules
 */
'use strict';

(function () {
  var SAFARI_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  var FAST_API_URL = 'https://api.fast.com/netflix/speedtest/v2?https=true&token=YXNkZmFzZGxmbnNkYWZoYXNkZmhrYWxm&urlCount=5';
  var HARD_MAX_MS = 55000;
  var MIN_CHUNK_TAIL = 250000;

  var params = (typeof $environment !== 'undefined' && $environment && $environment.params) || {};
  var node = typeof params.node === 'string' ? params.node.trim() : '';
  if (!node && params.nodeInfo && typeof params.nodeInfo.name === 'string') node = params.nodeInfo.name.trim();

  var conf = {};
  if (typeof $argument !== 'undefined' && $argument) {
    if (typeof $argument === 'object') conf = $argument;
    else {
      try { conf = JSON.parse($argument); } catch (e) { conf = {}; }
    }
  }
  if (!node && typeof conf.node === 'string') node = conf.node.trim();

  var scriptName = (typeof $script !== 'undefined' && $script && $script.name) || '';
  var mode = (conf.mode === 'multi' || scriptName.indexOf('多线程') >= 0) ? 'multi' : 'single';
  var rawSource = typeof conf.source === 'string' ? conf.source.replace(/^["'\s]+|["'\s]+$/g, '').toLowerCase() : 'auto';
  var sourceKey = (rawSource === 'cloudflare' || rawSource === 'fast' || rawSource === 'cdn') ? rawSource : 'auto';
  var sizeMB = Number(conf.size_mb);
  if (!(sizeMB > 0)) sizeMB = 25;
  sizeMB = Math.max(5, Math.min(100, sizeMB));
  var conns = mode === 'multi' ? Math.max(2, Math.min(8, Number(conf.conns) || 4)) : 1;
  var baseDeadlineS = Number(conf.deadline_s);
  if (!(baseDeadlineS > 0)) baseDeadlineS = 15;
  var deadlineMs = Math.max(5, Math.min(60, baseDeadlineS)) * 1000;

  var targetBytes = Math.round(sizeMB * 1000000);
  var chunkBytes = conns >= 8 ? 2000000 : (conns >= 4 ? 3000000 : (sizeMB <= 10 ? 2500000 : 4000000));
  var modeLabel = mode === 'multi' ? ('多线程 ×' + conns) : '单线程';

  var SOURCES = {
    cloudflare: { id: 'cloudflare', label: 'Cloudflare', type: 'cf' },
    fast: { id: 'fast', label: 'Fast.com', type: 'fast' },
    cachefly: { id: 'cachefly', label: 'CacheFly CDN', type: 'range', url: 'https://cachefly.cachefly.net/100mb.test', maxOffset: 95000000 },
    ovh: { id: 'ovh', label: 'OVH CDN', type: 'range', url: 'https://proof.ovh.net/files/10Mb.dat', maxOffset: 9500000 }
  };

  var PLANS = {
    auto: ['cloudflare', 'cachefly', 'ovh'],
    cloudflare: ['cloudflare'],
    fast: ['fast', 'cachefly', 'ovh'],
    cdn: ['cachefly', 'ovh']
  };
  var plan = PLANS[sourceKey];

  var done = false;
  var scriptStart = Date.now();
  var hardCapTime = scriptStart + HARD_MAX_MS;
  var deadline = scriptStart + deadlineMs;
  var timedOut = false;

  var planIdx = 0;
  var gen = 0;
  var active = 0;
  var inFlightBytes = 0;
  var totalValidBytes = 0;
  var sourceGotBytes = 0;
  var sourceTargetBytes = targetBytes;
  var offset = 0;
  var fastUrls = [];
  var fastCity = '';
  var fastIdx = 0;
  var segments = [];
  var consecutiveErrors = 0;
  var switchNotes = [];
  var allErrors = [];
  var bestSnapshot = null;
  var currentSource = SOURCES[plan[0]];
  var sourceLabel = currentSource.label;
  var lastNotifyMs = 0;

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function byteLen(data) {
    if (!data) return 0;
    if (typeof data.byteLength === 'number') return data.byteLength;
    if (typeof data.length === 'number') return data.length;
    return 0;
  }

  function getHeader(headers, target) {
    if (!headers || typeof headers !== 'object') return '';
    var lower = target.toLowerCase();
    for (var k in headers) {
      if (Object.prototype.hasOwnProperty.call(headers, k) && k.toLowerCase() === lower) {
        return String(headers[k] == null ? '' : headers[k]);
      }
    }
    return '';
  }

  function mergeIntervalsMs(segs) {
    if (!segs.length) return 0;
    var sorted = segs.slice().sort(function (a, b) { return a.start - b.start; });
    var total = 0;
    var cs = sorted[0].start;
    var ce = sorted[0].end;
    for (var i = 1; i < sorted.length; i++) {
      var s = sorted[i];
      if (s.start <= ce) {
        if (s.end > ce) ce = s.end;
      } else {
        total += Math.max(0, ce - cs);
        cs = s.start;
        ce = s.end;
      }
    }
    total += Math.max(0, ce - cs);
    return total;
  }

  function calcMetrics(segs, bytes) {
    if (!segs.length || bytes <= 0) return { mbps: 0, ms: 0, steadyMbps: 0 };
    var mergedMs = mergeIntervalsMs(segs);
    var ms = mergedMs > 0 ? mergedMs : 1;
    var mbps = bytes * 8 / ms * 1000 / 1e6;
    var steadyMbps = 0;
    if (segs.length >= 3) {
      var byEnd = segs.slice().sort(function (a, b) { return a.end - b.end; });
      var tWarm = byEnd[0].end;
      var tEnd = byEnd[byEnd.length - 1].end;
      var winMs = tEnd - tWarm;
      if (winMs >= 800) {
        var winBytes = 0;
        for (var i = 0; i < segs.length; i++) {
          var sg = segs[i];
          var dur = sg.end - sg.start;
          if (dur <= 0 || sg.end <= tWarm) continue;
          var ovStart = sg.start > tWarm ? sg.start : tWarm;
          var ov = sg.end - ovStart;
          if (ov > 0) winBytes += sg.bytes * (ov / dur);
        }
        if (winBytes >= 1500000) {
          steadyMbps = winBytes * 8 / winMs * 1000 / 1e6;
        }
      }
    }
    return { mbps: mbps, ms: ms, steadyMbps: steadyMbps };
  }

  function makeSnapshot() {
    var m = calcMetrics(segments, sourceGotBytes);
    return {
      sourceLabel: sourceLabel,
      bytes: sourceGotBytes,
      totalBytes: totalValidBytes,
      mbps: m.mbps,
      ms: m.ms,
      steadyMbps: m.steadyMbps,
      notes: switchNotes.slice(),
      errors: allErrors.slice(),
      timedOut: timedOut
    };
  }

  function finishPlain(title, content) {
    if (done) return;
    done = true;
    $done({ title: title, content: content });
  }

  function report(forcedSnap) {
    if (done) return;
    var snap = forcedSnap;
    if (!snap) {
      if (sourceGotBytes > 0) snap = makeSnapshot();
      else if (bestSnapshot) snap = bestSnapshot;
    }
    if (!snap || snap.bytes <= 0) {
      var detail = allErrors.length ? allErrors[allErrors.length - 1] : '未获取到有效数据';
      var errHtml = '<div style="font-family:-apple-system;padding:6px 2px">'
        + '<div style="font-size:13px;color:#888">' + escHtml(node) + ' · ' + escHtml(modeLabel) + '</div>'
        + '<div style="font-size:24px;font-weight:700;color:#E03131;margin:4px 0">测速失败</div>'
        + '<div style="font-size:13px;color:#E03131">' + escHtml(detail) + '</div>'
        + (switchNotes.length ? '<div style="font-size:12px;color:#888;margin-top:4px">' + escHtml(switchNotes.join(' · ')) + '</div>' : '')
        + '</div>';
      done = true;
      $done({ title: '节点测速 · ' + modeLabel, htmlMessage: errHtml, icon: 'speedometer' });
      return;
    }

    var mbps = snap.mbps;
    var color = mbps >= 50 ? '#099268' : (mbps >= 20 ? '#E8590C' : '#E03131');
    var showTotalBytes = Math.max(snap.bytes, totalValidBytes);
    var extraParts = ['测速源：' + snap.sourceLabel];
    if (snap.steadyMbps > 0 && Math.abs(snap.steadyMbps - mbps) >= 3) {
      extraParts.unshift('稳态约 ' + snap.steadyMbps.toFixed(1) + ' Mbps');
    }
    var notesLine = snap.notes.length ? snap.notes.join(' · ') : '';

    var dlText = Math.abs(showTotalBytes - snap.bytes) >= 100000
      ? ('测速 ' + (snap.bytes / 1e6).toFixed(1) + ' MB（共 ' + (showTotalBytes / 1e6).toFixed(1) + '/' + sizeMB + ' MB）')
      : ('下载 ' + (snap.bytes / 1e6).toFixed(1) + '/' + sizeMB + ' MB');

    var html = '<div style="font-family:-apple-system;padding:6px 2px">'
      + '<div style="font-size:13px;color:#888">' + escHtml(node) + ' · ' + escHtml(modeLabel) + '</div>'
      + '<div style="font-size:34px;font-weight:700;color:' + color + '">' + mbps.toFixed(1) + ' <span style="font-size:15px">Mbps</span></div>'
      + '<div style="font-size:13px;color:#888">' + (mbps / 8).toFixed(1) + ' MB/s · ' + dlText + ' · 耗时 ' + (snap.ms / 1000).toFixed(1) + ' 秒'
      + (snap.timedOut ? '（已达时限）' : '') + '</div>'
      + '<div style="font-size:12px;color:#666;margin-top:4px">' + escHtml(extraParts.join(' · ')) + '</div>'
      + (notesLine ? '<div style="font-size:12px;color:#E8590C;margin-top:2px">' + escHtml(notesLine) + '</div>' : '')
      + '</div>';
    done = true;
    $done({ title: '节点测速 · ' + modeLabel, htmlMessage: html, icon: 'speedometer' });
  }

  function postProgress(text) {
    try {
      $notification.post('节点测速中', node, text);
    } catch (e) {}
  }

  function scheduleProgress() {
    setTimeout(function () {
      if (done) return;
      var cur = calcMetrics(segments, sourceGotBytes);
      var msg = sourceLabel + ' · 已下 ' + (totalValidBytes / 1e6).toFixed(1) + '/' + sizeMB + ' MB';
      if (cur.mbps > 0) msg += ' · 约 ' + cur.mbps.toFixed(1) + ' Mbps';
      postProgress(msg);
      lastNotifyMs = Date.now();
      scheduleProgress();
    }, 3000);
  }

  function tryNextSource(reason, isFatalBlock) {
    if (done) return;
    if (reason) allErrors.push(currentSource.label + ': ' + reason);

    if (sourceGotBytes > 0) {
      var snap = makeSnapshot();
      if (!bestSnapshot || snap.bytes >= bestSnapshot.bytes) bestSnapshot = snap;
    }

    // If we already gathered most of the requested budget, stop cleanly.
    if (totalValidBytes >= targetBytes * 0.85) {
      report();
      return;
    }

    if (planIdx + 1 >= plan.length) {
      if (isFatalBlock) switchNotes.push(currentSource.label + ' ' + reason);
      report();
      return;
    }

    switchNotes.push(currentSource.label + ' ' + reason + '，已切换 ' + SOURCES[plan[planIdx + 1]].label);
    gen++;
    planIdx++;
    active = 0;
    inFlightBytes = 0;
    sourceGotBytes = 0;
    offset = 0;
    fastUrls = [];
    fastCity = '';
    fastIdx = 0;
    segments = [];
    consecutiveErrors = 0;
    currentSource = SOURCES[plan[planIdx]];
    sourceLabel = currentSource.label;
    sourceTargetBytes = Math.max(2000000, targetBytes - totalValidBytes);

    // Ensure fallback source gets at least 8s if the previous source hung before failing.
    var now = Date.now();
    if (deadline - now < 8000 && now < hardCapTime - 2000) {
      deadline = Math.min(hardCapTime, now + 10000);
    }

    if (now - lastNotifyMs > 1200) {
      postProgress('切换至 ' + sourceLabel + '（' + reason + '）');
      lastNotifyMs = now;
    }
    startCurrentSource();
  }

  function pickRequestSpec(reqBytes) {
    var headers = {
      'User-Agent': SAFARI_UA,
      'Accept': '*/*',
      'Accept-Encoding': 'identity'
    };
    if (currentSource.type === 'cf') {
      headers['Origin'] = 'https://speed.cloudflare.com';
      headers['Referer'] = 'https://speed.cloudflare.com/';
      return {
        url: 'https://speed.cloudflare.com/__down?bytes=' + reqBytes + '&r=' + Math.random().toString(36).slice(2),
        headers: headers
      };
    }
    if (currentSource.type === 'fast') {
      var targetUrl = fastUrls[fastIdx % fastUrls.length];
      fastIdx++;
      headers['Referer'] = 'https://fast.com/';
      headers['Range'] = 'bytes=0-' + (reqBytes - 1);
      return { url: targetUrl, headers: headers };
    }
    var curOff = offset;
    if (curOff + reqBytes > currentSource.maxOffset) curOff = 0;
    offset = curOff + reqBytes;
    if (offset >= currentSource.maxOffset) offset = 0;
    headers['Range'] = 'bytes=' + curOff + '-' + (curOff + reqBytes - 1);
    headers['Cache-Control'] = 'no-cache';
    return { url: currentSource.url, headers: headers };
  }

  function worker(myGen) {
    if (done || myGen !== gen) return;
    var remainBudget = sourceTargetBytes - (sourceGotBytes + inFlightBytes);
    if (remainBudget <= 0) {
      if (active === 0 && sourceGotBytes > 0) report();
      return;
    }
    var reqBytes = Math.min(chunkBytes, remainBudget);
    if (reqBytes < MIN_CHUNK_TAIL && sourceGotBytes > 0) {
      if (active === 0) report();
      return;
    }
    var remainMs = deadline - Date.now();
    if (remainMs <= 300) {
      timedOut = sourceGotBytes < sourceTargetBytes;
      if (active === 0) report();
      return;
    }

    var spec = pickRequestSpec(reqBytes);
    var reqStart = Date.now();
    active++;
    inFlightBytes += reqBytes;

    try {
      $httpClient.get({
        url: spec.url,
        node: node,
        timeout: Math.min(remainMs, 15000),
        headers: spec.headers,
        'binary-mode': true,
        'auto-redirect': true,
        'auto-cookie': false,
        alpn: 'h1'
      }, function (err, resp, data) {
        if (done || myGen !== gen) return;
        var reqEnd = Date.now();
        active--;
        inFlightBytes = Math.max(0, inFlightBytes - reqBytes);

        if (err) {
          if (reqEnd >= deadline) {
            timedOut = sourceGotBytes < sourceTargetBytes;
            if (active === 0) report();
            return;
          }
          consecutiveErrors++;
          var errText = String(err).slice(0, 60);
          if (consecutiveErrors >= 2 || (sourceGotBytes === 0 && active === 0)) {
            tryNextSource(errText, false);
            return;
          }
          allErrors.push(currentSource.label + ': ' + errText);
          worker(myGen);
          return;
        }

        var status = resp ? Number(resp.status) : 0;
        var cfMitigated = getHeader(resp && resp.headers, 'cf-mitigated');
        var contentType = getHeader(resp && resp.headers, 'content-type').toLowerCase();
        var isChallenge = status === 403 || status === 429 || !!cfMitigated;

        if (isChallenge) {
          var reason = cfMitigated ? ('质询 ' + (status || 403)) : ('HTTP ' + status);
          tryNextSource(reason, true);
          return;
        }

        var okStatus = currentSource.type === 'cf' ? (status === 200) : (status === 200 || status === 206);
        var got = byteLen(data);
        var minOkBytes = Math.min(reqBytes, 65536);

        if (!okStatus || contentType.indexOf('text/html') >= 0 || got < minOkBytes) {
          consecutiveErrors++;
          var badMsg = !okStatus ? ('HTTP ' + status) : (contentType.indexOf('text/html') >= 0 ? '返回网页(可能被拦截)' : ('响应过小 ' + got + 'B'));
          if (consecutiveErrors >= 2 || (sourceGotBytes === 0 && active === 0)) {
            tryNextSource(badMsg, false);
            return;
          }
          allErrors.push(currentSource.label + ': ' + badMsg);
          worker(myGen);
          return;
        }

        consecutiveErrors = 0;
        sourceGotBytes += got;
        totalValidBytes += got;
        segments.push({ start: reqStart, end: Math.max(reqEnd, reqStart + 1), bytes: got });

        if (sourceGotBytes >= sourceTargetBytes || Date.now() >= deadline) {
          if (Date.now() >= deadline && sourceGotBytes < sourceTargetBytes) timedOut = true;
          if (active === 0) report();
          return;
        }
        worker(myGen);
      });
    } catch (e) {
      if (done || myGen !== gen) return;
      active--;
      inFlightBytes = Math.max(0, inFlightBytes - reqBytes);
      tryNextSource(String(e).slice(0, 60), false);
    }
  }

  function startWorkers(myGen) {
    for (var i = 0; i < conns; i++) worker(myGen);
  }

  function startCurrentSource() {
    var myGen = gen;
    if (currentSource.type !== 'fast') {
      startWorkers(myGen);
      return;
    }
    var remainMs = Math.min(8000, Math.max(1000, deadline - Date.now()));
    try {
      $httpClient.get({
        url: FAST_API_URL,
        node: node,
        timeout: remainMs,
        headers: {
          'User-Agent': SAFARI_UA,
          'Accept': 'application/json',
          'Accept-Encoding': 'identity',
          'Referer': 'https://fast.com/'
        },
        'auto-redirect': true,
        'auto-cookie': false
      }, function (err, resp, data) {
        if (done || myGen !== gen) return;
        if (err || !resp || Number(resp.status) !== 200 || !data) {
          var code = resp ? ('HTTP ' + resp.status) : String(err || '无响应').slice(0, 40);
          tryNextSource('OCA获取失败(' + code + ')', false);
          return;
        }
        var parsed = null;
        try { parsed = JSON.parse(data); } catch (e) { parsed = null; }
        var targets = (parsed && Array.isArray(parsed.targets)) ? parsed.targets : [];
        var urls = [];
        for (var i = 0; i < targets.length; i++) {
          var u = targets[i] && targets[i].url;
          if (typeof u === 'string' && u.indexOf('https://') === 0) urls.push(u);
        }
        if (!urls.length) {
          tryNextSource('无可用 OCA 节点', false);
          return;
        }
        fastUrls = urls;
        var loc = targets[0] && targets[0].location;
        fastCity = loc && (loc.city || loc.country) ? String(loc.city || loc.country) : '';
        sourceLabel = fastCity ? ('Fast.com (' + fastCity + ')') : 'Fast.com';
        startWorkers(myGen);
      });
    } catch (e) {
      if (done || myGen !== gen) return;
      tryNextSource('OCA请求异常', false);
    }
  }

  function scheduleHardStop() {
    var delay = Math.max(500, deadline - Date.now() + 1500);
    setTimeout(function () {
      if (done) return;
      var remain = deadline - Date.now();
      if (remain > 0) {
        scheduleHardStop();
        return;
      }
      timedOut = sourceGotBytes < sourceTargetBytes;
      report();
    }, delay);
  }

  if (!node) {
    finishPlain('节点测速', '请在 Loon「节点」页面长按某个节点，再运行本脚本。');
    return;
  }

  postProgress(modeLabel + '测速中（' + sourceLabel + '，上限 ' + sizeMB + ' MB）…');
  lastNotifyMs = Date.now();
  scheduleProgress();
  scheduleHardStop();
  startCurrentSource();
})();
