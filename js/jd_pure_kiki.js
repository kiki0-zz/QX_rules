/**
 * 京东去广告 v1.0.0
 * JD 16.x puts functionId in the POST body, not the URL, so this script
 * inspects the request body and cleans ad/recommendation responses.
 * Maintainer: https://github.com/kiki0-zz/QX_rules
 */
'use strict';
(function () {
  var reqBody = ($request && $request.body) || '';
  var m = /functionId=([\w]+)/.exec(reqBody);
  var fid = m ? m[1] : '';
  var body = ($response && $response.body) || '';
  if (!fid || !body) { $done({}); return; }

  var EMPTY = ['queryMaterialAdverts','getBubbleInfo','getBubbleFrequencyRuleInfo',
    'cornerCarousel','xview2Config','cartCouponRecommendGoods','intelligentRecommendSku',
    'obtainGrowingInfo','recommendShop','searchBoxWord','stationPullService',
    'uniformRecommend','uniformRecommend9','getWidgetV1052'];
  if (EMPTY.indexOf(fid) >= 0) { $done({ body: '{}' }); return; }

  var obj;
  try { obj = JSON.parse(body); } catch (e) { $done({}); return; }
  var changed = false;

  function clean(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.images) && o.images.length) { o.images = []; changed = true; }
    if (typeof o.showTimesDaily === 'number' && o.showTimesDaily) { o.showTimesDaily = 0; changed = true; }
    if (Array.isArray(o.floorList)) {
      var drop = ['bottomXview','float','photoCeiling','ruleFloat','searchIcon','topRotate','tabBarAtmosphere'];
      var n = o.floorList.length;
      o.floorList = o.floorList.filter(function (f) { return !f || drop.indexOf(f.type) < 0; });
      if (o.floorList.length !== n) changed = true;
    }
    if (Array.isArray(o.webViewFloorList) && o.webViewFloorList.length) { o.webViewFloorList = []; changed = true; }
    if (o.bannerInfo) { delete o.bannerInfo; changed = true; }
    if (o.cartLocationMap && o.cartLocationMap.loc_emptyCartFloor2) { delete o.cartLocationMap.loc_emptyCartFloor2; changed = true; }
    if (o.emptyCartRecommendFloor) { delete o.emptyCartRecommendFloor; changed = true; }
    for (var k in o) if (o[k] && typeof o[k] === 'object') clean(o[k]);
  }

  if (['start','welcomeHome','deliverLayer','cart','basicConfig'].indexOf(fid) >= 0) clean(obj);
  $done(changed ? { body: JSON.stringify(obj) } : {});
})();
