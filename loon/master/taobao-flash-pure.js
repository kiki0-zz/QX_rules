// TaobaoFlash_Kiki: local empty responses for splash / popup ad endpoints.
// Maintained by kiki. Returns per-endpoint standard MTOP JSON to avoid client retry storms.
const url = (typeof $request !== "undefined" && $request && $request.url) || "";

const OK = '"ret":["SUCCESS::调用成功"]';
const ROUTES = [
  [
    /mtop\.alsc\.eleme\.bootup\.screen\.data\.get\//,
    '{"api":"mtop.alsc.eleme.bootup.screen.data.get","data":{"code":0,"data":{"fields":{"cacheStrategy":1,"items":[],"ext":{},"content":{"compareThresholdValue":0}},"items":[]},"message":"SUCCESS"},' +
      OK +
      ',"v":"1.0"}'
  ],
  [
    /mtop\.alsc\.eleme\.trigger\.respond(?:\.v\d+)?\//,
    '{"api":"mtop.alsc.eleme.trigger.respond","data":{"code":"500","errorName":"TRIGGER_DECISION_EMPTY","isSuccess":false,"msg":"触点供给决策空"},' +
      OK +
      ',"v":"1.0"}'
  ],
  [
    /mtop\.alsc\.eleme\.trigger\.opportunity\.query\//,
    '{"api":"mtop.alsc.eleme.trigger.opportunity.query","data":{"code":"200","data":{"events":{},"features":[],"opportunities":[]},"errorName":"SUCCESS","isSuccess":true,"msg":"请求成功"},' +
      OK +
      ',"v":"1.0"}'
  ],
  [
    /mtop\.alsc\.eleme\.secondfloor\//,
    '{"api":"mtop.alsc.eleme.secondfloor","data":{"data":{},"structure":{"root":[]}},' + OK + ',"v":"1.0"}'
  ],
  [
    /mtop\.alsc\.eleme\.bottomtab\//,
    '{"api":"mtop.alsc.eleme.bottomtab","data":{"fields":{},"userTracks":{}},' + OK + ',"v":"1.0"}'
  ],
  [
    /mtop\.alsc\.eleme\.miniapp\.popup\//,
    '{"api":"mtop.alsc.eleme.miniapp.popup","data":{},' + OK + ',"v":"1.0"}'
  ]
];

let body = '{"data":{},' + OK + ',"v":"1.0"}';
for (const [re, respBody] of ROUTES) {
  if (re.test(url)) {
    body = respBody;
    break;
  }
}

$done({
  response: {
    status: 200,
    headers: {
      "Content-Type": "application/json;charset=UTF-8",
      "Cache-Control": "no-store"
    },
    body
  }
});
