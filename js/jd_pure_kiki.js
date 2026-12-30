/**
 * 京东去广告 v1.0.2
 * JD 16.x puts functionId in the POST body or query string, so this script
 * extracts functionId safely and cleans ad/popup/recommendation responses.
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
  var body = ($response && $response.body) || '';
  if (!fid || !body) { $done({}); return; }

  var EMPTY = [
    'queryMaterialAdverts',
    'getBubbleInfo',
    'getBubbleFrequencyRuleInfo',
    'cornerCarousel',
    'xview2Config',
    'babelGetGuideTips',
    'queryPagePopWindow',
    'cartCouponRecommendGoods',
    'intelligentRecommendSku',
    'obtainGrowingInfo',
    'recommendShop',
    'searchBoxWord',
    'stationPullService',
    'uniformRecommend',
    'uniformRecommend9',
    'getWidgetV1052'
  ];
  if (EMPTY.indexOf(fid) >= 0) {
    $done({ body: '{"code":"0"}' });
    return;
  }

  var obj;
  try { obj = JSON.parse(body); } catch (e) { $done({}); return; }
  var changed = false;

  if (fid === 'secondFloor' && obj && obj.data && typeof obj.data === 'object') {
    var sfKeys = ['recommendFloor', 'greetingFloor', 'remindFloor', 'remindFloorV3', 'pullText'];
    for (var i = 0; i < sfKeys.length; i++) {
      if (obj.data[sfKeys[i]] != null) {
        obj.data[sfKeys[i]] = null;
        changed = true;
      }
    }
    $done(changed ? { body: JSON.stringify(obj) } : {});
    return;
  }

  var DROP_FLOORS = [
    'bottomXview',
    'float',
    'photoCeiling',
    'ruleFloat',
    'searchIcon',
    'topRotate',
    'tabBarAtmosphere'
  ];

  function clean(o) {
    if (!o || typeof o !== 'object') return;
    if (fid === 'start' && Array.isArray(o.images) && o.images.length) {
      o.images = [];
      changed = true;
    }
    if (typeof o.showTimesDaily === 'number' && o.showTimesDaily) {
      o.showTimesDaily = 0;
      changed = true;
    }
    if (Array.isArray(o.floorList)) {
      var n = o.floorList.length;
      o.floorList = o.floorList.filter(function (f) {
        return !f || DROP_FLOORS.indexOf(f.type) < 0;
      });
      if (o.floorList.length !== n) changed = true;
    }
    if (Array.isArray(o.webViewFloorList) && o.webViewFloorList.length) {
      o.webViewFloorList = [];
      changed = true;
    }
    if (o.bannerInfo) {
      delete o.bannerInfo;
      changed = true;
    }
    if (o.cartLocationMap && o.cartLocationMap.loc_emptyCartFloor2) {
      delete o.cartLocationMap.loc_emptyCartFloor2;
      changed = true;
    }
    if (o.emptyCartRecommendFloor) {
      delete o.emptyCartRecommendFloor;
      changed = true;
    }
    for (var k in o) {
      if (Object.prototype.hasOwnProperty.call(o, k) && o[k] && typeof o[k] === 'object') {
        clean(o[k]);
      }
    }
  }

  if (['start', 'welcomeHome', 'deliverLayer', 'cart', 'basicConfig'].indexOf(fid) >= 0) {
    clean(obj);
  }
  $done(changed ? { body: JSON.stringify(obj) } : {});
})();
