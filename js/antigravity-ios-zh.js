// Antigravity iOS 1.1 • KK 0.1.0. Binary response only. No logging or network calls.
(() => {
  const words = {
    GetUserQuotaSummary: {
      'Weekly Limit Remaining': '本周剩余额度',
      'Five Hour Limit Remaining': '5 小时剩余额度',
      'Gemini Models': 'Gemini 模型',
      'Claude and GPT models': 'Claude 和 GPT 模型'
    },
    ListAvailableModels: {
      'For most deep reasoning and complex problems': '适合大多数深度推理任务和复杂问题',
      'For speed and efficiency in execution tasks': '适合需要快速、高效执行的任务',
      'For your hardest, long-horizon tasks': '适合难度最高、耗时较长的任务'
    },
    GetUserProfile: {'Upgrade to AI Ultra': '升级到 AI Ultra'}
  };
  function transform() {
    const m = /^https:\/\/aicode\.googleapis\.com\/\$rpc\/google\.gca\.aicode\.v1alpha\.JetskiRemoteAgentProxyService\/(GetUserQuotaSummary|ListAvailableModels|GetUserProfile)(?:\?[^#]*)?$/.exec($request.url);
    if (!m || ($request.method && $request.method !== 'POST')) return {};
    const h = $response.headers || {}, type = Object.keys(h).find(k => k.toLowerCase() === 'content-type');
    if (type && !/^application\/x-protobuf(?:;|$)/i.test(h[type])) return {};
    const status = $response.statusCode || $response.status;
    if (status && !/\b200\b/.test(String(status))) return {};
    const a = $response.body;
    if (!(a instanceof Uint8Array) || !a.length || a.length > 65536 || (a[0]===31 && a[1]===139)) return {};
    const dict = words[m[1]];
    const entries = Object.keys(dict).map(s => [s, Array.from(encodeURIComponent(dict[s]).match(/%..|./g), c => c[0]==='%' ? parseInt(c.slice(1),16) : c.charCodeAt(0))]);
    function translate(l,r) {
      outer: for (const [key,val] of entries) {
        if (key.length !== r-l) continue;
        for(let j=0;j<key.length;j++) if(a[l+j]!==key.charCodeAt(j)) continue outer;
        return val;
      }
      return null;
    }
    // Copy untouched spans verbatim, including uint64 values and unknown fields.
    // Only complete, exact length-delimited matches qualify. Never edit substrings.
    function message(start,end,depth) {
      let i=start, last=start;
      const out=[];
      function copy(to) {while(last<to) out.push(a[last++]);}
      function number() {
        let n=0;
        for(let k=0;k<5 && i<end;k++){
          const b=a[i++];
          n+=(b&127)*Math.pow(128,k);
          if(b<128 && n<=0xffffffff) return n;
        }
        throw Error('invalid tag or length');
      }
      while(i<end){
        const tag=number(), wire=tag&7;
        if(tag<8) throw Error('field zero');
        if(wire===0){
          for(let k=0;;k++){
            if(i>=end || (k===9 && a[i]>1)) throw Error('invalid integer');
            if(a[i++]<128) break;
          }
        }else if(wire===1 || wire===5){
          i+=wire===1?8:4;
          if(i>end) throw Error('truncated');
        }else if(wire===2){
          const mark=i, size=number(), stop=i+size;
          if(stop>end) throw Error('truncated');
          let replacement=translate(i,stop);
          if(!replacement && depth<8 && size>=15 && a[i]>=8){
            try { replacement=message(i,stop,depth+1); } catch (_) { /* opaque bytes */ }
          }
          if(replacement){
            copy(mark);
            let len=replacement.length;
            while(len>=128){out.push((len&127)|128);len>>>=7;}
            out.push(len);
            for(const b of replacement) out.push(b);
            last=stop;
          }
          i=stop;
        }else throw Error('unknown wire');
      }
      if(last===start) return null;
      copy(end);
      return out;
    }
    const out=message(0,a.length,0);
    return out ? {body:new Uint8Array(out)} : {};
  }
  let result={};
  try { result=transform(); } catch (_) { /* pass through */ }
  $done(result);
})();
