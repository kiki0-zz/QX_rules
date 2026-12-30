/**
 * 节点测速 v1.0.3
 * Loon Generic script; long-press a node and run. Measures real download
 * throughput pinned to that node via $httpClient node parameter.
 * Downloads in 2MB chunks with a hard deadline (default 15s): slow nodes
 * stop at the deadline and report speed from completed chunks instead of
 * hanging. mode=single: 1 connection; mode=multi: N concurrent.
 * Source: Cloudflare speed test __down endpoint.
 * Maintainer: https://github.com/kiki0-zz/QX_rules
 */
'use strict';

(function () {
  var params = (typeof $environment !== 'undefined' && $environment && $environment.params) || {};
  var node = typeof params.node === 'string' ? params.node.trim() : '';
  if (!node && params.nodeInfo && typeof params.nodeInfo.name === 'string') node = params.nodeInfo.name.trim();
  var conf = {};
  if (typeof $argument !== 'undefined' && $argument) {
    if (typeof $argument === 'object') conf = $argument;
    else { try { conf = JSON.parse($argument); } catch (e) { conf = {}; } }
  }
  if (!node && typeof conf.node === 'string') node = conf.node.trim();
  var scriptName = (typeof $script !== 'undefined' && $script && $script.name) || '';
  var mode = (conf.mode === 'multi' || scriptName.indexOf('多线程') >= 0) ? 'multi' : 'single';
  var sizeMB = Number(conf.size_mb) > 0 ? Number(conf.size_mb) : 25;
  var conns = mode === 'multi' ? Math.max(2, Math.min(8, Number(conf.conns) || 4)) : 1;
  var deadlineMs = (Number(conf.deadline_s) > 0 ? Number(conf.deadline_s) : 15) * 1000;
  var done = false;

  function finish(title, content) {
    if (done) return;
    done = true;
    $done({ title: title, content: content });
  }

  if (!node) {
    finish('节点测速', '请在 Loon「节点」页面长按某个节点，再运行本脚本。');
    return;
  }

  var CHUNK = 5000000;
  var targetBytes = Math.round(sizeMB * 1000000);
  var gotBytes = 0, active = 0, errors = [];
  var t0 = Date.now();
  var deadline = t0 + deadlineMs;
  var timedOut = false;

  try {
    $notification.post('节点测速', node, (mode === 'multi' ? '多线程 ×' + conns : '单线程') + '测速中，最多 ' + (deadlineMs / 1000) + ' 秒…');
  } catch (e) {}

  function report() {
    var ms = Date.now() - t0;
    var mbps = gotBytes * 8 / ms * 1000 / 1e6;
    var label = mode === 'multi' ? ('多线程 ×' + conns) : '单线程';
    var color = mbps >= 50 ? '#099268' : (mbps >= 20 ? '#E8590C' : '#E03131');
    var html = '<div style="font-family:-apple-system;padding:6px 2px">'
      + '<div style="font-size:13px;color:#888">' + node + ' · ' + label + '</div>'
      + '<div style="font-size:34px;font-weight:700;color:' + color + '">' + mbps.toFixed(1) + ' <span style="font-size:15px">Mbps</span></div>'
      + '<div style="font-size:13px;color:#888">' + (mbps / 8).toFixed(1) + ' MB/s · 下载 ' + (gotBytes / 1e6).toFixed(1) + '/' + sizeMB + ' MB · 耗时 ' + (ms / 1000).toFixed(1) + ' 秒'
      + (timedOut ? '（已达时限）' : '') + '</div>'
      + (errors.length ? '<div style="font-size:12px;color:#E03131">失败请求 ' + errors.length + '：' + errors[0] + '</div>' : '')
      + '</div>';
    if (done) return;
    done = true;
    $done({ title: '节点测速 · ' + label, htmlMessage: html, icon: 'speedometer' });
  }

  function worker() {
    if (done) return;
    if (gotBytes >= targetBytes) { if (active === 0) report(); return; }
    var remain = deadline - Date.now();
    if (remain <= 0) { timedOut = true; if (active === 0) report(); return; }
    active++;
    var url = 'https://speed.cloudflare.com/__down?bytes=' + CHUNK + '&r=' + Math.random();
    try {
      $httpClient.get({ url: url, node: node, timeout: Math.min(remain, 20000), headers: { 'User-Agent': 'Mozilla/5.0' } }, function (err, resp, data) {
        active--;
        if (done) return;
        if (err) {
          if (Date.now() >= deadline) timedOut = true;
          else errors.push(String(err).slice(0, 60));
        } else if (resp && resp.status === 200 && data) gotBytes += data.length;
        else errors.push('HTTP ' + (resp ? resp.status : '?'));
        if (gotBytes >= targetBytes || Date.now() >= deadline) {
          if (Date.now() >= deadline && gotBytes < targetBytes) timedOut = true;
          if (active === 0) report();
          return;
        }
        worker();
      });
    } catch (e) {
      active--;
      errors.push(String(e).slice(0, 60));
      if (active === 0) report();
    }
  }

  var progressTimer = setInterval(function () {
    if (done) { clearInterval(progressTimer); return; }
    var ms = Date.now() - t0;
    var mbps = gotBytes * 8 / ms * 1000 / 1e6;
    try {
      $notification.post('节点测速中', node, '已下载 ' + (gotBytes / 1e6).toFixed(1) + '/' + sizeMB + ' MB · 当前约 ' + mbps.toFixed(1) + ' Mbps');
    } catch (e) {}
  }, 3000);

  // Hard stop: even if a request never returns, report what we have.
  setTimeout(function () {
    if (!done) { timedOut = gotBytes < targetBytes; report(); }
  }, deadlineMs + 2000);

  for (var i = 0; i < conns; i++) worker();
})();
