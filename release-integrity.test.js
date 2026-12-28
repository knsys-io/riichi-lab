// Evidence checks only. Never regenerate the retired evaluation slice.
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {hash,digest,summarize}=require('./final-evaluation');
const record=require('./engine-3.2-final.json');
const {rows}=record;
test('Engine 3.2 record and frozen policy retain their release fingerprints',()=>{
  assert.equal(digest('engine-3.2-final.json'),'ef62f739cfd548ecc5787b15d6f8ebf0fb02aff314c0c7cdf00a2e1d4f33a6c9');
  for(const file of ['EVALUATION.md','reference-policy.js','final-evaluation.js'])
    assert.equal(digest(file),record.hashes[file]);
  assert.equal(hash(JSON.stringify(rows.map(({choice,...label})=>label))),record.labelHash);
});
test('Engine 3.2 record has exactly the reserved indices and unique inputs',()=>{
  assert.equal(new Set(rows.map(r=>r.input)).size,100);
  for(const [category,n] of Object.entries({shape:30,efficiency:30,value:20,defense:20})){
    assert.deepEqual(rows.filter(r=>r.category===category).map(r=>r.index),Array.from({length:n},(_,i)=>5*i));
  }
});
test('Engine 3.2 recorded picks reproduce the published tie-aware totals',()=>{
  assert.deepEqual(summarize(rows),record.summary);
  const unique=rows.filter(r=>r.answers.length===1);
  assert.deepEqual([unique.length,unique.filter(r=>r.choice===r.answers[0]).length],[58,47]);
});
test('offline benchmark publishes only the historical aggregate',()=>{
  const data=readFileSync('bench-data.js','utf8').trim();
  const {audit}=JSON.parse(data.slice('const BenchData='.length,-1));
  const {protocol,n,right,groups}=audit.engine32.reserved;
  assert.equal(protocol,record.protocol);
  assert.deepEqual({n,right,groups},record.summary);
  assert.ok(!data.includes(record.rows[0].input));
});
