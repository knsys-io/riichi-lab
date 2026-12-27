const test=require('node:test'),assert=require('node:assert/strict'),P=require('./profiles');
test('weekly goals start Monday and streaks cross years',()=>{
  const log={'2025-12-31':1,'2026-01-01':1,'2026-01-02':2,'2026-01-04':4};
  const sunday=P.totals(log,'2026-01-04');
  assert.equal(sunday.days,4);
  assert.equal(sunday.streak,1);assert.equal(sunday.best,3);
  assert.equal(P.totals(log,'2026-01-05').days,0);
  assert.equal(P.totals(log,'2026-01-06').streak,0);
});
test('profile names cannot contain markup or empty labels',()=>{
 for(const s of ['','  ','<script>','"','A'.repeat(25)])assert.equal(P.validName(s),false);
 assert.equal(P.validName('東 2'),true);
});
