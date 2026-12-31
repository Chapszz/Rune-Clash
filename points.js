export function breakdown(role,winner,kills){
  const won=role===winner || (role==="护卫" && winner==="执政官");
  const draw=winner==="平局";
  const base=draw?0:won?(role==="潜客"?30:10):-10;
  const bonus=!draw&&(won||role==="潜客")?2*kills:0;
  return {base,bonus,total:base+bonus};
}
export function settle(book,id,amount){
  if(Object.hasOwn(book.entries,id))return book;
  const rows=[...book.rows,[id,amount]];
  const total=book.partial+amount;
  const complete=rows.length%10===0;
  const score=complete?Math.max(book.score??-Infinity,total):book.score;
  return {score,partial:complete?0:total,rows,entries:{...book.entries,[id]:amount}};
}

// Portable snapshot. Checksum detects typing mistakes, not ownership.
function check55(s){
  let n=0;
  for(const c of s)n=(n*31+c.charCodeAt(0))>>>0;
  return n.toString(36);
}
export function exportPoints(book){
  const data=btoa(JSON.stringify(book.rows))
    .replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  return "LMS2."+data+"."+check55(data);
}
export function importPoints(code){
  const value=code.replace(/\s/g,"");
  const fail=()=>{throw Error("继承码无效，请检查是否复制完整")};
  if(value.length>3000000||!/^LMS2\.[\w-]+\.[a-z0-9]+$/.test(value))fail();
  const [,data,sum]=value.split(".");
  if(check55(data)!==sum)fail();
  let raw;
  try{raw=JSON.parse(atob(data.replaceAll("-","+").replaceAll("_","/")))}catch{fail()}
  if(!Array.isArray(raw))fail();
  const entries={};
  let score=null,partial=0;
  for(const [i,row] of raw.entries()){
    if(!Array.isArray(row)||row.length!==2||typeof row[0]!=="string"||!/^\d{1,17}$/.test(row[0])||
      Object.hasOwn(entries,row[0])||!Number.isSafeInteger(row[1])||Math.abs(row[1])>1000)fail();
    entries[row[0]]=row[1];
    partial+=row[1];
    if((i+1)%10===0){
      score=Math.max(score??-Infinity,partial);
      partial=0;
    }
  }
  return {score,partial,rows:raw,entries};
}
