const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('correct-source.html','utf8');
const dataMatch=html.match(/<script id="nasaq-who-growth-data" type="application\/json">([\s\S]*?)<\/script>/);
const engineMatch=html.match(/<script id="nasaq-who-growth-engine">([\s\S]*?)<\/script>/);
assert(dataMatch&&engineMatch,'WHO growth reference data and calculation engine must be embedded for offline use');
const data=JSON.parse(dataMatch[1]);
assert(data.who2006.length>=70&&data.who2007.length>=160,'WHO 2006 and 2007 LMS reference tables must cover their intended age ranges');
const nodes={
 'nasaq-who-growth-data':{textContent:dataMatch[1]},
 'nasaq-pediatric-growth-card':{classList:{hidden:true,add(){this.hidden=true},remove(){this.hidden=false}}},
 'nasaq-pediatric-growth-status':{textContent:'',className:''},
 'nasaq-pediatric-growth-note':{textContent:''},
 'nasaq-ped-bmiz':{textContent:''},'nasaq-ped-haz':{textContent:''},'nasaq-ped-waz':{textContent:''},
 'out-bmi-tag':{textContent:''},
 'out-bmi-zscore':{textContent:'',classList:{hidden:true,add(){this.hidden=true},remove(){this.hidden=false}}}
};
const context={window:{},document:{getElementById:id=>nodes[id]||null},console};
vm.createContext(context);vm.runInContext(engineMatch[1],context);
const calc=context.window.calculateNasaqWhoZScore;
assert.equal(typeof calc,'function','WHO Z-score calculation must be exposed to the app');
const bmi100=calc(30,100,'male','bmi');
const height100=calc(100,100,'male','height');
assert(Math.abs(bmi100-5.03)<0.03,'WHO 2007 male BMI-for-age example must match restricted LMS result near 5.03');
assert(Math.abs(height100-(-5.04))<0.03,'WHO 2007 male height-for-age example must match restricted LMS result near -5.04');
const row=data.who2006.find(r=>Math.abs(r[0]-9)<0.001);
assert(row,'WHO 2006 reference must include a 9-month row');
assert.equal(calc(row[14],9,'male','bmi'),0,'A measurement equal to the WHO median must return Z=0');
assert.equal(calc(20,121,'male','weight'),null,'WHO weight-for-age must not be extrapolated beyond 10 years');
assert.equal(calc(20,229,'male','bmi'),null,'WHO BMI-for-age must not be extrapolated beyond 19 years');
assert.equal(calc(20,100,'unknown','bmi'),null,'Unknown sex must not produce a growth score');
context.window.updateNasaqPediatricGrowthAssessment({age:100,ageUnit:'months',gender:'male',weight:30,height:100,bmi:30,heightSource:'measured',popGroup:'pediatric'});
assert.equal(nodes['nasaq-pediatric-growth-card'].classList.hidden,false,'Pediatric growth card must appear for a child');
assert.equal(nodes['nasaq-pediatric-growth-status'].textContent,'سمنة','BMI-for-age above +2 SD at school age must be classified as obesity');
assert(nodes['nasaq-ped-bmiz'].textContent.startsWith('+5.03'),'BMI-for-age Z-score must be shown to two decimals');
assert(nodes['out-bmi-zscore'].textContent.includes('+5.03 SD'),'The main assessment must show the pediatric BMI-for-age Z-score');
assert.equal(nodes['out-bmi-tag'].textContent,'سمنة','The general BMI label must use the pediatric Z-score classification');
context.window.updateNasaqPediatricGrowthAssessment({age:35,ageUnit:'years',gender:'male',weight:80,height:180,bmi:24.7,heightSource:'measured',popGroup:'adult'});
assert.equal(nodes['nasaq-pediatric-growth-card'].classList.hidden,true,'Adult assessments must hide the pediatric growth card');
assert.equal(nodes['out-bmi-zscore'].classList.hidden,true,'Adult assessments must hide the pediatric BMI-for-age Z-score');
console.log('PASS: WHO 2006/2007 offline LMS tables, LMS restricted Z-scores, age limits, pediatric classification and adult hiding.');
