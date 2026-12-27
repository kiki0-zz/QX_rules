/**
 * 节点 IP 风险检测（Kiki版）v1.0.0
 * Loon Generic script; runs ONLY when launched from a node/strategy menu.
 * Primary source: Net.Coffee (trust score, native/broadcast, IDC/ISP, Radar human/bot ratio,
 * 10-point TikTok/Social/AI scene assessment, 12-engine DNSBL).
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
  function request(method, url, timeout, headers, body) {
    return new Promise(function (resolve, reject) {
      var options = {
        url: url,
        node: node,
        timeout: timeout,
        insecure: false,
        headers: headers || {
          Accept: 'application/json, text/plain, */*',
          'User-Agent': SAFARI_UA
        }
      };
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
  function getJSON(url, timeout, headers) {
    return request('get', url, timeout, headers).then(function (text) {
      try { return JSON.parse(String(text)); } catch (_) { throw new Error('非 JSON 响应'); }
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
    if (!/^[A-Z]{2}$/.test(code)) return '';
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
      { name: 'Cloudflare Trace', url: 'https://www.cloudflare.com/cdn-cgi/trace', kind: 'trace' },
      { name: 'ident.me', url: 'https://v4.ident.me/', kind: 'text' },
      { name: 'ipify IPv4', url: 'https://api4.ipify.org?format=json', kind: 'json' },
      { name: 'ipinfo.io', url: 'https://ipinfo.io/json', kind: 'json' }
    ];
    var backup = [
      { name: 'ipapi.is', url: 'https://api.ipapi.is/', kind: 'json' },
      { name: 'ip.sb', url: 'https://api.ip.sb/ip', kind: 'text' }
    ];
    var problems = [];
    function probe(p) {
      return request('get', p.url, 9000).then(function (raw) {
        var ip = '';
        if (p.kind === 'trace') {
          var m = raw.match(/(?:^|\n)ip=([^\r\n]+)/);
          ip = m ? m[1].trim() : '';
        } else if (p.kind === 'json') {
          var obj;
          try { obj = JSON.parse(raw); } catch (_) { throw new Error('非 JSON 响应'); }
          ip = String((obj && (obj.ip || obj.query)) || '').trim();
        } else {
          ip = String(raw || '').trim();
        }
        if (!validIP(ip)) throw new Error('未返回有效 IP');
        return { name: p.name, ip: ip };
      }).catch(function (e) {
        problems.push(p.name + '：' + errorText(e));
        return null;
      });
    }
    function choose(records) {
      var good = records.filter(Boolean);
      if (!good.length) throw new Error('出口 IP 无法获取：\n' + problems.join('\n'));
      var v4 = good.filter(function (x) { return x.ip.indexOf(':') < 0; });
      var v6 = good.filter(function (x) { return x.ip.indexOf(':') >= 0; });
      var chosen = v4.length ? v4 : v6;
      var counts = {};
      chosen.forEach(function (x) { counts[x.ip] = (counts[x.ip] || 0) + 1; });
      var ips = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
      var ip = ips[0];
      var mismatch = ips.length > 1
        ? ('同类 IP 探测不一致：' + chosen.map(function (x) { return x.name + '=' + x.ip; }).join('，'))
        : '';
      return {
        ip: ip,
        source: chosen.filter(function (x) { return x.ip === ip; }).map(function (x) { return x.name; }).join('、'),
        ipv6: v4.length && v6.length ? v6[0].ip : '',
        warning: mismatch,
        probeCount: good.length,
        failed: problems
      };
    }
    return Promise.all(primary.map(probe)).then(function (xs) {
      if (xs.some(Boolean)) return choose(xs);
      return Promise.all(backup.map(probe)).then(choose);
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

  function examine(discovery) {
    var ip = discovery.ip;
    var outcomes = {};
    var jobs = [];
    var ncHeaders = {
      Accept: 'application/json, text/plain, */*',
      'User-Agent': SAFARI_UA,
      Referer: 'https://ip.net.coffee/ip/' + encodeURIComponent(ip)
    };

    function add(name, promise) {
      jobs.push(
        promise
          .then(function (v) { outcomes[name] = { ok: true, data: v }; })
          .catch(function (e) { outcomes[name] = { ok: false, error: errorText(e) }; })
      );
    }

    // 1. Primary source: Net.Coffee v2 lookup -> chained ASN Radar human/bot traffic
    var ncLookupPromise = getJSON('https://ip.net.coffee/api/ipv2/lookup/' + encodeURIComponent(ip), 12000, ncHeaders)
      .then(function (v) {
        outcomes.netcoffee = { ok: true, data: v };
        if (v && v.asn) {
          return getJSON('https://ip.net.coffee/api/ipv2/radar/' + encodeURIComponent(String(v.asn)), 10000, ncHeaders)
            .then(function (rv) { outcomes.nc_radar = { ok: true, data: rv }; })
            .catch(function (e) { outcomes.nc_radar = { ok: false, error: errorText(e) }; });
        }
      })
      .catch(function (e) {
        outcomes.netcoffee = { ok: false, error: errorText(e) };
      });
    jobs.push(ncLookupPromise);

    // 2. Net.Coffee 12-provider DNSBL blacklist check
    add('nc_dnsbl', getJSON('https://ip.net.coffee/api/ipv2/dnsbl/' + encodeURIComponent(ip), 12000, ncHeaders));

    // 3. Independent cross-check & fallback sources
    add('proxycheck', getJSON('https://proxycheck.io/v3/' + encodeURIComponent(ip), 10000));
    add('ippure', getJSON('https://my.ippure.com/v1/info', 10000));
    add('ipwho', getJSON('https://ipwho.is/' + encodeURIComponent(ip), 10000));

    var apiKey = getConfig('ipapi_key');
    if (apiKey) {
      add('ipapi', request('post', 'https://api.ipapi.is/', 10000,
        { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': SAFARI_UA },
        JSON.stringify({ q: ip, key: apiKey })).then(JSON.parse));
    }

    var su = getConfig('scamalytics_user');
    var sk = getConfig('scamalytics_key');
    if (su && sk) {
      var sr = getConfig('scamalytics_region').toUpperCase() === 'US' ? 'api11' : 'api12';
      add('scamalytics', getJSON('https://' + sr + '.scamalytics.com/v3/' + encodeURIComponent(su) +
        '?key=' + encodeURIComponent(sk) + '&ip=' + encodeURIComponent(ip), 10000));
    }

    var ik = getConfig('ipqs_key');
    if (ik) {
      add('ipqs', getJSON('https://ipqualityscore.com/api/json/ip?ip=' + encodeURIComponent(ip) +
        '&strictness=0&allow_public_access_points=true&lighter_penalties=true&mobile=true',
        10000, { 'IPQS-KEY': ik, Accept: 'application/json', 'User-Agent': SAFARI_UA }));
    }

    Promise.all(jobs).then(function () {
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

      // Native vs Broadcast
      var nativeLabel = '未知';
      var nativeColor = '#64748b';
      var nativeBg = '#f1f5f9';
      if (cc && regCc) {
        if (cc === regCc) {
          nativeLabel = '原生 IP';
          nativeColor = '#15803d';
          nativeBg = '#dcfce7';
        } else {
          nativeLabel = '广播 IP（注册国 ' + ccNameZh(regCc, nc.registered_country) + '）';
          nativeColor = '#b45309';
          nativeBg = '#fef3c7';
        }
      } else if (pureUsable && typeof pure.isBroadcast === 'boolean') {
        nativeLabel = pure.isBroadcast ? '广播 IP' : '原生 IP';
        nativeColor = pure.isBroadcast ? '#b45309' : '#15803d';
        nativeBg = pure.isBroadcast ? '#fef3c7' : '#dcfce7';
      }

      // IP tag & operator type
      var isDc = nc ? !!(nc.is_datacenter || String(nc.company_type || '').toLowerCase() === 'hosting') : (validP ? det.hosting === true : null);
      var isRes = nc ? !!nc.isResidential : (validP ? (det.hosting === false && String(pNet.type || '').toLowerCase() === 'residential') : null);
      var isMob = nc ? !!nc.is_mobile : false;
      var ipTag = '未知', ipTagColor = '#64748b', ipTagBg = '#f1f5f9';
      if (isDc === true) {
        ipTag = '机房 IP'; ipTagColor = '#b45309'; ipTagBg = '#fef3c7';
      } else if (isMob) {
        ipTag = '移动网络'; ipTagColor = '#15803d'; ipTagBg = '#dcfce7';
      } else if (isRes === true) {
        ipTag = '家宽 IP'; ipTagColor = '#15803d'; ipTagBg = '#dcfce7';
      } else if (nc && String(nc.company_type || '').toLowerCase() === 'business') {
        ipTag = '商业 IP'; ipTagColor = '#1d4ed8'; ipTagBg = '#dbeafe';
      } else if (pNet.type) {
        ipTag = String(pNet.type);
      }
      var opType = formatCompanyType((nc && nc.company_type) || pNet.type || (isDc ? 'Hosting' : ''));

      // Human / Bot ratio
      var humanPct = null, botPct = null, humanSource = '', humanKind = '', humanColor = '#64748b', humanBg = '#f1f5f9';
      if (nc) {
        if (radar && typeof radar.human === 'number') {
          humanPct = humanAdjust(radar.human, nc);
          humanSource = '近 28 天统计';
        } else {
          humanPct = humanAdjust(humanEstimate(nc), nc);
          humanSource = '按类型估算';
        }
        botPct = Math.max(0, 100 - humanPct);
        if (nc.is_crawler) {
          humanKind = '偏爬虫'; humanColor = '#b91c1c'; humanBg = '#fee2e2';
        } else if (humanPct >= 55) {
          humanKind = '人类偏多'; humanColor = '#15803d'; humanBg = '#dcfce7';
        } else if (humanPct >= 40) {
          humanKind = '人机混合'; humanColor = '#b45309'; humanBg = '#fef3c7';
        } else {
          humanKind = '机器偏多'; humanColor = '#b45309'; humanBg = '#fef3c7';
        }
      }

      // Risk flags (prefer Net.Coffee, fallback proxycheck)
      var fProxy = nc ? nc.is_proxy : (validP ? det.proxy : null);
      var fVpn = nc ? nc.is_vpn : (validP ? det.vpn : null);
      var fTor = nc ? nc.is_tor : (validP ? det.tor : null);
      var fAbuser = nc ? nc.is_abuser : null;

      var showDetails = conf && (conf.show_details === true || conf.show_details === 'true');

      // Helpers for Loon native popup HTML
      function badge(text, color, bg) {
        return '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:13px;font-weight:700;color:' +
          color + ';background:' + bg + ';">' + htmlEsc(text) + '</span>';
      }
      function kvLine(label, valueHtml) {
        return '<div style="font-size:15px;line-height:1.6;margin:4px 0;">' +
          '<span style="color:#64748b;">' + htmlEsc(label) + '：</span>' + valueHtml + '</div>';
      }
      function kvText(label, val) {
        return kvLine(label, '<b style="color:#1e293b;">' + hText(val) + '</b>');
      }

      var card = [];
      card.push('<div style="font-family:-apple-system,BlinkMacSystemFont,Arial,sans-serif;font-size:15px;line-height:1.5;text-align:left;color:#1f2937;overflow-wrap:anywhere;padding:6px 6px 14px;">');

      // Title + Node
      card.push('<div style="font-size:19px;font-weight:800;margin:0 0 2px;">节点 IP 风险检测 <span style="font-size:12px;font-weight:600;color:#64748b;">Kiki版 v1.0</span></div>');
      card.push('<div style="font-size:14px;color:#64748b;margin:0 0 10px;">' + hText(node) + '</div>');

      // Exit IP + Location summary
      var locSummary = (flagEmoji ? flagEmoji + ' ' : '') + country + (city !== '未知' ? ' · ' + city : '') + (provider !== '未知' ? ' · ' + provider : '');
      card.push('<div style="font-size:13px;color:#64748b;">出口 ' + (isV6 ? 'IPv6' : 'IPv4') + '</div>');
      card.push('<div style="font-size:22px;font-weight:800;color:#0f172a;margin:2px 0 3px;">' + hText(ip) + '</div>');
      card.push('<div style="font-size:15px;color:#334155;margin-bottom:10px;">' + htmlEsc(locSummary) + '</div>');
      card.push('<hr style="border:0;border-top:1px solid #e2e8f0;margin:8px 0 10px;">');

      // Primary score block (Net.Coffee trust_score, or fallback proxycheck if Net.Coffee failed)
      if (trustScore !== null) {
        var barColor = trustScore >= 80 ? '#16a34a' : trustScore >= 50 ? '#2563eb' : trustScore >= 25 ? '#d97706' : '#dc2626';
        card.push('<div style="font-size:14px;font-weight:700;color:#475569;">可信评分 · Net.Coffee</div>');
        card.push('<div style="margin:4px 0 6px;"><span style="font-size:32px;font-weight:800;color:' + tier.color + ';">' + trustScore +
          '</span><span style="font-size:14px;color:#64748b;"> / 100 </span>' + badge(tier.text, tier.color, tier.bg) + '</div>');
        card.push('<div style="height:6px;background:#e2e8f0;border-radius:4px;overflow:hidden;margin-bottom:3px;">' +
          '<div style="height:6px;background:' + barColor + ';width:' + Math.max(trustScore, 2) + '%;"></div></div>');
        card.push('<div style="font-size:11px;color:#94a3b8;margin-bottom:10px;">0 高危　　　　　　　　　　100 可信</div>');
      } else if (pcRisk !== null) {
        var pcColor = pcRisk <= 25 ? '#15803d' : pcRisk <= 50 ? '#b45309' : '#b91c1c';
        card.push('<div style="font-size:14px;font-weight:700;color:#475569;">风险评分 · proxycheck.io（Net.Coffee 暂不可用）</div>');
        card.push('<div style="font-size:30px;font-weight:800;color:' + pcColor + ';margin:3px 0 8px;">' + pcRisk + ' / 100 <span style="font-size:14px;">(越低越安全)</span></div>');
      } else {
        card.push('<div style="font-size:14px;color:#b45309;margin:6px 0 10px;">评分接口暂不可用，请开启「显示技术详情」查看报错</div>');
      }

      // Usage / Type section (mirrors ip.net.coffee)
      card.push('<div style="font-size:14px;font-weight:700;color:#475569;margin:8px 0 4px;">使用场景 / 类型</div>');
      card.push(kvLine('IP 原生性', htmlEsc((flagEmoji ? flagEmoji + ' ' : '') + ccNameZh(cc, country) + ' ') + badge(nativeLabel, nativeColor, nativeBg)));
      card.push(kvLine('标记 / 类型', badge(ipTag, ipTagColor, ipTagBg) + ' <b style="color:#1e293b;">' + htmlEsc(opType) + '</b>'));

      if (humanPct !== null) {
        var hStr = humanPct.toFixed(1) + '%';
        var bStr = botPct.toFixed(1) + '%';
        card.push(kvLine('人机流量', badge(humanKind, humanColor, humanBg) + ' <span style="font-size:12px;color:#94a3b8;">' + htmlEsc(humanSource) + '</span>'));
        card.push('<div style="height:7px;background:#e11d48;border-radius:4px;overflow:hidden;margin:4px 0 3px;">' +
          '<div style="height:7px;background:#16a34a;width:' + Math.max(2, Math.min(98, humanPct)).toFixed(1) + '%;"></div></div>');
        card.push('<div style="font-size:12px;margin-bottom:7px;">' +
          '<span style="color:#15803d;font-weight:600;">人类 ' + hStr + '</span>　' +
          '<span style="color:#be123c;font-weight:600;">机器 ' + bStr + '</span></div>');
      }

      // Scene assessment (0-10)
      if (scenes) {
        card.push('<div style="font-size:14px;font-weight:700;color:#475569;margin:9px 0 4px;">场景评估（满分 10 分）</div>');
        function sceneLine(name, obj) {
          return '<div style="font-size:15px;line-height:1.6;margin:2px 0;white-space:nowrap;">' +
            '<span style="display:inline-block;width:76px;color:#475569;">' + htmlEsc(name) + '</span> ' +
            '<b style="color:' + obj.color + ';font-size:16px;">' + obj.score + ' / 10</b>' +
            ' <span style="color:' + obj.color + ';font-size:14px;font-weight:600;">' + htmlEsc(obj.verdict) + '</span></div>';
        }
        card.push(sceneLine('TikTok', scenes.tiktok));
        card.push(sceneLine('社媒运营', scenes.social));
        card.push(sceneLine('AI 应用', scenes.ai));
      }

      // Risk flags + DNSBL
      card.push('<div style="margin-top:8px;font-size:13px;line-height:1.6;color:#475569;">' +
        '<span style="color:' + (fProxy === true ? '#b91c1c' : '#15803d') + ';">代理 ' + flag(fProxy) + '</span>　' +
        '<span style="color:' + (fVpn === true ? '#b91c1c' : '#15803d') + ';">VPN ' + flag(fVpn) + '</span>　' +
        '<span style="color:' + (fTor === true ? '#b91c1c' : '#15803d') + ';">Tor ' + flag(fTor) + '</span>　' +
        '<span style="color:' + (fAbuser === true ? '#b91c1c' : '#15803d') + ';">滥用 ' + flag(fAbuser) + '</span></div>');

      if (dnsbl && typeof dnsbl.checked === 'number' && dnsbl.checked > 0) {
        var listedCount = Number(dnsbl.listed || 0);
        if (listedCount === 0) {
          card.push(kvLine('黑名单', badge(dnsbl.checked + '/' + dnsbl.checked + ' 家纯净', '#15803d', '#dcfce7')));
        } else {
          var hits = (dnsbl.results || []).filter(function (x) { return x && x.listed; }).map(function (x) { return x.engine; }).slice(0, 3).join('、');
          card.push(kvLine('黑名单', badge('命中 ' + listedCount + '/' + dnsbl.checked + ' 家', '#b91c1c', '#fee2e2') +
            (hits ? ' <span style="font-size:12px;color:#b91c1c;">' + htmlEsc(hits) + '</span>' : '')));
        }
      }

      // ASN / ISP section
      card.push('<hr style="border:0;border-top:1px solid #e2e8f0;margin:10px 0 9px;">');
      card.push('<div style="font-size:14px;font-weight:700;color:#475569;margin-bottom:4px;">ASN / 运营商</div>');
      card.push(kvText('ASN', asnStr + (asnName ? ' · ' + asnName : '')));
      card.push(kvText('服务商', provider + (companyName && companyName !== provider ? '（' + companyName + '）' : '')));
      if (cidr) {
        var rpkiText = rpki === 'valid' ? ' · RPKI 有效' : rpki === 'invalid' ? ' · RPKI 无效' : '';
        card.push(kvText('网段', cidr + rpkiText));
      }

      // Independent cross-check summary (compact)
      var crossLines = [];
      if (pcRisk !== null) {
        var pcNote = pcRisk <= 25 ? '低风险' : pcRisk <= 50 ? '中风险' : '高风险';
        var devNote = (devicesIp !== null && devicesIp > 0) ? (' · 同IP约 ' + devicesIp + ' 台') : '';
        crossLines.push(kvText('proxycheck', pcRisk + ' / 100（' + pcNote + '，越低越好' + devNote + '）'));
      }
      if (pureUsable && pureScore !== null) {
        crossLines.push(kvText('IPPure 系数', pureScore + '%' + (pureVerifiedV6 ? '（IPv6）' : '')));
      }
      if (scamScore !== null) crossLines.push(kvText('Scamalytics', scamScore + ' / 100'));
      if (ipqsScore !== null) crossLines.push(kvText('IPQS', ipqsScore + ' / 100'));
      if (crossLines.length) {
        card.push('<hr style="border:0;border-top:1px solid #e2e8f0;margin:10px 0 9px;">');
        card.push('<div style="font-size:14px;font-weight:700;color:#475569;margin-bottom:4px;">多源交叉参考</div>');
        crossLines.forEach(function (x) { card.push(x); });
      }

      // Technical details (opt-in)
      if (showDetails) {
        card.push('<hr style="border:0;border-top:1px solid #e2e8f0;margin:10px 0 9px;">');
        card.push('<div style="font-size:15px;font-weight:700;color:#334155;margin-bottom:5px;">技术详情</div>');
        card.push(kvText('出口来源', discovery.source));
        if (discovery.ipv6) card.push(kvText('附加 IPv6', discovery.ipv6));
        if (nc && nc.abuser_score) card.push(kvText('滥用原始分', nc.abuser_score));
        if (nc && typeof nc.reddit_blocked === 'boolean') card.push(kvText('Reddit 屏蔽', nc.reddit_blocked ? '是' : '否'));
        if (devicesSubnet !== null) card.push(kvText('网段设备估算', devicesSubnet === 0 ? '返回 0（无可靠估算）' : devicesSubnet + ' 台'));
        if (discovery.warning) card.push(kvText('IP 探针提示', discovery.warning));
        var errors = discovery.failed.slice();
        ['netcoffee', 'nc_radar', 'nc_dnsbl', 'proxycheck', 'ippure', 'ipwho', 'ipapi', 'scamalytics', 'ipqs'].forEach(function (n) {
          if (outcomes[n] && !outcomes[n].ok) errors.push(n + ': ' + outcomes[n].error);
        });
        if (errors.length) {
          card.push('<div style="font-size:13px;font-weight:700;color:#b91c1c;margin-top:6px;">接口错误</div>');
          errors.forEach(function (e) {
            card.push('<div style="font-size:12px;color:#64748b;margin:3px 0;">' + htmlEsc(e) + '</div>');
          });
        }
      }

      card.push('</div>');
      finishHtml(card.join(''));
    }).catch(function (e) {
      finish('Kiki版 · 检测错误', errorText(e));
    });
  }

  if (!node) {
    finish('Kiki版 · 节点 IP 风险', '请在 Loon 节点列表长按具体节点运行检测。');
    return;
  }
  exitIP().then(examine).catch(function (e) {
    finish('Kiki版 · 出口探测失败', '节点：' + node + '\n' + String((e && e.message) || e).slice(0, 850));
  });
})();
