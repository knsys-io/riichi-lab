const B=require('./backup'),test=require('node:test'),assert=require('node:assert/strict');
const data={positions:[],missed:[],sessions:[],history:{rules:['["rules","prompt"]']},skills:{},stats:{}};
test('backup round trips without changing the source',()=>{
  assert.deepEqual(B.decode(B.encode(data)).data,data);
});
test('backup rejects malformed files, markup and incomplete match data',()=>{
  for(const str of ['{}','bad JSON',B.encode({...data,match:{}}),B.encode({...data,missed:[{}]}),B.encode({...data,text:'<b>unsafe</b>'}),B.encode({...data,drillSize:50}),B.encode({...data,constructor:7})])assert.throws(()=>B.decode(str));
});
