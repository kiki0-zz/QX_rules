// TaobaoFlash_Kiki: local empty responses for splash / popup ad endpoints.
// Maintained by kiki. Update the endpoint patterns here when ads come back.
const url = $request.url;

const EMPTY_OK = JSON.stringify({
  api: "mtop.alsc.eleme.bootup.screen.data.get",
  data: {},
  ret: ["SUCCESS::调用成功"],
  v: "1.0"
});

$done({
  response: {
    status: 200,
    headers: { "Content-Type": "application/json;charset=UTF-8" },
    body: EMPTY_OK
  }
});
