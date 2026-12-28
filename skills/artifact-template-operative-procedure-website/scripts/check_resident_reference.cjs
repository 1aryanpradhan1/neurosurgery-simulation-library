// Run the baseline or pass the assets directory for an adapted resident guide.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const folder = path.resolve(process.argv[2] || path.join(root, 'assets/pterional'));
const baseline = !process.argv[2];
const read = file => fs.readFileSync(path.join(folder, file), 'utf8');
const app = read('app.js');
new vm.Script(app);
const manifest = JSON.parse(read('manifest.json'));
const {phases, sectionNames: topics, studyGuide: study, residentLessons: lessons,
    residentStudy: questions, indicationGroups: groups = [], guidance, operativeVideos: videos = {},
    phaseNotes, lessonAxes = {}, detailAxes = {}} = JSON.parse(read('teaching.json'));
const context = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/guide/study.js'), 'utf8'), context);
const {indexPhases, sequenceQuestion} = context.window.guideStudy;
assert.equal(phaseNotes.length, phases.length);
assert(phaseNotes.every(pair => pair.length === 2 && pair.every(text => text.trim())));
assert(manifest.variants.length && phases.length);
assert.deepEqual(topics, [
  'Patient positioning and orientation', 'Key anatomical landmarks', 'Major operative phases',
  'Critical decision points', 'Common pitfalls', 'Selected operative video segments',
  'Questions to discuss with the attending'
]);
const papers = new Set(manifest.papers.map(p => p.id));
const configs = new Set();
function checkSources(ids, key) {
  assert(ids?.length && ids.every(id => papers.has(id)), 'Missing source for ' + key);
}
if (baseline) assert.equal(phases.length,6);
if (baseline) assert.equal(manifest.variants.length,12);
let count=0;
const keys=new Set();
for(const {config,steps} of manifest.variants){
 const signature = JSON.stringify(Object.entries(config).sort());
 assert(!configs.has(signature), 'Repeated configuration ' + signature);
 configs.add(signature);
 const ids=steps.map(s=>s.id);
 if (baseline) assert.equal(ids.length,27);
 assert(ids.length);
 const indices = indexPhases(phases, steps);
 assert.equal(indices.at(-1), phases.length-1);
 for (let i=0; i<ids.length && ids.length>1; i++) {
   const {answer,candidates} = sequenceQuestion(ids.length,i);
   assert.equal(answer,i===ids.length-1 ? i-1 : i+1);
   assert(candidates.includes(answer) && !candidates.includes(i));
   assert.equal(new Set(candidates).size, Math.min(ids.length-1,3));
 }
 assert.equal(new Set(ids).size,ids.length);
 const starts=phases.map(([,id])=>ids.indexOf(id));
 assert.equal(starts[0],0);
 assert(starts.every((x,i)=>!i||x>starts[i-1]));
 for(const g of groups){
   const item=g.items.find(i=>i.value===config[g.key]);
   assert(item?.body && guidance[item.value]?.length===2 && guidance[item.value].every(t=>t.trim()), g.key);
   checkSources(item.sources, g.key);
 }
 for(const step of steps){
   const id=step.id, k=lessonAxes[id]?id+':'+config[lessonAxes[id]]:id;
   keys.add(k);
   const detail = step.phase || id;
   const entry = study.steps[detail + ':' + config[detailAxes[detail]]] || study.steps[detail];
   assert(entry?.figures?.length, 'Missing figure for ' + k);
   checkSources(entry.citations, k);
   assert(entry?.detail && entry.citations?.length,'Missing detail or source for '+k);
   for(const values of [lessons[k],questions[k]]){
     assert(values?.length===2 && values.every(x=>x.trim()) && values[0]!==values[1],k);
     assert(!values.includes(entry.detail),k+' repeats the resident lesson');
   }
   count++;
 }
}
for(const source of Object.values(videos)){
  assert(source.url&&source.credit&&source.file);
  for(const [key,start,end,label] of source.clips)assert(keys.has(key)&&start>=0&&start<end&&end<=source.duration&&label,key);
}
assert(!app.slice(app.indexOf('function studyNotes('),app.indexOf('function stepFigures(')).includes('residentStepLesson('));
for(const removed of ['frameOpen','compareMedia','findMesh','loopClip','linkedFrame'])assert(!app.includes(removed),removed);
console.log('PASS',count,'step instances, both levels, phases, indications, seven topics, clip references and baseline exclusions');
