/* Case presentation and persisted chapter progress compatibility. */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const {JSDOM} = require('jsdom');
const app = fs.readFileSync(__dirname + '/app.js', 'utf8');
const ctx = {Math, esc: s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(app.slice(app.indexOf('function stCaseHtml'), app.indexOf('function stOrder')), ctx);
vm.runInContext(app.slice(app.indexOf('function wkey('), app.indexOf('function wrongMark')), ctx);
vm.runInContext(fs.readFileSync(__dirname + '/data/data-st.js', 'utf8'), ctx);
const report = JSON.parse(fs.readFileSync(__dirname + '/reviews/chapter-expansion-20261210.json', 'utf8'));
let count = 0, cases = 0;
const dom = new JSDOM('<div id="q"></div>'), box = dom.window.document.getElementById('q');
for (const ch of ctx.DATA_ST.chapters) {
  const qs = ch.qs.concat(ch.fine); count += qs.length;
  for (const q of qs) {
    const key = ctx.wkey(ch.n, q), old = JSON.stringify(q);
    box.innerHTML = ctx.stQuestionHtml(q);
    assert.equal(box.textContent.includes('undefined'), false, q.q);
    if (/[乾坤]造/.test(q.q) || q.case) {
      cases++;
      assert(box.querySelector('.st-case'), 'Full chart required: ' + q.q);
      for (const chart of box.querySelectorAll('.st-case')) {
        assert.equal(chart.querySelectorAll('.st-case-col').length, 4);
        assert.equal(Array.from(chart.querySelectorAll('.muted')).map(e => e.textContent).join(','), '年柱,月柱,日柱,时柱');
      }
    }
    const mixed = ctx.stShuffleOpts(q);
    assert.equal(ctx.wkey(ch.n, mixed), key, 'Shuffle must preserve persistence key');
    assert.equal(mixed.opts[mixed.ans], q.opts[q.ans], 'Shuffle must preserve correct answer');
    assert.equal(mixed.displayQ, q.displayQ);
    if (q.case) assert.deepEqual(mixed.case, q.case, 'Supplemental chart must survive shuffle');
    assert.equal(JSON.stringify(q), old, 'Presentation must not mutate questions');
  }
}
assert.equal(count, 2924); assert.equal(ctx.DATA_ST.chapters.length, 78);
const activeKeys=new Set(ctx.DATA_ST.chapters.flatMap(c=>c.qs.concat(c.fine).map(q=>q.q)));
assert.equal(report.withheldCases.length,5);
report.withheldCases.forEach(q=>assert(!activeKeys.has(q.q),'Unverifiable old case must not be served'));
assert.equal(report.added, 234); assert.equal(report.questions.filter(q => /[乾坤]造/.test(q.q)).length, 4);
box.innerHTML = ctx.stQuestionHtml({q:'<img src=x onerror=alert(1)>规则中甲寅、乙卯、丙午、丁巳均为候选柱'});
assert.equal(box.querySelector('img'), null); assert.equal(box.querySelector('.st-case'), null);
box.innerHTML = ctx.stQuestionHtml({q:'乾造「乙乙戊乙／丑酉寅卯」中，问寅丑暗合。'});
assert.equal(Array.from(box.querySelectorAll('strong')).map(x => x.textContent).join(','),'乙丑,乙酉,戊寅,乙卯');
const supplements = ctx.DATA_ST.chapters.flatMap(c => c.fine).filter(q => q.case);
assert.equal(supplements.length, 59);
for(const q of supplements) {
  const shuffled=ctx.stShuffleOpts(q);box.innerHTML=ctx.stQuestionHtml(shuffled);
  assert.equal(box.querySelectorAll('.st-case-col').length,4);
}
assert(app.includes('case: rawQ.case, displayQ: rawQ.displayQ, opts:'), 'Redo must carry supplemental case');
assert.equal((app.match(/stQuestionHtml\(q\) \+/g)||[]).length,2, 'Practice and wrong-book both render case charts');
console.log(`PASS ${count} questions; ${cases} named case questions; 78 chapters; shuffle, redo, escaping and original progress keys verified`);
dom.window.close();
