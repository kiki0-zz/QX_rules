/**
 * 京东去广告 v1.0.4（档位 2 · 极简极致版）
 * Dual-phase Loon script based on JD iOS 16.2.0 live captures (306-309):
 * - http-request: instant local mock for ad/splash/recommend/discovery/aigc_dongdong
 *   endpoints and strip `dcb` compression dictionary headers on `welcomeHome`.
 * - http-response: surgical cleanup for bottom tab bar (remove 逛 from both
 *   navigationOrder and modeMap.*.navigationAll, remove 东东 aiJoy & tnConfig),
 *   minimalist welcomeHome, MyJD, Messages, Cart, Search, and SecondFloor.
 * Maintainer: https://github.com/kiki0-zz/QX_rules
 */
'use strict';
(function () {
  var method = (($request && $request.method) || '').toUpperCase();
  if (method === 'OPTIONS') { $done({}); return; }

  var reqUrl = ($request && $request.url) || '';
  var reqBody = ($request && $request.body) || '';
  var m =
    /[?&]functionId=([\w.-]+)/.exec(reqUrl) ||
    /(?:^|&)functionId=([\w.-]+)/.exec(reqBody) ||
    /"functionId"\s*:\s*"([\w.-]+)"/.exec(reqBody);
  var fid = m ? m[1] : '';
  if (!fid) { $done({}); return; }

  function mockJson(payload) {
    $done({
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload)
      }
    });
  }

  // Phase 1: http-request (fast path, no network roundtrip)
  if (typeof $response === 'undefined' || !$response) {
    if (fid === 'welcomeHome') {
      var hdrs = {};
      var src = ($request && $request.headers) || {};
      for (var hk in src) {
        if (!Object.prototype.hasOwnProperty.call(src, hk)) continue;
        var low = hk.toLowerCase();
        if (low === 'available-dictionary' || low === 'dictionary-id') continue;
        if (low === 'accept-encoding') {
          hdrs[hk] = 'gzip, deflate, br';
        } else {
          hdrs[hk] = src[hk];
        }
      }
      $done({ headers: hdrs });
      return;
    }

    if (fid === 'start') {
      mockJson({ code: '0', images: [], showTimesDaily: 0, countdown: 0 });
      return;
    }
    if (fid === 'getBubbleInfo') {
      mockJson({ code: '0', result: [], islandConfig: false, success: true });
      return;
    }
    if (fid === 'getBubbleFrequencyRuleInfo') {
      mockJson({ code: '0', result: [], success: true });
      return;
    }
    if (fid === 'resources_delivery') {
      mockJson({ resultCode: 204, resultMsg: 'ok', data: null });
      return;
    }
    if (fid === 'smart_delivery_strategy') {
      mockJson({ code: 0, data: { pageConfig: [] } });
      return;
    }
    if (fid.indexOf('aigc_dongdong') === 0) {
      mockJson({ code: 0, data: {} });
      return;
    }
    mockJson({ code: '0' });
    return;
  }

  // Phase 2: http-response (targeted surgical cleanup)
  if (fid === 'babelGetGuideTips' || fid === 'queryPagePopWindow') {
    $done({ body: '{"code":"0"}' });
    return;
  }

  var body = ($response && $response.body) || '';
  if (!body) { $done({}); return; }

  var obj;
  try { obj = JSON.parse(body); } catch (e) { $done({}); return; }
  var changed = false;

  // 1) 底部导航栏去「逛」tab（navigationOrder + modeMap.*.navigationAll）+ 全局移除「东东/AI」悬浮球
  if (fid === 'readCustomSurfaceList' && obj && obj.result && typeof obj.result === 'object') {
    var r = obj.result;
    if (typeof r.navigationOrder === 'string' && /(?:^|,)find(?:,|$)/.test(r.navigationOrder)) {
      r.navigationOrder = r.navigationOrder
        .split(',')
        .filter(function (t) { return t && t !== 'find'; })
        .join(',');
      changed = true;
    }
    if (r.modeMap && typeof r.modeMap === 'object') {
      var modeKeys = ['normal', 'dark'];
      for (var mk = 0; mk < modeKeys.length; mk++) {
        var modeObj = r.modeMap[modeKeys[mk]];
        if (!modeObj || typeof modeObj !== 'object') continue;
        var navArrays = ['navigationAll', 'navigation'];
        for (var na = 0; na < navArrays.length; na++) {
          var arr = modeObj[navArrays[na]];
          if (Array.isArray(arr) && arr.length) {
            var alen = arr.length;
            modeObj[navArrays[na]] = arr.filter(function (item) {
              return !item || (item.functionId !== 'find' && item.lableName !== '逛' && item.cutLabelName !== '逛');
            });
            if (modeObj[navArrays[na]].length !== alen) changed = true;
          }
        }
      }
    }
    if (r.aiJoy != null) {
      delete r.aiJoy;
      changed = true;
    }
    if (r.tnConfig != null) {
      delete r.tnConfig;
      changed = true;
    }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  // 2) 「我的」页极简净化：弹窗/浮标/大促横幅/互动游戏/服务推广/PLUS条/底部推荐瀑布流
  if (fid === 'personinfoBusiness' && Array.isArray(obj.floors)) {
    var origLen = obj.floors.length;
    obj.floors = obj.floors.filter(function (fl) {
      if (!fl) return false;
      if (fl.refId === 'recommendfloor' || fl.mId === 'recommendfloor') return false;
      return true;
    });
    if (obj.floors.length !== origLen) changed = true;

    for (var i = 0; i < obj.floors.length; i++) {
      var fl = obj.floors[i];
      if (!fl || !fl.data) continue;
      if (fl.refId === 'basefloorinfo') {
        if (Array.isArray(fl.data.commonWindows) && fl.data.commonWindows.length) {
          fl.data.commonWindows = [];
          changed = true;
        }
        if (fl.data.floatLayer != null) {
          delete fl.data.floatLayer;
          changed = true;
        }
      } else if (fl.refId === 'equityFloor_v26' && fl.data.tnData) {
        var etd = fl.data.tnData;
        var eqDel = ['bigSaleFloor', 'equityWhiteCard', 'concisePlusInfo'];
        for (var e = 0; e < eqDel.length; e++) {
          if (etd[eqDel[e]] != null) {
            delete etd[eqDel[e]];
            changed = true;
          }
        }
        if (Array.isArray(etd.cardList) && etd.cardList.length) { etd.cardList = []; changed = true; }
        if (Array.isArray(etd.cardListStatic) && etd.cardListStatic.length) { etd.cardListStatic = []; changed = true; }
        if (Array.isArray(etd.redDotList) && etd.redDotList.length) { etd.redDotList = []; changed = true; }
      } else if (fl.refId === 'threeInOneFloor_v26' && fl.data.tnData && Array.isArray(fl.data.tnData.nodes)) {
        var nodes = fl.data.tnData.nodes;
        var nn = nodes.length;
        // type "2" = 互动游戏（京东小游戏 / 刮卡领京豆 / 赚红包）
        nodes = nodes.filter(function (nd) {
          if (!nd) return false;
          var titleVal = (nd.headInfo && nd.headInfo.title && nd.headInfo.title.value) || '';
          if (String(nd.type) === '2' || titleVal === '互动游戏') return false;
          return true;
        });
        if (nodes.length !== nn) changed = true;
        for (var j = 0; j < nodes.length; j++) {
          var nd = nodes[j];
          // type "1" = 京东服务：去掉顶部京豆/养车营销横幅，保留服务列表
          if (String(nd.type) === '1' && nd.cardInfo != null) {
            delete nd.cardInfo;
            changed = true;
          }
          // 钱包红点角标清理
          if (Array.isArray(nd.redDotList) && nd.redDotList.length) {
            nd.redDotList = [];
            changed = true;
          }
        }
        fl.data.tnData.nodes = nodes;
      }
    }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  // 3) 「消息」页极简净化：去掉「优惠」营销入口与底部推荐瀑布流，保留客服/骑手/物流/提醒
  if (fid === 'queryMessagesV1326' && obj && typeof obj === 'object') {
    if (Array.isArray(obj.topTabList)) {
      var tn = obj.topTabList.length;
      obj.topTabList = obj.topTabList.filter(function (t) {
        return !t || (t.tabId !== '1_2' && t.accountName !== '优惠');
      });
      if (obj.topTabList.length !== tn) changed = true;
    }
    var msgNulls = ['activityCard', 'recommendShopData', 'benefitFloor', 'popViewTaroStyle', 'operateDialogTaroStyle'];
    for (var mn = 0; mn < msgNulls.length; mn++) {
      if (obj[msgNulls[mn]] != null) { obj[msgNulls[mn]] = null; changed = true; }
    }
    if (Array.isArray(obj.headItemList) && obj.headItemList.length) { obj.headItemList = []; changed = true; }
    if (obj.harmonyShowTabFeeds === true) { obj.harmonyShowTabFeeds = false; changed = true; }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  // 4) 「购物车」页净化：去「充购物卡」提示与红包/空车推荐，保留商品与结算
  if (fid === 'cart' && obj && typeof obj === 'object') {
    if (obj.cartInfo && Array.isArray(obj.cartInfo.vendors)) {
      for (var vi = 0; vi < obj.cartInfo.vendors.length; vi++) {
        var vd = obj.cartInfo.vendors[vi];
        if (vd && typeof vd.shopMsg === 'string' && vd.shopMsg.indexOf('购物卡') >= 0) {
          delete vd.shopMsg;
          changed = true;
        }
      }
    }
    if (obj.cartInfo && obj.cartInfo.superRedBag) { delete obj.cartInfo.superRedBag; changed = true; }
    if (obj.extendInfo && obj.extendInfo.superRedBag) { delete obj.extendInfo.superRedBag; changed = true; }
    if (obj.cartLocationMap && obj.cartLocationMap.loc_emptyCartFloor2) {
      delete obj.cartLocationMap.loc_emptyCartFloor2;
      changed = true;
    }
    if (obj.emptyCartRecommendFloor) {
      delete obj.emptyCartRecommendFloor;
      changed = true;
    }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  // 5) 「搜索」页净化：保留搜索样式与历史，清空搜索发现热词与热榜
  if (fid === 'hotWords' && obj && typeof obj === 'object') {
    if (Array.isArray(obj.hotwords) && obj.hotwords.length) { obj.hotwords = []; changed = true; }
    if (Array.isArray(obj.tabs) && obj.tabs.length) { obj.tabs = []; changed = true; }
    if (obj.aiSearchBSideMiddlePageData != null) { obj.aiSearchBSideMiddlePageData = null; changed = true; }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }
  if (fid === 'hotSearchTerms' && obj && typeof obj === 'object') {
    if (Array.isArray(obj.data) && obj.data.length) { obj.data = []; changed = true; }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  // 6) 首页二楼推广清理（保留浏览历史）
  if (fid === 'secondFloor' && obj && obj.data && typeof obj.data === 'object') {
    var sfKeys = ['recommendFloor', 'greetingFloor', 'remindFloor', 'remindFloorV3', 'pullText'];
    for (var s = 0; s < sfKeys.length; s++) {
      if (obj.data[sfKeys[s]] != null) { obj.data[sfKeys[s]] = null; changed = true; }
    }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  // 7) 首页极简净化（welcomeHome 剥离 dcb 后命中）
  var DROP_FLOORS = [
    'bottomXview',
    'float',
    'photoCeiling',
    'ruleFloat',
    'searchIcon',
    'topRotate',
    'tabBarAtmosphere'
  ];

  if (fid === 'welcomeHome' && obj && typeof obj === 'object') {
    if (obj.promotionTabs != null) { delete obj.promotionTabs; changed = true; }
    if (Array.isArray(obj.webViewFloorList) && obj.webViewFloorList.length) { obj.webViewFloorList = []; changed = true; }
    if (Array.isArray(obj.futureFloorList) && obj.futureFloorList.length) { obj.futureFloorList = []; changed = true; }
    if (obj.pullRecommend) { obj.pullRecommend = 0; changed = true; }
    if (obj.pullBubble) { obj.pullBubble = 0; changed = true; }
    if (obj.backXViewSwitch) { obj.backXViewSwitch = 0; changed = true; }
    if (obj.bannerInfo) { delete obj.bannerInfo; changed = true; }
    if (obj.homeConfig && typeof obj.homeConfig === 'object') {
      var hc = obj.homeConfig;
      var hcZero = ['topXview', 'forceBackXView', 'popASwitch', 'xViewGuideFirst'];
      for (var hz = 0; hz < hcZero.length; hz++) {
        if (hc[hcZero[hz]]) { hc[hcZero[hz]] = 0; changed = true; }
      }
      var hcEmpty = ['guideMarketingImg', 'secPullMarketingImg'];
      for (var he = 0; he < hcEmpty.length; he++) {
        if (hc[hcEmpty[he]]) { hc[hcEmpty[he]] = ''; changed = true; }
      }
      if (Array.isArray(hc.preLoadLottieUrls) && hc.preLoadLottieUrls.length) {
        hc.preLoadLottieUrls = [];
        changed = true;
      }
    }
    if (Array.isArray(obj.floorList)) {
      var whDrop = DROP_FLOORS.concat(['hybrid', 'recommend']);
      var wn = obj.floorList.length;
      obj.floorList = obj.floorList.filter(function (f) {
        if (!f) return false;
        if (whDrop.indexOf(f.type) >= 0) return false;
        if (f.asyncBiz === 'live') return false;
        return true;
      });
      if (obj.floorList.length !== wn) changed = true;
      for (var wi = 0; wi < obj.floorList.length; wi++) {
        var wfl = obj.floorList[wi];
        if (wfl && wfl.type === 'dynamicIcon' && wfl.content && Array.isArray(wfl.content.data)) {
          for (var di = 0; di < wfl.content.data.length; di++) {
            var ic = wfl.content.data[di];
            if (!ic || typeof ic !== 'object') continue;
            if (Array.isArray(ic.labelText) && ic.labelText.length) { ic.labelText = []; changed = true; }
            if (ic.redControl) { ic.redControl = 0; changed = true; }
            if (ic.tagtype) { ic.tagtype = 0; changed = true; }
          }
        }
      }
    }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  function clean(o) {
    if (!o || typeof o !== 'object') return;
    if (typeof o.showTimesDaily === 'number' && o.showTimesDaily) { o.showTimesDaily = 0; changed = true; }
    if (Array.isArray(o.floorList)) {
      var n = o.floorList.length;
      o.floorList = o.floorList.filter(function (f) { return !f || DROP_FLOORS.indexOf(f.type) < 0; });
      if (o.floorList.length !== n) changed = true;
    }
    if (Array.isArray(o.webViewFloorList) && o.webViewFloorList.length) { o.webViewFloorList = []; changed = true; }
    if (o.bannerInfo) { delete o.bannerInfo; changed = true; }
    for (var k in o) {
      if (Object.prototype.hasOwnProperty.call(o, k) && o[k] && typeof o[k] === 'object') {
        clean(o[k]);
      }
    }
  }

  if (['deliverLayer', 'basicConfig'].indexOf(fid) >= 0) {
    clean(obj);
  }
  $done(changed ? { body: JSON.stringify(obj) } : {});
})();
