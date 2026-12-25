"use strict";
window.U = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const day = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
  const today = () => day(new Date());
  const parse = d => new Date(d+"T12:00:00");
  const money = v => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2,minimumFractionDigits:0}).format(Number(v)||0);
  const dateLabel = d => parse(d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
  function range(kind, anchor=today(), start, end) {
    let after=parse(anchor), before=parse(anchor);
    if(kind==="weekly"){after.setDate(after.getDate()-(after.getDay()+6)%7);before=new Date(after);before.setDate(before.getDate()+6)}
    if(kind==="monthly"){after.setDate(1);before=new Date(after.getFullYear(),after.getMonth()+1,0,12)}
    if(kind==="yearly"){after=new Date(after.getFullYear(),0,1,12);before=new Date(before.getFullYear(),11,31,12)}
    if(kind==="custom")return [start||"1900-01-01",end||"9999-12-31"];
    return [day(after),day(before)];
  }
  const sum = rows=>Math.round(rows.reduce((s,r)=>s+Math.round(Number(r.amount)*100),0))/100;
  const within=(rows,[a,b])=>rows.filter(r=>r.date>=a&&r.date<=b);
  const group=(rows, key, labelKey=key)=>{const m=new Map();rows.forEach(r=>{const name=String(r[labelKey]||"Unspecified").trim(),id=String(r[key]||"Unspecified").trim().toLocaleLowerCase();if(!m.has(id))m.set(id,{name,value:0});m.get(id).value+=Math.round(Number(r.amount)*100)});return Array.from(m.values()).map(r=>({...r,value:r.value/100})).sort((a,b)=>b.value-a.value)};
  const sort=rows=>[...rows].sort((a,b)=>b.date.localeCompare(a.date)||String(b.created_at||"").localeCompare(String(a.created_at||"")));
  const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
  const csvCell = v => '"'+String(v??"").replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
  function csv(name,rows){let a=document.createElement("a"),url=URL.createObjectURL(new Blob(["\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  const toast=(msg)=>{const n=$("toast");n.textContent=msg;n.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>n.classList.remove("show"),3500)};
  return {$,esc,day,today,parse,money,dateLabel,range,sum,within,group,sort,uid,csv,toast};
})();
