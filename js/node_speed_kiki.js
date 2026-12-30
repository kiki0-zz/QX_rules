/**
 * 节点测速 v1.0.1
 * Loon Generic script; long-press a node and run. Measures real download
 * throughput pinned to that node via $httpClient node parameter.
 * mode=single: 1 connection; mode=multi: N concurrent connections.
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

  var totalBytes = Math.round(sizeMB * 1000000);
  var eachBytes = Math.round(totalBytes / conns);
  var finished = 0, gotBytes = 0, errors = [];
  var t0 = Date.now();

  function one() {
    var url = 'https://speed.cloudflare.com/__down?bytes=' + eachBytes + '&r=' + Math.random();
    try {
      $httpClient.get({ url: url, node: node, timeout: 60000, headers: { 'User-Agent': 'Mozilla/5.0' } }, function (err, resp, data) {
        if (err) errors.push(String(err).slice(0, 80));
        else if (resp && resp.status === 200 && data) gotBytes += data.length;
        else errors.push('HTTP ' + (resp ? resp.status : '?'));
        if (++finished === conns) report();
      });
    } catch (e) {
      errors.push(String(e).slice(0, 80));
      if (++finished === conns) report();
    }
  }

  function report() {
    var ms = Date.now() - t0;
    var mbps = gotBytes * 8 / ms * 1000 / 1e6;
    var label = mode === 'multi' ? ('多线程 ×' + conns) : '单线程';
    var lines = [
      '节点：' + node,
      '模式：' + label + ' · ' + sizeMB + ' MB',
      '速度：' + mbps.toFixed(1) + ' Mbps（' + (mbps / 8).toFixed(1) + ' MB/s）',
      '耗时：' + (ms / 1000).toFixed(1) + ' 秒'
    ];
    if (errors.length) lines.push('失败连接：' + errors.length + '/' + conns + '（' + errors[0] + '）');
    finish('节点测速 · ' + label, lines.join('\n'));
  }

  try {
    $notification.post('节点测速', node, (mode === 'multi' ? '多线程 ×' + conns : '单线程') + '测速中，约需几秒…');
  } catch (e) {}
  for (var i = 0; i < conns; i++) one();
})();
