// A change done fully by hand is one prompt. On a host that can show the
// outgoing tool, its code names both tools (<from>_TO_<to>) and the tool
// number stays on the old tool until the prompt is answered.
// Run: node manual-swap.test.js
const fs = require('fs'); const vm = require('vm'); const path = require('path');
const assert = require('assert');
function run(command, tool, host, extra = {}, tools = lib) {
  const code = fs.readFileSync(path.join(__dirname, 'commands.js'), 'utf8').replace(/^export \{[^}]*\};?\s*$/m, '');
  const ctx = { console, pluginContext: { armTlsWriteback() {}, getFirmwareSetting() { return null; } } };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;this.__api = { onBeforeCommand, buildInitialConfig };', ctx);
  const settings = ctx.__api.buildInitialConfig({ toolSetter: { x: 10, y: 20, z: -80 }, parking: { x: 100, y: 50, z: 0 },
    pocket1: { x: 5, y: 5, z: 0 }, loadRpm: 1200, unloadRpm: 1500, ...extra });
  const cmds = [{ command, isOriginal: true, displayCommand: null }];
  const ms = { tool, toolLengthSet: true, mpos: { x: 0, y: 0, z: 0 } };
  return ctx.__api.onBeforeCommand(cmds, { machineState: ms, tools, safeZHeight: -5, host }, settings).map(c => c.command.trim());
}
const lib = [{ toolId: 1, toolNumber: 1 }, { toolId: 2, toolNumber: 2 }, { toolId: 13, toolNumber: 0 }, { toolId: 5, toolNumber: 0 }];
const HOST = { manualSwapPrompt: true };
const SOLO = { autoSwap: true, numberOfTools: 2 };
const msgs = (l) => l.filter(x => /PLUGIN_MANUALTOOLCHANGE:/.test(x)).map(x => x.replace(/.*PLUGIN_MANUALTOOLCHANGE:([A-Z0-9_]+).*/, '$1'));
const count = (l, re) => l.filter(x => re.test(x)).length;
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8')).messages;
const one = (lines, code, to) => {
  assert.ok(manifest[code.replace(/_\d+_TO_\d+$/, '')], 'manifest message for ' + code);
  assert.deepStrictEqual(msgs(lines), [code], lines.join('\n'));
  assert.strictEqual(count(lines, /^M0$/), 1);
  assert.strictEqual(count(lines, /^M61 Q0$/), 0, 'the tool number stays until the prompt is answered');
  assert.ok(lines.indexOf(`M61 Q${to}`) > lines.indexOf('M0'), 'the new tool is set after the prompt');
};

t('bit to bit: one prompt naming both', () => one(run('M6 T5', 13, HOST), 'SWAP_MESSAGE_MANUAL_13_TO_5', 5));
t('probe to bit: one prompt naming both', () => one(run('M6 T5', 99, HOST), 'SWAP_FROM_PROBE_MANUAL_99_TO_5', 5));
t('bit to probe: one prompt naming both', () => one(run('M6 T99', 13, HOST), 'SWAP_TO_PROBE_MANUAL_13_TO_99', 99));
t('Pause before unload off changes nothing here', () =>
  one(run('M6 T5', 13, HOST, { pauseBeforeUnload: false }), 'SWAP_MESSAGE_MANUAL_13_TO_5', 5));
t('with the Solo on, two tools outside its magazine are still a hand swap', () =>
  one(run('M6 T5', 13, HOST, SOLO), 'SWAP_MESSAGE_MANUAL_13_TO_5', 5));
t('a host that does not say it can show it gets the codes it knows', () => {
  for (const host of [undefined, {}, { manualSwapPrompt: false }]) {
    assert.deepStrictEqual(msgs(run('M6 T5', 13, host)), ['SWAP_MESSAGE_MANUAL_5']);
    assert.deepStrictEqual(msgs(run('M6 T5', 99, host)), ['SWAP_FROM_PROBE_MANUAL_5']);
    assert.deepStrictEqual(msgs(run('M6 T99', 13, host)), ['MANUAL_LOAD_PROBE_99']);
    assert.strictEqual(count(run('M6 T5', 13, host), /^M61 Q0$/), 1);
  }
});
t('a tool the Solo puts away or picks up keeps its own prompts', () => {
  assert.deepStrictEqual(msgs(run('M6 T5', 1, HOST, SOLO)), ['UNLOAD_MESSAGE_1', 'LOAD_MESSAGE_MANUAL_5']);
  assert.deepStrictEqual(msgs(run('M6 T1', 13, HOST, SOLO)), ['LOAD_AFTER_MANUAL_MESSAGE_1']);
  assert.deepStrictEqual(msgs(run('M6 T2', 1, HOST, SOLO)), ['UNLOAD_MESSAGE_1', 'LOAD_MESSAGE_2']);
});
t('a probe with its own routine keeps its own flow', () => {
  const out = run('M6 T5', 99, HOST, { probeUnloadGcode: 'G4 P0.1' });
  assert.deepStrictEqual(msgs(out), ['SWAP_MESSAGE_MANUAL_5']);
  assert.ok(out.includes('G4 P0.1') && out.includes('M61 Q0'));
  const inn = run('M6 T99', 13, HOST, { probeLoadGcode: 'G4 P0.2' });
  assert.ok(!msgs(inn).some(m => /_TO_/.test(m)), msgs(inn).join());
  assert.ok(inn.includes('G4 P0.2'));
});
t('loading into an empty spindle, and unloading to nothing, are unchanged', () => {
  assert.deepStrictEqual(msgs(run('M6 T5', 0, HOST)), ['LOAD_MESSAGE_MANUAL_5']);
  assert.deepStrictEqual(msgs(run('M6 T0', 13, HOST)), ['UNLOAD_MESSAGE_MANUAL_13']);
});
console.log(n + ' passed');
