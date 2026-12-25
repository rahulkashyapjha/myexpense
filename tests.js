// Run with: node tests.js
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
global.window=global; const store=new Map();global.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
for(const file of ["utils.js","data.js"])vm.runInThisContext(fs.readFileSync(file,"utf8"),{filename:file});
async function run(){
  assert.deepEqual(U.range("weekly","2026-12-25"),["2026-12-21","2026-12-27"]);
  assert.deepEqual(U.range("weekly","2026-12-27"),["2026-12-21","2026-12-27"]);
  assert.deepEqual(U.range("monthly","2024-02-29"),["2024-02-01","2024-02-29"]);
  assert.deepEqual(U.range("yearly","2026-12-25"),["2026-01-01","2026-12-31"]);
  assert.equal(U.sum([{amount:0.1},{amount:0.2}]),0.3);
  assert.deepEqual(U.group([{item:"Milk",amount:60},{item:"milk",amount:40}],"item"),[{name:"Milk",value:100}]);
  assert.equal(U.within([{date:"2026-12-21"},{date:"2026-12-27"},{date:"2026-12-28"}],U.range("weekly","2026-12-25")).length,2);
  Data.activateDemo();const old=Data.get().expenses.length;
  const tx={date:U.today(),item:"Test item",amount:125.5,category:"Groceries",payment:"UPI",note:""};
  await Data.upsertExpense(tx);assert.equal(Data.get().expenses.length,old+1);
  const saved=Data.get().expenses.find(t=>t.item==="Test item");assert.equal(Number(saved.amount),125.5);
  await Data.upsertExpense({...tx,amount:200},saved.id);assert.equal(Data.get().expenses.find(t=>t.id===saved.id).amount,200);
  await Data.budget(U.today().slice(0,7),25000);assert.equal(Data.get().budgets[U.today().slice(0,7)],25000);
  await Data.category("Test category");assert.ok(Data.categories().includes("Test category"));
  await assert.rejects(()=>Data.upsertExpense({...tx,amount:0}));
  await Data.remove(saved.id);assert.equal(Data.get().expenses.length,old);
  console.log("PASS: weekly/monthly/yearly boundaries, currency sums, case-insensitive item grouping, inclusive filters, CRUD, budget, custom category and validation.");
}
run().catch(e=>{console.error(e);process.exitCode=1});
