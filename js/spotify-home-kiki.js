// Kiki v13 | 2026-12-01 | Spotify Home protobuf filter
// Based on documented casita section markers in devchristian1337/loon-plugins.
// Unknown fields are kept verbatim; unrecognized layouts pass through.
function cleanHome(body){
  function read(b,p){let n=0,m=1;for(let i=0;i<10;i++){if(p>=b.length)throw Error("truncated varint");const v=b[p++];n+=(v&127)*m;if(!(v&128)){if(!Number.isSafeInteger(n))throw Error("large varint");return[n,p];}m*=128;}throw Error("invalid varint");}
  function fields(b){let p=0,out=[];while(p<b.length){const start=p;let[key,q]=read(b,p);p=q;const id=Math.floor(key/8),wire=key%8;if(!id||id>536870911)throw Error("invalid field");let s=p;if(wire===2){let[n,z]=read(b,p);s=z;p=z+n;}else if(wire===0){let count=0;while(p<b.length&&(b[p++]&128)){if(++count>=10)throw Error("invalid scalar");}if(p===s||(b[p-1]&128))throw Error("truncated scalar");}else if(wire===1)p+=8;else if(wire===5)p+=4;else throw Error("unsupported wire");if(p>b.length)throw Error("truncated field");out.push({id,wire,raw:b.subarray(start,p),data:b.subarray(s,p)});if(out.length>20000)throw Error("too many fields");}return out;}
  function ascii(b){if(b.length>2048)return "";let s="";for(const x of b){if(x<32||x>126)return "";s+=String.fromCharCode(x);}return s;}
  function identify(b){try{const fs=fields(b),hs=fs.filter(f=>f.id===1&&f.wire===2);if(hs.length!==1)return null;let uri=ascii(hs[0].data);if(!uri.startsWith("spotify:section:")){if(!fs.some(f=>f.id!==1&&f.wire===2))return null;const h=fields(hs[0].data);if(h.length!==1||h[0].id!==1||h[0].wire!==2)return null;uri=ascii(h[0].data);}if(!uri.startsWith("spotify:section:"))return null;const name=uri.includes("|")?uri.slice(uri.lastIndexOf("|")+1).toLowerCase().replace(/_/g,"-"):"";return {ad:/^(?:brand-ad|hpto|home-page-takeover|homepage-takeover|home-ad|video-ad|display-ad|banner-ad|sponsored-ad|[a-z0-9-]+-ad)$/.test(name)||fs.some(f=>f.wire===2&&(f.id===20||f.id===21))};}catch(e){return null;}}
  function vi(n){const a=[];while(n>=128){a.push(n%128+128);n=Math.floor(n/128);}a.push(n);return Uint8Array.from(a);}
  function join(parts){const out=new Uint8Array(parts.reduce((a,p)=>a+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length;}return out;}
  let removed=0,seen=0;const result=[];
  for(const f of fields(body)){if(f.id!==1||f.wire!==2){result.push(f.raw);continue;}const direct=identify(f.data);if(direct){seen++;if(direct.ad){removed++;continue;}result.push(f.raw);continue;}let list;try{list=fields(f.data);}catch(e){result.push(f.raw);continue;}let changed=false;const keep=[];for(const item of list){const s=item.id===1&&item.wire===2?identify(item.data):null;if(s)seen++;if(s&&s.ad){removed++;changed=true;}else keep.push(item.raw);}if(changed){const data=join(keep);result.push(join([vi(f.id*8+2),vi(data.length),data]));}else result.push(f.raw);}
  return {body:removed?join(result):null,removed,seen};
}
try {
  const status = Number($response.status || $response.statusCode || 200);
  const body = $response.body;
  if (status !== 200 || !body) { console.log("Kiki Spotify Home: pass-through status="+status); $done({}); }
  else {
    const bytes = body instanceof Uint8Array ? body : new Uint8Array(body);
    const result = cleanHome(bytes);
    console.log("Kiki Spotify Home v13: sections="+result.seen+" removed="+result.removed+" bytes="+bytes.length);
    $done(result.body ? {body:result.body} : {});
  }
} catch(e) { console.log("Kiki Spotify Home: pass-through "+e.message); $done({}); }
