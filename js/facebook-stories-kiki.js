// Facebook 快拍净化 · Kiki v1.0 (experimental)
// No external requests, no credentials or response contents logged. Unknown payloads pass through.
// Candidate JSON fields/types; not verified against a live iOS capture.
function filterFacebookStories(input) {
  const trayKeys = new Set(["story_tray","stories_tray","story_tray_items","stories_tray_items","story_buckets","stories_buckets","story_tray_feed_units","stories_tray_feed_units"]);
  const trayTypes = new Set(["storytray","storiestray","storytrayfeedunit","storiestrayfeedunit","storytrayunit","storiestrayunit","storybucket","storiesbucket"]);
  const lists = new Set(["edges","nodes","items","feed_units","units","results","buckets","stories","story_buckets","stories_buckets"]);
  let changes=0;
  const obj=x=>x!==null && typeof x==="object" && !Array.isArray(x);
  const norm=x=>typeof x==="string"?x.toLowerCase().replace(/[^a-z0-9]/g,"").replace(/^graphql/,""):"";
  const typed=x=>obj(x) && [x.__typename,x.__isFeedUnit,x.type,x.unit_type].some(v=>trayTypes.has(norm(v)));
  const bucket=x=>obj(x) && Object.prototype.hasOwnProperty.call(x,"is_story_bucket_suggested") && typeof x.is_story_bucket_suggested==="boolean";
  const isTray=x=>obj(x)&&(typed(x)||bucket(x)||typed(x.node)||bucket(x.node)||typed(x.feed_unit)||typed(x.unit));
  function emptyTray(x) {
    if(Array.isArray(x)){if(x.length){changes+=x.length;return [];}return x;}
    if(!obj(x))return x;
    let emptied=false;
    for(const k of Object.keys(x)){
      if(lists.has(k)&&Array.isArray(x[k])){if(x[k].length){changes+=x[k].length;x[k]=[];}emptied=true;}
      else if(trayKeys.has(k))x[k]=emptyTray(x[k]);
    }
    if(emptied){
      for(const k of ["count","total_count"])if(typeof x[k]==="number"&&x[k]!==0){x[k]=0;changes++;}
      if(obj(x.page_info)&&x.page_info.has_next_page===true){x.page_info.has_next_page=false;changes++;}
    }
    return x;
  }
  function walk(x,depth=0,key=""){
    if(depth>80)return;
    if(Array.isArray(x)){
      if(lists.has(key)||key==="feed_edges"){
        for(let i=x.length-1;i>=0;i--)if(isTray(x[i])){x.splice(i,1);changes++;}
      }
      for(const v of x)walk(v,depth+1);
    }else if(obj(x)){
      for(const k of Object.keys(x)){
        if(trayKeys.has(k))x[k]=emptyTray(x[k]);
        walk(x[k],depth+1,k);
      }
    }
  }
  const reviver=(k,v)=>{if(typeof v==="number"&&Number.isInteger(v)&&!Number.isSafeInteger(v))throw Error("unsafe integer");return v;};
  function parsePart(s){
    const prefix=(s.match(/^\s*for\s*\(\s*;\s*;\s*\)\s*;\s*/)||[""])[0];
    const data=JSON.parse(s.slice(prefix.length),reviver);
    const before=changes;
    walk(data);
    return changes===before?s:prefix+JSON.stringify(data);
  }
  if(typeof input!=="string"||!input.trim()||input.length>4000000)return {body:input,changes:0};
  try {
    let output;
    try {output=parsePart(input);}
    catch(e){changes=0;const lines=input.split(/(\r?\n)/);output=lines.map(s=>s.trim()?parsePart(s):s).join("");}
    return {body:changes?output:input,changes};
  }catch(e){return {body:input,changes:0};}
}
try {
  const headers=typeof $request!=="undefined"?($request.headers||{}):{};
  const name=Object.keys(headers).filter(k=>/^(x-fb-friendly-name|x-graphql-operation-name)$/i.test(k)).map(k=>String(headers[k])).join(" ");
  if(/mutation|login|authentication|oauth/i.test(name)){$done({});}
  else{
    const result=filterFacebookStories($response.body);
    if(result.changes){console.log("[Facebook Stories] filtered "+result.changes+" entries/fields");$done({body:result.body});}
    else{$done({});}
  }
}catch(e){$done({});}
