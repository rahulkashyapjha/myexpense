"use strict";
// Data adapter: demo records are browser-only; configured mode uses RLS-protected tables.
window.Data = (() => {
  const defaults=["Food & dining","Groceries","Travel & transport","Bills & utilities","Shopping","Health","Education","Rent & housing","Entertainment","Other"];
  let demo=false, db, user, record={expenses:[],budgets:{},categories:[]};
  const key="myexpense-demo-v2";
  function seed(){const t=U.parse(U.today()), m=t.getMonth(), y=t.getFullYear();let expenses=[];let examples=[["Milk",60,"Groceries","UPI",0],["Lunch",250,"Food & dining","UPI",0],["Metro",80,"Travel & transport","Cash",0],["Groceries",1250,"Groceries","UPI",1],["Electricity bill",1850,"Bills & utilities","Card",2],["Dinner",850,"Food & dining","Card",3],["Milk",60,"Groceries","Cash",4],["Fuel",1800,"Travel & transport","UPI",5],["Pharmacy",420,"Health","UPI",7],["Rent",12000,"Rent & housing","Bank transfer",10],["Shoes",2400,"Shopping","Card",12],["Internet",699,"Bills & utilities","UPI",16]];for(let k=0;k<6;k++){for(let [item,amount,category,payment,ago] of examples){const date=k===0?new Date(y,m,t.getDate()-ago,12):new Date(y,m-k,Math.max(1,24-ago),12);expenses.push({id:U.uid(),date:U.day(date),item,amount:k===0?amount:Math.round(amount*(.85+k*.055)),category,payment,note:"",created_at:date.toISOString()})}}return {expenses,budgets:{[U.today().slice(0,7)]:30000},categories:[]}}
  function saveDemo(){localStorage.setItem(key,JSON.stringify(record))}
  function activateDemo(){demo=true;user={id:"demo",email:"demo@example.test",name:"Demo User",role:"user",status:"active"};try{record=JSON.parse(localStorage.getItem(key))||seed()}catch{record=seed()}saveDemo();return user}
  async function activateCloud(client,profile){demo=false;db=client;user=profile;await load()}
  async function unwrap(p){const {data,error}=await p;if(error)throw Error(error.message);return data}
  async function load(){if(demo)return;let expenses=[];for(let i=0;;i+=500){let part=await unwrap(db.from("expenses").select("id,date,item,amount,category,payment,note,created_at").order("id").range(i,i+499));expenses.push(...part);if(part.length<500)break}
    const [b,c]=await Promise.all([unwrap(db.from("budgets").select("month,amount")),unwrap(db.from("categories").select("name"))]);
    record={expenses,budgets:Object.fromEntries(b.map(r=>[r.month.slice(0,7),Number(r.amount)])),categories:c.map(r=>r.name)};
  }
  function get(){return record}
  function categories(){return [...new Set([...defaults,...record.categories])]}
  async function upsertExpense(row,id){let clean={date:row.date,item:row.item.trim(),category:row.category,amount:Math.round(Number(row.amount)*100)/100,payment:row.payment||null,note:row.note.trim()||null};if(!clean.item||clean.item.length>100||!/^\d{4}-\d{2}-\d{2}$/.test(clean.date)||clean.amount<=0||clean.amount>99999999||!Number.isFinite(clean.amount)||!categories().includes(clean.category))throw Error("Enter a valid item, category and amount.");if(demo){if(id)record.expenses=record.expenses.map(r=>r.id===id?{...r,...clean}:r);else record.expenses.push({...clean,id:U.uid(),created_at:new Date().toISOString()});saveDemo()}else{if(id)await unwrap(db.from("expenses").update(clean).eq("id",id));else await unwrap(db.from("expenses").insert({...clean,user_id:user.id}));await load()}}
  async function remove(id){if(demo){record.expenses=record.expenses.filter(r=>r.id!==id);saveDemo()}else{await unwrap(db.from("expenses").delete().eq("id",id));await load()}}
  async function budget(month,amount){if(!Number.isFinite(amount)||amount<0||amount>99999999)throw Error("Enter a valid budget.");if(demo){record.budgets[month]=amount;saveDemo()}else{await unwrap(db.from("budgets").upsert({user_id:user.id,month:month+"-01",amount},{onConflict:"user_id,month"}));await load()}}
  async function category(name){name=name.trim();if(!name||name.length>40||categories().some(c=>c.toLowerCase()===name.toLowerCase()))throw Error("Choose a unique category name.");if(demo){record.categories.push(name);saveDemo()}else{await unwrap(db.from("categories").insert({user_id:user.id,name}));await load()}}
  function exportRows(rows){U.csv("myexpense-transactions.csv",[["Date","Item","Category","Amount (INR)","Payment","Note"],...rows.map(r=>[r.date,r.item,r.category,r.amount,r.payment,r.note])])}
  function clear(){record={expenses:[],budgets:{},categories:[]};user=null;db=null;demo=false}
  return {activateDemo,activateCloud,get,categories,upsertExpense,remove,budget,category,exportRows,clear,load,get isDemo(){return demo},get profile(){return user},get client(){return db}};
})();
