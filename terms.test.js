const test=require('node:test');
const assert=require('node:assert/strict');
const terms=require('./terms');
const book=require('./score').book;

const names=text=>Array.from(terms.matches(text),m=>terms.lookup(m[0]).name);
test('ready hand definition covers both spellings and mixed case',()=>{
  assert.deepEqual(names('Tenpai, TEMPAI and tenpai.'),['Tenpai','Tenpai','Tenpai']);
  assert.match(terms.lookup('tempai').meaning,/Ready hand/);
});
test('full terms take precedence and ordinary words stay untouched',()=>{
  assert.deepEqual(names('Dora indicators, dead wall, riichi furiten and menzen tsumo.'),
    ['Dora indicator','Dead wall','Riichi furiten','Menzen tsumo']);
  assert.deepEqual(names('hand, change, function, chance, front, ranking'),[]);
});
test('every reference yaku has one complete hover definition',()=>{
  for(const [name] of Object.values(book)){
    assert.deepEqual(names(name),[name]);
    assert.ok(terms.lookup(name).meaning.length>20);
  }
});
