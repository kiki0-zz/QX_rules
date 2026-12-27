/**
 * 节点风险检测 v1.2.4
 * Loon Generic script; runs ONLY when launched from a node/strategy menu.
 * Routing architecture: only source-IP-sensitive calls (exit probes & IPPure) traverse the target node;
 * IP/ASN-parameterized risk APIs use Loon default routing (with DIRECT hedge/fallback) so slow nodes
 * never choke or time out risk checks.
 * Primary source: Net.Coffee (trust score, native/broadcast, IDC/ISP, Radar human/bot ratio,
 * 0-100 abuse risk score, 10-point TikTok/Social/AI scene assessment, 12-engine DNSBL for IPv4).
 * Chain & Geo: Local direct exit, node entry IP resolution/geo (DIRECT ipwho.is), landing coordinates & RPKI.
 * Independent cross-check & fallback: proxycheck.io, IPPure, ipwho.is, optional ipapi.is / Scamalytics / IPQS.
 * Maintainer: https://github.com/kiki0-zz/QX_rules
 */
'use strict';

(function () {
  var params = (typeof $environment !== 'undefined' && $environment && $environment.params) || {};
  var node = typeof params.node === 'string' ? params.node.trim() : '';
  if (!node && params.nodeInfo && typeof params.nodeInfo.name === 'string') node = params.nodeInfo.name.trim();
  var conf = (typeof $argument !== 'undefined' && $argument && typeof $argument === 'object') ? $argument : {};
  var done = false;

  var SAFARI_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

  function finish(title, content) {
    if (done) return;
    done = true;
    $done({ title: title, content: content });
  }
  function finishHtml(html) {
    if (done) return;
    done = true;
    $done({ title: '\u200B', htmlMessage: html, icon: 'shield.lefthalf.filled' });
  }
  function request(method, url, timeout, headers, body, nodeOverride) {
    return new Promise(function (resolve, reject) {
      var options = {
        url: url,
        timeout: timeout,
        insecure: false,
        headers: headers || {
          Accept: 'application/json, text/plain, */*',
          'User-Agent': SAFARI_UA
        }
      };
      // Pass null to omit options.node and use Loon's normal rule routing (e.g. fast main proxy)
      if (nodeOverride !== null) {
        options.node = nodeOverride !== undefined ? nodeOverride : node;
      }
      if (body !== undefined) options.body = body;
      try {
        $httpClient[method](options, function (error, response, text) {
          if (error) return reject(new Error(String(error).slice(0, 150)));
          var status = Number(response && (response.status || response.statusCode));
          if (!Number.isFinite(status) || status < 200 || status >= 300) {
            return reject(new Error('HTTP ' + (status || '?')));
          }
          resolve(String(text === undefined || text === null ? '' : text));
        });
      } catch (e) {
        reject(e);
      }
    });
  }
  function getJSON(url, timeout, headers, nodeOverride) {
    return request('get', url, timeout, headers, undefined, nodeOverride).then(function (text) {
      try { return JSON.parse(String(text)); } catch (_) { throw new Error('非 JSON 响应'); }
    });
  }
  function getJSONHedged(url, timeout, headers, hedgeDelayMs) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var backupStarted = false;
      var failedCount = 0;
      var lastErr = null;
      var hedgeTimer = null;

      function onOk(val) {
        if (settled) return;
        settled = true;
        if (hedgeTimer) { clearTimeout(hedgeTimer); hedgeTimer = null; }
        resolve(val);
      }
      function onFail(err) {
        lastErr = err;
        failedCount++;
        if (settled) return;
        if (!backupStarted) {
          startBackup();
        } else if (failedCount >= 2) {
          settled = true;
          if (hedgeTimer) { clearTimeout(hedgeTimer); hedgeTimer = null; }
          reject(lastErr);
        }
      }
      function startBackup() {
        if (backupStarted || settled) return;
        backupStarted = true;
        if (hedgeTimer) { clearTimeout(hedgeTimer); hedgeTimer = null; }
        getJSON(url, Math.min(timeout, 4500), headers, 'DIRECT').then(onOk, onFail);
      }

      if (hedgeDelayMs > 0) {
        hedgeTimer = setTimeout(startBackup, hedgeDelayMs);
      }
      getJSON(url, timeout, headers, null).then(onOk, onFail);
    });
  }
  function reqDefaultWithDirectFallback(method, url, timeout, headers, body) {
    return request(method, url, timeout, headers, body, null).catch(function () {
      return request(method, url, Math.min(timeout, 4500), headers, body, 'DIRECT');
    });
  }
  function txt(v, fallback) {
    return v === null || v === undefined || v === '' ? (fallback || '未知') : String(v);
  }
  function scoreNum(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
  }
  function flag(v) {
    if (v === true || v === 'yes') return '是';
    if (v === false || v === 'no') return '否';
    return '未知';
  }
  function getConfig(key) {
    return typeof conf[key] === 'string' ? conf[key].trim() : '';
  }
  function errorText(e) { return String((e && e.message) || e).slice(0, 90); }
  function validIP(ip) {
    if (typeof ip !== 'string') return false;
    var a = ip.split('.');
    if (a.length === 4) return a.every(function (x) { return /^\d{1,3}$/.test(x) && Number(x) <= 255; });
    return ip.indexOf(':') !== -1 && /^[0-9a-fA-F:]{2,39}$/.test(ip);
  }
  function htmlEsc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function hText(v) { return htmlEsc(v === null || v === undefined || v === '' ? '—' : v); }
  function roundHalfUp(x) { return Math.floor(x + 0.5); }

  function ccFlag(cc) {
    var code = String(cc || '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code) || code === 'TW') return '';
    return String.fromCodePoint(0x1F1E6 + code.charCodeAt(0) - 65, 0x1F1E6 + code.charCodeAt(1) - 65);
  }

  var CC_ZH = {
    US: '美国', JP: '日本', SG: '新加坡', HK: '香港', TW: '台湾', MO: '澳门', CN: '中国大陆',
    GB: '英国', UK: '英国', DE: '德国', FR: '法国', NL: '荷兰', KR: '韩国', AU: '澳大利亚',
    CA: '加拿大', RU: '俄罗斯', IN: '印度', MY: '马来西亚', TH: '泰国', VN: '越南', PH: '菲律宾',
    ID: '印度尼西亚', TR: '土耳其', BR: '巴西', AR: '阿根廷', CL: '智利', MX: '墨西哥',
    CH: '瑞士', SE: '瑞典', NO: '挪威', FI: '芬兰', IT: '意大利', ES: '西班牙', PL: '波兰',
    IE: '爱尔兰', AT: '奥地利', BE: '比利时', CZ: '捷克', UA: '乌克兰', AE: '阿联酋', IL: '以色列',
    NZ: '新西兰', ZA: '南非', EE: '爱沙尼亚', LU: '卢森堡', RO: '罗马尼亚', BG: '保加利亚'
  };
  function ccNameZh(cc, fallback) {
    var code = String(cc || '').trim().toUpperCase();
    return CC_ZH[code] || fallback || code || '未知';
  }

  function cityLevelEnglish(country, rawCity) {
    var city = String(rawCity || '').trim();
    var nation = String(country || '').trim().toLowerCase();
    if ((nation === 'japan' || nation === 'jp' || nation === '日本') && city) {
      var wardMatch = city.match(/^(.+?)\s+(?:City|Ward)$/i) || city.match(/^(.+?)[-\s]ku$/i);
      if (wardMatch) {
        var ward = wardMatch[1].toLowerCase().replace(/[^a-z]/g, '');
        var tokyoWards = [
          'adachi', 'arakawa', 'bunkyo', 'chiyoda', 'chuo', 'edogawa',
          'itabashi', 'katsushika', 'kita', 'koto', 'meguro', 'minato',
          'nakano', 'nerima', 'ota', 'setagaya', 'shibuya', 'shinagawa',
          'shinjuku', 'suginami', 'sumida', 'taito', 'toshima'
        ];
        if (tokyoWards.indexOf(ward) !== -1) return 'Tokyo';
      }
    }
    return city;
  }

  function exitIP() {
    var primary = [
      { name: 'ident.me', url: 'https://v4.ident.me/' },
      { name: 'ipify IPv4', url: 'https://api4.ipify.org/' },
      { name: 'icanhazip IPv4', url: 'https://ipv4.icanhazip.com/' },
      { name: 'Cloudflare Trace', url: 'https://www.cloudflare.com/cdn-cgi/trace' }
    ];
    var backup = [
      { name: 'ipinfo.io', url: 'https://ipinfo.io/json' },
      { name: 'ip.sb', url: 'https://api.ip.sb/ip' }
    ];
    var problems = [];
    var goodCount = 0;
    var resolvedObj = null;

    function parseProbeIP(raw) {
      var s = String(raw || '').trim();
      if (!s) return '';
      if (validIP(s)) return s;
      if (s.charAt(0) === '{') {
        try {
          var obj = JSON.parse(s);
          var cand = String((obj && (obj.ip || obj.query)) || '').trim();
          if (validIP(cand)) return cand;
        } catch (_) {}
      }
      var m = s.match(/(?:^|\n)ip=([^\r\n]+)/);
      if (m && validIP(m[1].trim())) return m[1].trim();
      return '';
    }

    function raceGroup(probes, timeoutMs) {
      return new Promise(function (resolve, reject) {
        var settled = false;
        var remaining = probes.length;
        var ipv6Rec = null;
        var v6Timer = null;

        function finishWith(rec) {
          if (settled) return;
          settled = true;
          if (v6Timer) { clearTimeout(v6Timer); v6Timer = null; }
          resolvedObj = {
            ip: rec.ip,
            source: rec.name,
            ipv6: rec.ip.indexOf(':') < 0 ? (ipv6Rec ? ipv6Rec.ip : '') : '',
            warning: '',
            probeCount: goodCount,
            failed: problems
          };
          resolve(resolvedObj);
        }

        probes.forEach(function (p) {
          request('get', p.url, timeoutMs).then(function (raw) {
            var ip = parseProbeIP(raw);
            if (!validIP(ip)) throw new Error('未返回有效 IP');
            goodCount++;
            var rec = { name: p.name, ip: ip };
            if (ip.indexOf(':') < 0) {
              if (!settled) finishWith(rec);
            } else {
              if (!ipv6Rec) ipv6Rec = rec;
              if (resolvedObj && !resolvedObj.ipv6 && resolvedObj.ip.indexOf(':') < 0) {
                resolvedObj.ipv6 = ip;
              }
              if (!settled && !v6Timer) {
                v6Timer = setTimeout(function () { finishWith(ipv6Rec); }, 2500);
              }
            }
          }).catch(function (e) {
            problems.push(p.name + '：' + errorText(e));
          }).then(function () {
            remaining--;
            if (remaining === 0 && !settled) {
              if (ipv6Rec) finishWith(ipv6Rec);
              else reject(new Error('出口 IP 无法获取：\n' + problems.join('\n')));
            }
          });
        });
      });
    }

    return raceGroup(primary, 5000).catch(function () {
      return raceGroup(backup, 4500);
    });
  }

  // Net.Coffee trust tier & scene evaluation (aligned with ip.net.coffee v2 logic)
  function ncTier(s) {
    if (s === null) return { text: '暂无', color: '#64748b', bg: '#f1f5f9' };
    if (s >= 95) return { text: '极度纯净', color: '#15803d', bg: '#dcfce7' };
    if (s >= 80) return { text: '纯净', color: '#15803d', bg: '#dcfce7' };
    if (s >= 50) return { text: '良好', color: '#1d4ed8', bg: '#dbeafe' };
    if (s >= 25) return { text: '中性', color: '#b45309', bg: '#fef3c7' };
    return { text: '可疑', color: '#b91c1c', bg: '#fee2e2' };
  }

  var REGION_POLICY = {
    tiktok: { block: ['CN', 'HK', 'IN', 'IR', 'AF', 'KP', 'JO', 'SO', 'SN', 'KG', 'UZ'], partial: [] },
    social: { block: ['CN', 'IR', 'KP', 'TM'], partial: ['RU', 'MM'] },
    ai: { block: ['CN', 'RU', 'BY', 'IR', 'KP', 'CU', 'SY', 'AF'], partial: ['HK', 'MO', 'VE', 'MM'] }
  };

  function ncSceneScores(d) {
    if (!d) return null;
    var trust = Number(d.trust_score);
    if (!Number.isFinite(trust)) return null;
    var base = roundHalfUp(trust / 10);
    var cc = String(d.countryCode || '').toUpperCase();
    var reg = String(d.registered_country_code || '').toUpperCase();
    var dc = !!(d.is_datacenter || d.company_type === 'hosting' || d.asn_kind === 'hosting' || d.asn_kind === 'cdn');
    var isNative = !!(cc && reg && cc === reg);
    var isBroadcast = !!(cc && reg && cc !== reg);
    var isHuman = !dc && !d.is_crawler && !d.is_public_service;
    var isBusiness = (d.company_type || '') === 'business';
    var pv = !!(d.is_proxy || d.is_vpn || d.is_tor);
    var intel = d.intelligence || {};
    var threats = !!d.is_abuser;
    var abRaw = parseFloat(intel.abuser_score_raw != null ? intel.abuser_score_raw : d.abuser_score);
    var abPen = 0;
    if (Number.isFinite(abRaw)) {
      abPen = abRaw > 0.05 ? 2 : abRaw > 0.025 ? 1 : abRaw > 0.01 ? 0.5 : 0;
    } else {
      var lv = String(intel.abuser_level || '').toLowerCase();
      abPen = (lv === 'high' || lv === 'very_high' || lv === 'veryhigh') ? 2 : lv === 'elevated' ? 1 : 0;
    }
    var hpRaw = (intel.rep_threat != null && intel.rep_threat !== '') ? intel.rep_threat : intel.httpbl_threat;
    var hp = Number(hpRaw);
    var hpPen = (Number.isFinite(hp) && hp > 0) ? (hp <= 25 ? 1 : 2) : 0;
    var crawler = !!d.is_crawler;
    var risky = threats || abPen > 0 || hpPen > 0 || crawler || pv;

    function calc(kind) {
      var s = base;
      if (isNative) s += 0.5;
      if (isHuman) s += 0.5;
      if (isBusiness) s -= 0.5;
      if (dc) s -= 2;
      if (isBroadcast) s -= 1;
      if (kind !== 'ai' && dc) s -= 1;
      if (pv) s -= (kind === 'ai' ? 2 : 3);
      if (threats) s -= (kind === 'ai' ? 0.5 : 1);
      s -= abPen;
      s -= hpPen;
      if (crawler) s -= 0.5;
      s = roundHalfUp(s);
      if (s < 0) s = 0;
      if (s > 10) s = 10;
      if (risky && s > 9) s = 9;
      var pol = REGION_POLICY[kind];
      var blocked = pol.block.indexOf(cc) >= 0;
      var partial = pol.partial.indexOf(cc) >= 0;
      if (blocked) return { score: 0, verdict: '地区不可用', color: '#94a3b8' };
      if (partial && s > 5) s = 5;
      var verdict, color;
      if (partial) {
        verdict = '部分可用';
        color = '#b45309';
      } else if (s >= 10) {
        verdict = '极佳';
        color = '#15803d';
      } else if (s >= 8) {
        verdict = '推荐';
        color = '#15803d';
      } else if (s >= 5) {
        verdict = kind === 'ai' ? '可以尝试' : '可用';
        color = '#b45309';
      } else {
        verdict = '不推荐';
        color = '#b91c1c';
      }
      return { score: s, verdict: verdict, color: color };
    }
    return { tiktok: calc('tiktok'), social: calc('social'), ai: calc('ai') };
  }

  function humanEstimate(d) {
    var t = String(d.company_type || '').toLowerCase();
    var k = String(d.asn_kind || '').toLowerCase();
    if (d.is_public_service) return 2;
    if (d.is_crawler) return 6;
    if (d.is_mobile || k === 'mobile') return 93;
    if (d.is_datacenter || t === 'hosting' || k === 'hosting' || k === 'cdn') return 18;
    if (t === 'business') return 65;
    return 88;
  }
  function humanAdjust(h, d) {
    var v = Number(h);
    if (d.is_tor) v *= 0.4;
    else if (d.is_proxy || d.is_vpn) v *= 0.6;
    if (d.is_crawler) v = Math.min(v, v * 0.3 + 2);
    if (d.is_abuser) v -= 5;
    return Math.max(1, Math.min(99, v));
  }

  function formatCompanyType(raw) {
    var t = String(raw || '').trim();
    if (!t) return '未知';
    var map = {
      hosting: 'Hosting',
      isp: 'ISP',
      business: 'Business',
      education: 'Education',
      government: 'Government',
      banking: 'Banking',
      datacenter: 'Datacenter',
      residential: 'Residential',
      mobile: 'Mobile'
    };
    return map[t.toLowerCase()] || t;
  }

  function rawNodeServer() {
    var info = (params && params.nodeInfo) || {};
    var cand = info.address || info.server || info.host || info.ip || params.address || params.server || '';
    cand = String(cand || '').trim();
    if (!cand) return '';
    if (cand.charAt(0) === '[') {
      var end = cand.indexOf(']');
      return end > 1 ? cand.slice(1, end) : cand;
    }
    var parts = cand.split(':');
    if (parts.length === 2 && /^\d+$/.test(parts[1])) return parts[0];
    return cand;
  }

  function fetchLocalExit() {
    return getJSON('https://myip.ipip.net/json', 3000, null, 'DIRECT').then(function (r) {
      if (!r || r.ret !== 'ok' || !r.data || !validIP(r.data.ip)) throw new Error('ipip 无效响应');
      var loc = Array.isArray(r.data.location) ? r.data.location : [];
      var c = String(loc[0] || '').trim();
      var p = String(loc[1] || '').trim();
      var ci = String(loc[2] || '').trim();
      var isp = String(loc[4] || '').trim();
      var place = '';
      if (c === '中国') {
        if (p && ci && p !== ci) place = p + ci;
        else place = p || ci || c;
      } else {
        place = [c, ci || p].filter(Boolean).join(' ');
      }
      return { ip: r.data.ip, place: place, isp: isp };
    }).catch(function () {
      return getJSON('https://api.ip.sb/geoip', 3000, null, 'DIRECT').then(function (r) {
        if (!r || !validIP(r.ip)) throw new Error('ip.sb 无效响应');
        var cc = String(r.country_code || '').toUpperCase();
        var place = [ccNameZh(cc, r.country), r.city || r.region].filter(Boolean).join(' ');
        return { ip: r.ip, place: place, isp: String(r.isp || r.organization || '').trim() };
      });
    });
  }

  function resolveHostDoH(host) {
    function queryType(type, code) {
      return getJSON('https://dns.alidns.com/resolve?name=' + encodeURIComponent(host) + '&type=' + type, 2500, null, 'DIRECT')
        .then(function (r) {
          var ans = (r && Array.isArray(r.Answer)) ? r.Answer : [];
          for (var i = 0; i < ans.length; i++) {
            var a = ans[i];
            if (a && a.type === code && validIP(String(a.data || '').trim())) {
              return String(a.data).trim();
            }
          }
          return '';
        }).catch(function () { return ''; });
    }
    return queryType('A', 1).then(function (ip) {
      return ip || queryType('AAAA', 28);
    });
  }

  function fetchEntryInfo() {
    var host = rawNodeServer();
    if (!host) return Promise.resolve(null);
    var resolveP = validIP(host) ? Promise.resolve(host) : resolveHostDoH(host);
    return resolveP.then(function (entryIP) {
      if (!entryIP || !validIP(entryIP)) return null;
      return getJSON('https://ipwho.is/' + encodeURIComponent(entryIP), 3500, null, 'DIRECT')
        .then(function (r) {
          if (!r || r.success === false || !r.ip) throw new Error('ipwho entry empty');
          var cc = String(r.country_code || '').toUpperCase();
          var zh = ccNameZh(cc, r.country);
          var city = cityLevelEnglish(r.country, r.city);
          var place = (city && city !== '未知' && city !== zh && !(cc === 'HK' && city === 'Hong Kong') && !(cc === 'SG' && city === 'Singapore'))
            ? (zh + ' ' + city) : zh;
          var conn = r.connection || {};
          return { ip: entryIP, host: host, place: place, isp: String(conn.isp || conn.org || '').trim() };
        })
        .catch(function () {
          return getJSON('https://api.ip.sb/geoip/' + encodeURIComponent(entryIP), 3500, null, 'DIRECT')
            .then(function (r) {
              if (!r || !r.ip) throw new Error('ip.sb entry empty');
              var cc = String(r.country_code || '').toUpperCase();
              var zh = ccNameZh(cc, r.country);
              var city = cityLevelEnglish(r.country, r.city);
              var place = (city && city !== '未知' && city !== zh && !(cc === 'HK' && city === 'Hong Kong') && !(cc === 'SG' && city === 'Singapore'))
                ? (zh + ' ' + city) : zh;
              return { ip: entryIP, host: host, place: place, isp: String(r.isp || r.organization || '').trim() };
            })
            .catch(function () {
              return { ip: entryIP, host: host, place: '', isp: '' };
            });
        });
    });
  }

  function hasNcCoords(ncObj) {
    if (!ncObj || !Array.isArray(ncObj.geo_sources)) return false;
    for (var i = 0; i < ncObj.geo_sources.length; i++) {
      var gs = ncObj.geo_sources[i];
      if (gs && gs.lat != null && gs.lon != null && Number.isFinite(Number(gs.lat)) && Number.isFinite(Number(gs.lon))) {
        return true;
      }
    }
    return false;
  }

  function examine(discovery, earlyJobs) {
    var ip = discovery.ip;
    var isTargetV6 = ip.indexOf(':') >= 0;
    var outcomes = {};
    var tracked = ['netcoffee', 'local_exit', 'node_entry', 'proxycheck', 'ippure'];
    var ncHeaders = {
      Accept: 'application/json, text/plain, */*',
      'User-Agent': SAFARI_UA,
      Referer: 'https://ip.net.coffee/ip/' + encodeURIComponent(ip)
    };

    var rendered = false;
    var pending = 0;
    var coreDone = false;
    var graceTimer = null;
    var hardTimer = null;
    var ipwhoStarted = false;
    var ncFailed = false;
    var proxycheckDone = false;
    var proxycheckOk = false;

    function maybeProceed() {
      if (rendered) return;
      if (pending === 0) {
        renderCard();
      } else if (coreDone && !graceTimer) {
        var graceMs = (ncFailed && (!proxycheckDone || !proxycheckOk)) ? 3500 : 2500;
        graceTimer = setTimeout(renderCard, graceMs);
      }
    }

    function add(name, promise) {
      pending++;
      promise
        .then(function (v) { outcomes[name] = { ok: true, data: v }; })
        .catch(function (e) { outcomes[name] = { ok: false, error: errorText(e) }; })
        .then(function () {
          if (name === 'proxycheck') {
            proxycheckDone = true;
            var rec = outcomes.proxycheck && outcomes.proxycheck.ok && outcomes.proxycheck.data && outcomes.proxycheck.data[ip];
            proxycheckOk = !!(rec && rec.detections && (outcomes.proxycheck.data.status === 'ok' || outcomes.proxycheck.data.status === 'warning'));
          }
          pending--;
          maybeProceed();
        });
    }

    function attachEarly(name, earlyPromise) {
      pending++;
      earlyPromise.then(function (res) {
        outcomes[name] = res;
        pending--;
        maybeProceed();
      });
    }

    function triggerIpwho(timeoutMs) {
      if (ipwhoStarted || rendered) return;
      ipwhoStarted = true;
      tracked.push('ipwho');
      add('ipwho', getJSONHedged('https://ipwho.is/' + encodeURIComponent(ip), timeoutMs || 4000, null, 2000));
    }

    // 0. Attach direct queries that already started at t=0ms
    attachEarly('local_exit', earlyJobs.local_exit);
    attachEarly('node_entry', earlyJobs.node_entry);

    // 1. Primary source via default routing + DIRECT hedge (not choked by target node)
    pending++;
    var ncLookupPromise = getJSONHedged('https://ip.net.coffee/api/ipv2/lookup/' + encodeURIComponent(ip), 8000, ncHeaders, 2500)
      .then(function (v) {
        outcomes.netcoffee = { ok: true, data: v };
        if (!v || !v.ip || !v.countryCode || !v.asn || !hasNcCoords(v)) {
          if (!v || !v.ip) ncFailed = true;
          triggerIpwho(4000);
        }
        if (v && v.asn && !rendered) {
          tracked.push('nc_radar');
          return getJSONHedged('https://ip.net.coffee/api/ipv2/radar/' + encodeURIComponent(String(v.asn)), 4000, ncHeaders, 2000)
            .then(function (rv) { outcomes.nc_radar = { ok: true, data: rv }; })
            .catch(function (e) { outcomes.nc_radar = { ok: false, error: errorText(e) }; });
        }
      })
      .catch(function (e) {
        ncFailed = true;
        outcomes.netcoffee = { ok: false, error: errorText(e) };
        triggerIpwho(4000);
      })
      .then(function () {
        coreDone = true;
        pending--;
        maybeProceed();
      });
    void ncLookupPromise;

    // 2. Parallel auxiliary sources: IP/ASN APIs use default routing (+DIRECT hedge); IPPure MUST stay on target node
    if (!isTargetV6) {
      tracked.push('nc_dnsbl');
      add('nc_dnsbl', getJSONHedged('https://ip.net.coffee/api/ipv2/dnsbl/' + encodeURIComponent(ip), 5000, ncHeaders, 2500));
    }
    add('proxycheck', getJSONHedged('https://proxycheck.io/v3/' + encodeURIComponent(ip), 5500, null, 2500));
    add('ippure', getJSON('https://my.ippure.com/v1/info', 5500));

    var apiKey = getConfig('ipapi_key');
    if (apiKey) {
      tracked.push('ipapi');
      add('ipapi', reqDefaultWithDirectFallback('post', 'https://api.ipapi.is/', 5500,
        { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': SAFARI_UA },
        JSON.stringify({ q: ip, key: apiKey })).then(JSON.parse));
    }

    var su = getConfig('scamalytics_user');
    var sk = getConfig('scamalytics_key');
    if (su && sk) {
      var sr = getConfig('scamalytics_region').toUpperCase() === 'US' ? 'api11' : 'api12';
      tracked.push('scamalytics');
      add('scamalytics', reqDefaultWithDirectFallback('get', 'https://' + sr + '.scamalytics.com/v3/' + encodeURIComponent(su) +
        '?key=' + encodeURIComponent(sk) + '&ip=' + encodeURIComponent(ip), 5500).then(JSON.parse));
    }

    var ik = getConfig('ipqs_key');
    if (ik) {
      tracked.push('ipqs');
      add('ipqs', reqDefaultWithDirectFallback('get', 'https://ipqualityscore.com/api/json/ip?ip=' + encodeURIComponent(ip) +
        '&strictness=0&allow_public_access_points=true&lighter_penalties=true&mobile=true',
        5500, { 'IPQS-KEY': ik, Accept: 'application/json', 'User-Agent': SAFARI_UA }).then(JSON.parse));
    }

    // Safety ceiling so no stalled dependency can hang forever while giving cold caches room to finish
    hardTimer = setTimeout(renderCard, 10000);

    function renderCard() {
      if (rendered) return;
      rendered = true;
      if (graceTimer) { clearTimeout(graceTimer); graceTimer = null; }
      if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
      tracked.forEach(function (n) {
        if (!outcomes[n]) outcomes[n] = { ok: false, error: '超过收尾窗口，已跳过' };
      });
      try {
      var nc = (outcomes.netcoffee && outcomes.netcoffee.ok && outcomes.netcoffee.data && outcomes.netcoffee.data.ip)
        ? outcomes.netcoffee.data : null;
      var radar = (outcomes.nc_radar && outcomes.nc_radar.ok && outcomes.nc_radar.data && outcomes.nc_radar.data.ok)
        ? outcomes.nc_radar.data : null;
      var dnsbl = (outcomes.nc_dnsbl && outcomes.nc_dnsbl.ok && outcomes.nc_dnsbl.data && outcomes.nc_dnsbl.data.ok)
        ? outcomes.nc_dnsbl.data : null;

      var p = outcomes.proxycheck;
      var record = (p && p.ok && p.data && p.data[ip]) || {};
      var validP = !!(record.detections && (p.data.status === 'ok' || p.data.status === 'warning'));
      var det = validP ? record.detections : {};
      var pcRisk = validP ? scoreNum(det.risk) : null;
      var pLoc = validP ? (record.location || {}) : {};
      var pNet = validP ? (record.network || {}) : {};
      var device = validP ? (record.device_estimate || {}) : {};

      function estDev(v) {
        if (v === null || v === undefined || v === '') return null;
        var n = Number(v);
        return Number.isFinite(n) && n >= 0 && Number.isInteger(n) ? n : null;
      }
      var devicesIp = estDev(device.address);
      var devicesSubnet = estDev(device.subnet);

      var g = (outcomes.ipapi && outcomes.ipapi.ok && outcomes.ipapi.data && !outcomes.ipapi.data.error)
        ? outcomes.ipapi.data : null;
      var w = (outcomes.ipwho && outcomes.ipwho.ok && outcomes.ipwho.data && outcomes.ipwho.data.success !== false)
        ? outcomes.ipwho.data : null;

      var pr = outcomes.ippure;
      var pure = (pr && pr.ok && pr.data && validIP(pr.data.ip)) ? pr.data : null;
      var pureSameIP = !!(pure && pure.ip.toLowerCase() === ip.toLowerCase());
      var pureVerifiedV6 = !!(pure && !pureSameIP && discovery.ipv6 && pure.ip.toLowerCase() === discovery.ipv6.toLowerCase());
      var pureUsable = pureSameIP || pureVerifiedV6;
      var ippureCoeff = pureUsable ? scoreNum(pure.ippureCoefficient) : null;
      var pureScore = ippureCoeff !== null ? ippureCoeff : (pureUsable ? scoreNum(pure.fraudScore) : null);

      var s = outcomes.scamalytics;
      var scamScore = (s && s.ok && s.data && s.data.scamalytics) ? scoreNum(s.data.scamalytics.scamalytics_score) : null;
      var q = outcomes.ipqs;
      var ipqsScore = (q && q.ok && q.data) ? scoreNum(q.data.fraud_score) : null;

      var isV6 = ip.indexOf(':') >= 0;
      var cc = String((nc && nc.countryCode) || (pLoc && pLoc.country_code) || (w && w.country_code) || '').toUpperCase();
      var regCc = String((nc && nc.registered_country_code) || '').toUpperCase();
      var country = txt(nc && nc.country, txt(pLoc.country_name, txt(g && g.location && g.location.country, txt(w && w.country))));
      var rawCity = txt(nc && nc.city, txt(pLoc.city_name, txt(g && g.location && g.location.city, txt(w && w.city))));
      var city = cityLevelEnglish(country, rawCity);
      var flagEmoji = ccFlag(cc);

      var rawAsn = (nc && nc.asn) || pNet.asn || (g && g.asn && g.asn.asn) || (w && w.connection && w.connection.asn);
      var asnStr = rawAsn ? (String(rawAsn).toUpperCase().indexOf('AS') === 0 ? String(rawAsn).toUpperCase() : 'AS' + rawAsn) : '未知';
      var asnName = txt(nc && nc.asname, txt(nc && nc.asOrganization, ''));
      var provider = txt(nc && nc.isp, txt(nc && nc.company_name, txt(pNet.provider, txt(g && g.company && g.company.name, txt(w && w.connection && w.connection.org)))));
      var companyName = txt(nc && nc.company_name, '');
      var cidr = txt(nc && nc.cidr, txt(pNet.range, ''));
      var rpki = nc && nc.rpki_status ? String(nc.rpki_status) : '';

      var trustScore = nc ? scoreNum(nc.trust_score) : null;
      var tier = ncTier(trustScore);
      var scenes = nc ? ncSceneScores(nc) : null;

      // Native vs Broadcast (compact)
      var nativeLabel = '未知';
      var nativeColor = '#64748b';
      if (cc && regCc) {
        if (cc === regCc) {
          nativeLabel = '原生 IP';
          nativeColor = '#15803d';
        } else {
          nativeLabel = '广播 IP (' + ccNameZh(regCc, regCc) + ')';
          nativeColor = '#b45309';
        }
      } else if (pureUsable && typeof pure.isBroadcast === 'boolean') {
        nativeLabel = pure.isBroadcast ? '广播 IP' : '原生 IP';
        nativeColor = pure.isBroadcast ? '#b45309' : '#15803d';
      }

      // IP tag & operator type (compact)
      var isDc = nc ? !!(nc.is_datacenter || String(nc.company_type || '').toLowerCase() === 'hosting') : (validP ? det.hosting === true : null);
      var isRes = nc ? !!nc.isResidential : (validP ? (det.hosting === false && String(pNet.type || '').toLowerCase() === 'residential') : null);
      var isMob = nc ? !!nc.is_mobile : false;
      var ipTag = '未知', ipTagColor = '#64748b';
      if (isDc === true) {
        ipTag = '机房'; ipTagColor = '#b45309';
      } else if (isMob) {
        ipTag = '移动'; ipTagColor = '#15803d';
      } else if (isRes === true) {
        ipTag = '家宽'; ipTagColor = '#15803d';
      } else if (nc && String(nc.company_type || '').toLowerCase() === 'business') {
        ipTag = '商业'; ipTagColor = '#1d4ed8';
      } else if (pNet.type) {
        ipTag = String(pNet.type);
      }
      var opType = formatCompanyType((nc && nc.company_type) || pNet.type || (isDc ? 'Hosting' : ''));

      // Human / Bot ratio
      var humanPct = null, botPct = null, humanIsEst = false;
      if (nc) {
        if (radar && typeof radar.human === 'number') {
          humanPct = humanAdjust(radar.human, nc);
        } else {
          humanPct = humanAdjust(humanEstimate(nc), nc);
          humanIsEst = true;
        }
        botPct = Math.max(0, 100 - humanPct);
      }

      // Risk flags (prefer Net.Coffee, fallback proxycheck)
      var fProxy = nc ? nc.is_proxy : (validP ? det.proxy : null);
      var fVpn = nc ? nc.is_vpn : (validP ? det.vpn : null);
      var fTor = nc ? nc.is_tor : (validP ? det.tor : null);
      var fAbuser = nc ? nc.is_abuser : null;

      var showDetails = conf && (conf.show_details === true || conf.show_details === 'true');

      // Helpers tailored for Loon's iOS NSAttributedString HTML renderer (pure div/span; iOS UIKit flattens <td>)
      var FONT = '-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif';
      var DIVIDER = '<div style="color:#cbd5e1;font-size:11px;line-height:1.05;margin:5px 0;">──────────────────</div>';
      function repeatChar(ch, n) {
        var out = '';
        for (var i = 0; i < n; i++) out += ch;
        return out;
      }
      function secTitle(title) {
        return '<div style="font-size:12px;font-weight:700;color:#64748b;margin:0 0 2px;"><span style="color:#2563eb;">▎</span>' + htmlEsc(title) + '</div>';
      }
      function row(label, valHtml) {
        return '<div style="font-size:13px;line-height:1.5;margin:1.5px 0;color:#1e293b;">' +
          '<span style="color:#64748b;">' + htmlEsc(label) + '　</span>' + valHtml + '</div>';
      }
      function rawRow(labelHtml, valHtml) {
        return '<div style="font-size:13px;line-height:1.5;margin:1.5px 0;color:#1e293b;">' +
          '<span style="color:#64748b;">' + labelHtml + '</span>' + valHtml + '</div>';
      }
      function metaRow(label, valHtml) {
        return '<div style="font-size:12px;line-height:1.45;margin:1.5px 0;color:#475569;">' +
          '<span style="color:#64748b;">' + htmlEsc(label) + '　</span>' + valHtml + '</div>';
      }
      function detailRow(label, val) {
        return '<div style="font-size:12px;line-height:1.5;margin:2px 0;color:#475569;">' +
          '<span style="color:#64748b;">' + htmlEsc(label) + '：</span><b style="color:#1e293b;">' + hText(val) + '</b></div>';
      }

      // Convert Net.Coffee / ipapi.is abuser_score (0..0.10+) into intuitive 0-100 risk score (lower = safer)
      function calcAbuseRisk(rawNum, level, isAbuserFlag) {
        var score = null;
        if (Number.isFinite(rawNum) && rawNum >= 0) {
          if (rawNum <= 0.01) {
            score = Math.round((rawNum / 0.01) * 25);
          } else if (rawNum <= 0.025) {
            score = Math.round(25 + ((rawNum - 0.01) / 0.015) * 30);
          } else if (rawNum <= 0.05) {
            score = Math.round(55 + ((rawNum - 0.025) / 0.025) * 25);
          } else {
            score = Math.round(80 + Math.min(1, (rawNum - 0.05) / 0.05) * 20);
          }
          if (isAbuserFlag === true && score < 60) score = 60;
        } else {
          if (level === 'very_low' || level === 'verylow') score = 5;
          else if (level === 'low') score = 15;
          else if (level === 'elevated') score = 40;
          else if (level === 'high') score = 75;
          else if (level === 'very_high' || level === 'veryhigh') score = 92;
          else if (isAbuserFlag === true) score = 75;
        }
        if (score === null) return null;
        score = Math.max(0, Math.min(100, score));
        if (score <= 25) return { score: score, label: '低', color: '#15803d' };
        if (score <= 55) return { score: score, label: '偏高', color: '#b45309' };
        if (score <= 80) return { score: score, label: '高', color: '#b91c1c' };
        return { score: score, label: '极高', color: '#991b1b' };
      }

      function isSpamhausPblOnly(entry) {
        if (!entry || !entry.listed) return false;
        var eng = String(entry.engine || '').toLowerCase();
        var zone = String(entry.zone || '').toLowerCase();
        if (eng.indexOf('spamhaus') < 0 && zone.indexOf('spamhaus') < 0) return false;
        var codes = Array.isArray(entry.codes) ? entry.codes.map(String) : [];
        if (!codes.length) return false;
        return codes.every(function (c) { return c === '127.0.0.10' || c === '127.0.0.11'; });
      }

      function extractCoords() {
        var lat = null, lon = null;
        if (nc && Array.isArray(nc.geo_sources)) {
          for (var i = nc.geo_sources.length - 1; i >= 0; i--) {
            var gs = nc.geo_sources[i];
            if (gs && gs.lat != null && gs.lon != null && Number.isFinite(Number(gs.lat)) && Number.isFinite(Number(gs.lon))) {
              lat = Number(gs.lat);
              lon = Number(gs.lon);
              if (gs.city || gs.region) break;
            }
          }
        }
        if ((lat === null || lon === null) && w && w.latitude != null && w.longitude != null) {
          var wl = Number(w.latitude), wn = Number(w.longitude);
          if (Number.isFinite(wl) && Number.isFinite(wn)) { lat = wl; lon = wn; }
        }
        if ((lat === null || lon === null) && pLoc && pLoc.latitude != null && pLoc.longitude != null) {
          var pl = Number(pLoc.latitude), pn = Number(pLoc.longitude);
          if (Number.isFinite(pl) && Number.isFinite(pn)) { lat = pl; lon = pn; }
        }
        if (lat === null || lon === null) return null;
        return { lat: lat, lon: lon };
      }

      var card = [];
      card.push('<div style="font-family:' + FONT + ';font-size:13px;line-height:1.48;text-align:left;color:#1e293b;padding:2px 4px 6px;">');

      // 0. Header: Node meta + IP & Trust Score + Geo/ISP/ASN
      card.push('<div style="font-size:12px;color:#64748b;margin:0 0 2px;">' + hText(node) + ' · ' + (isV6 ? 'IPv6' : 'IPv4') + ' · v1.2.4</div>');

      var scoreTagHtml = '';
      if (trustScore !== null) {
        scoreTagHtml = '<span style="font-size:14px;font-weight:700;color:' + tier.color + ';">' + trustScore + '分 ' + htmlEsc(tier.text) + '</span>';
      } else if (pcRisk !== null) {
        var pcColor = pcRisk <= 25 ? '#15803d' : pcRisk <= 50 ? '#b45309' : '#b91c1c';
        scoreTagHtml = '<span style="font-size:14px;font-weight:700;color:' + pcColor + ';">风险 ' + pcRisk + '/100</span>';
      } else {
        scoreTagHtml = '<span style="font-size:13px;font-weight:600;color:#b45309;">评分暂不可用</span>';
      }

      if (isV6) {
        card.push('<div style="font-size:16px;font-weight:800;color:#0f172a;margin:1px 0 2px;">' + hText(ip) + '</div>');
        card.push('<div style="margin:0 0 3px;">' + scoreTagHtml + '</div>');
      } else {
        card.push('<div style="margin:1px 0 3px;"><span style="font-size:20px;font-weight:800;color:#0f172a;">' + hText(ip) + '</span>　' + scoreTagHtml + '</div>');
      }

      var geoParts = [];
      var zhCountry = ccNameZh(cc, country);
      geoParts.push((flagEmoji ? flagEmoji + ' ' : '') + zhCountry);
      if (city && city !== '未知') geoParts.push(city);
      if (provider && provider !== '未知') {
        geoParts.push(provider + (asnStr !== '未知' ? '（' + asnStr + '）' : ''));
      } else if (asnStr !== '未知') {
        geoParts.push(asnStr);
      }
      card.push('<div style="font-size:12.5px;color:#475569;margin:0;">' + htmlEsc(geoParts.join(' · ')) + '</div>');

      // 1. Block 1: 基础画像
      card.push(DIVIDER);
      card.push(secTitle('基础画像'));
      var opSuffix = (opType && opType !== '未知' && opType.toLowerCase() !== ipTag.toLowerCase())
        ? ' <span style="color:#64748b;">(' + htmlEsc(opType) + ')</span>' : '';
      card.push(row('类型属性', '<b style="color:' + nativeColor + ';">' + htmlEsc(nativeLabel) + '</b> · <b style="color:' + ipTagColor + ';">' + htmlEsc(ipTag) + '</b>' + opSuffix));

      if (humanPct !== null) {
        var hBlocks = Math.round(humanPct / 10);
        if (humanPct > 0 && hBlocks === 0) hBlocks = 1;
        if (botPct > 0 && hBlocks === 10) hBlocks = 9;
        var bBlocks = 10 - hBlocks;
        var barHtml = '<span style="font-family:Menlo,monospace;font-size:11px;">' +
          (hBlocks > 0 ? '<span style="color:#16a34a;">' + repeatChar('█', hBlocks) + '</span>' : '') +
          (bBlocks > 0 ? '<span style="color:#dc2626;">' + repeatChar('█', bBlocks) + '</span>' : '') +
          '</span>';
        var pctHtml = ' <span style="font-size:12px;color:#334155;">人 <b style="color:#15803d;">' + humanPct.toFixed(1) + '%</b> / 机 <b style="color:#b91c1c;">' + botPct.toFixed(1) + '%</b>' +
          (humanIsEst ? ' <span style="color:#94a3b8;">(估)</span>' : '') + '</span>';
        card.push(row('人机流量', barHtml + pctHtml));
      }

      // 2. Block 2: 风险排查 (split into 3 crystal-clear rows: Proxy / Abuse 0-100 / DNSBL)
      card.push(DIVIDER);
      card.push(secTitle('风险排查'));

      var proxyTriggered = [];
      if (fProxy === true) proxyTriggered.push('代理');
      if (fVpn === true) proxyTriggered.push('VPN');
      if (fTor === true) proxyTriggered.push('Tor');
      if (proxyTriggered.length) {
        card.push(row('代理检测', '<b style="color:#b91c1c;">命中 ' + htmlEsc(proxyTriggered.join(' / ')) + '</b>'));
      } else if (fProxy === false || fVpn === false || fTor === false) {
        card.push(row('代理检测', '<b style="color:#15803d;">未检出</b> <span style="font-size:12px;color:#64748b;">(非代理/VPN/Tor)</span>'));
      } else {
        card.push(row('代理检测', '<span style="color:#64748b;">未知</span>'));
      }

      var ncIntel = (nc && nc.intelligence) || {};
      var abScoreNum = nc ? parseFloat(ncIntel.abuser_score_raw != null ? ncIntel.abuser_score_raw : nc.abuser_score) : NaN;
      var abLevel = String(ncIntel.abuser_level || '').toLowerCase();
      var abuseRisk = nc ? calcAbuseRisk(abScoreNum, abLevel, fAbuser) : null;
      var hpRaw = (ncIntel.rep_threat != null && ncIntel.rep_threat !== '') ? ncIntel.rep_threat : ncIntel.httpbl_threat;
      var hpNum = Number(hpRaw);
      var repWarn = (Number.isFinite(hpNum) && hpNum > 0) ? ' · <b style="color:#b91c1c;">威胁库命中</b>' : '';
      if (abuseRisk) {
        card.push(row('历史滥用', '<b style="color:' + abuseRisk.color + ';">风险 ' + abuseRisk.score + '/100（' + htmlEsc(abuseRisk.label) + '）</b>' + repWarn));
      } else if (repWarn) {
        card.push(row('历史滥用', '<b style="color:#b91c1c;">威胁库命中</b>'));
      }

      var pblNotes = [];
      if (dnsbl && typeof dnsbl.checked === 'number' && dnsbl.checked > 0) {
        var dnsblResults = Array.isArray(dnsbl.results) ? dnsbl.results : [];
        var realHits = [];
        dnsblResults.forEach(function (x) {
          if (!x || !x.listed) return;
          if (isSpamhausPblOnly(x)) {
            pblNotes.push(x.engine + ' (' + (x.codes || []).join(',') + ')');
          } else {
            realHits.push(x);
          }
        });
        var realCount = dnsblResults.length ? realHits.length : Number(dnsbl.listed || 0);
        if (realCount === 0) {
          var pblHint = pblNotes.length ? ' <span style="font-size:12px;color:#64748b;">(含家宽 PBL)</span>' : '';
          card.push(row('黑名单库', '<b style="color:#15803d;">0/' + dnsbl.checked + ' 未命中</b>' + pblHint));
        } else {
          var hitEngines = realHits.map(function (x) { return x.engine; }).slice(0, 2).join('、');
          card.push(row('黑名单库', '<b style="color:#b91c1c;">命中 ' + realCount + '/' + dnsbl.checked + '</b>' +
            (hitEngines ? ' <span style="font-size:12px;color:#b91c1c;">(' + htmlEsc(hitEngines) + ')</span>' : '')));
        }
      }

      // 3. Block 3: 场景适用（满分 10 分）— calibrated PingFang SC nbsp spacing matching 4-CJK + 1em
      if (scenes) {
        card.push(DIVIDER);
        card.push(secTitle('场景适用（满分 10 分）'));
        function fmtScene(sObj) {
          return '<b style="color:' + sObj.color + ';">' + sObj.score + '/10 ' + htmlEsc(sObj.verdict) + '</b>';
        }
        card.push(rawRow('TikTok　&nbsp;&nbsp;&nbsp;', fmtScene(scenes.tiktok)));
        card.push(row('社媒运营', fmtScene(scenes.social)));
        card.push(rawRow('AI&nbsp;应用　&nbsp;&nbsp;&nbsp;', fmtScene(scenes.ai)));
      }

      // 4. Block 4: 链路与地理 (Local exit + Node entry + Coordinates + Cross-check + CIDR/RPKI)
      var chainLines = [];
      var localExit = (outcomes.local_exit && outcomes.local_exit.ok && outcomes.local_exit.data) ? outcomes.local_exit.data : null;
      if (localExit && localExit.ip) {
        var localTail = [localExit.place, localExit.isp].filter(Boolean).join(' · ');
        chainLines.push(metaRow('本地出口', '<b style="color:#1e293b;">' + htmlEsc(localExit.ip) + '</b>' +
          (localTail ? ' · ' + htmlEsc(localTail) : '')));
      }

      var nodeEntry = (outcomes.node_entry && outcomes.node_entry.ok && outcomes.node_entry.data) ? outcomes.node_entry.data : null;
      if (nodeEntry && nodeEntry.ip) {
        if (nodeEntry.ip.toLowerCase() === ip.toLowerCase()) {
          chainLines.push(metaRow('节点入口', '<b style="color:#1e293b;">' + htmlEsc(nodeEntry.ip) + '</b> · 同落地 IP'));
        } else {
          var entryTail = [nodeEntry.place, (nodeEntry.isp && nodeEntry.isp !== '未知') ? nodeEntry.isp : ''].filter(Boolean).join(' · ');
          chainLines.push(metaRow('节点入口', '<b style="color:#1e293b;">' + htmlEsc(nodeEntry.ip) + '</b>' +
            (entryTail ? ' · ' + htmlEsc(entryTail) : '')));
        }
      }

      var coords = extractCoords();
      if (coords) {
        var lonLabel = (coords.lon >= 0 ? '东经 ' : '西经 ') + Math.abs(coords.lon).toFixed(4);
        var latLabel = (coords.lat >= 0 ? '北纬 ' : '南纬 ') + Math.abs(coords.lat).toFixed(4);
        chainLines.push(metaRow('地理坐标', '<b style="color:#1e293b;">' + htmlEsc(lonLabel) + '</b> · <b style="color:#1e293b;">' + htmlEsc(latLabel) + '</b>'));
      }

      var crossParts = [];
      if (pcRisk !== null) {
        var devNote = (devicesIp !== null && devicesIp > 0) ? (' (' + devicesIp + '台)') : '';
        crossParts.push('proxycheck <b style="color:#1e293b;">' + pcRisk + '/100</b>' + htmlEsc(devNote));
      }
      if (pureUsable && pureScore !== null) {
        crossParts.push('IPPure <b style="color:#1e293b;">' + pureScore + '%</b>' + (pureVerifiedV6 ? '(v6)' : ''));
      }
      if (scamScore !== null) crossParts.push('Scamalytics <b style="color:#1e293b;">' + scamScore + '/100</b>');
      if (ipqsScore !== null) crossParts.push('IPQS <b style="color:#1e293b;">' + ipqsScore + '/100</b>');
      if (crossParts.length) {
        chainLines.push(metaRow('多源交叉', crossParts.join(' · ')));
      }

      var hasCidr = !!(cidr && cidr !== '未知');
      if (hasCidr) {
        var rpkiSuffix = rpki === 'valid'
          ? ' · <span style="color:#15803d;">RPKI 有效</span>'
          : rpki === 'invalid'
            ? ' · <b style="color:#b91c1c;">RPKI 无效</b>'
            : '';
        chainLines.push(metaRow('归属网段', htmlEsc(cidr) + rpkiSuffix));
      }

      if (chainLines.length) {
        card.push(DIVIDER);
        card.push(secTitle('链路与地理'));
        chainLines.forEach(function (line) { card.push(line); });
      }

      // 5. Block 5: 技术详情 (opt-in via show_details)
      if (showDetails) {
        card.push(DIVIDER);
        card.push(secTitle('技术详情'));
        if (asnName && asnName !== '未知') card.push(detailRow('ASN 名称', asnStr + ' · ' + asnName));
        if (companyName && companyName !== '未知' && companyName !== provider) card.push(detailRow('归属机构', companyName));
        if (rpki) card.push(detailRow('RPKI 状态', rpki));
        card.push(detailRow('出口来源', discovery.source));
        if (discovery.ipv6) card.push(detailRow('附加 IPv6', discovery.ipv6));
        if (nodeEntry && nodeEntry.host && nodeEntry.host !== nodeEntry.ip) card.push(detailRow('入口域名', nodeEntry.host));
        if (nc && nc.abuser_score) card.push(detailRow('滥用原始分', nc.abuser_score));
        if (pblNotes.length) card.push(detailRow('家宽 PBL 策略', pblNotes.join('、')));
        if (nc && typeof nc.reddit_blocked === 'boolean') card.push(detailRow('Reddit 屏蔽', nc.reddit_blocked ? '是' : '否'));
        if (devicesSubnet !== null) card.push(detailRow('网段设备估算', devicesSubnet === 0 ? '返回 0（无可靠估算）' : devicesSubnet + ' 台'));
        if (discovery.warning) card.push(detailRow('IP 探针提示', discovery.warning));
        var errors = discovery.failed.slice();
        ['netcoffee', 'nc_radar', 'nc_dnsbl', 'local_exit', 'node_entry', 'proxycheck', 'ippure', 'ipwho', 'ipapi', 'scamalytics', 'ipqs'].forEach(function (n) {
          if (outcomes[n] && !outcomes[n].ok) errors.push(n + ': ' + outcomes[n].error);
        });
        if (errors.length) {
          card.push('<div style="font-size:12px;font-weight:700;color:#b91c1c;margin-top:4px;">接口错误</div>');
          errors.forEach(function (e) {
            card.push('<div style="font-size:11px;color:#64748b;margin:2px 0;">' + htmlEsc(e) + '</div>');
          });
        }
      }

      card.push('</div>');
      finishHtml(card.join(''));
      } catch (e) {
        finish('节点风险检测 · 检测错误', errorText(e));
      }
    }
  }

  if (!node) {
    finish('节点风险检测', '请在 Loon 节点列表长按具体节点运行检测。');
    return;
  }

  function wrapEarly(promise) {
    return promise
      .then(function (v) { return { ok: true, data: v }; })
      .catch(function (e) { return { ok: false, error: errorText(e) }; });
  }

  // Launch direct chain queries at t=0ms in parallel with proxy exit IP race
  var earlyJobs = {
    local_exit: wrapEarly(fetchLocalExit()),
    node_entry: wrapEarly(fetchEntryInfo())
  };

  exitIP().then(function (discovery) {
    examine(discovery, earlyJobs);
  }).catch(function (e) {
    finish('节点风险检测 · 出口探测失败', '节点：' + node + '\n' + String((e && e.message) || e).slice(0, 850));
  });
})();
