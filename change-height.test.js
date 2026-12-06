// The tool change position is at the Z safe height set in ncSender, never
// machine Z0. On a machine whose Z0 is on the limit switch (classic Grbl,
// or never homed) Z0 tripped the switch: ALARM 1, or ALARM 2 with soft
// limits on. Run: node change-height.test.js
const fs = require('fs'); const vm = require('vm'); const path = require('path');
const assert = require('assert');
function run(command, ms, settingsRaw) {
  const code = fs.readFileSync(path.join(__dirname, 'commands.js'), 'utf8').replace(/^export \{[^}]*\};?\s*$/m, '');
  const ctx = { console, pluginContext: { armTlsWriteback() {}, getFirmwareSetting() { return null; } } };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;this.__api = { onBeforeCommand, buildInitialConfig };', ctx);
  const settings = ctx.__api.buildInitialConfig(settingsRaw);
  const cmds = [{ command, isOriginal: true, displayCommand: null }];
  return ctx.__api.onBeforeCommand(cmds, { machineState: ms, tools: [], safeZHeight: -10 }, settings).map(c => c.command.trim());
}
const base = { toolSetter: { x: 10, y: 20, z: -80 }, parking: { x: 208, y: 50 } };
const holding = (tool) => ({ tool, toolLengthSet: true, mpos: { x: 0, y: 0, z: -30 } });
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

for (const [name, cmd, tool] of [['load', 'M6 T6', 0], ['swap', 'M6 T2', 1], ['unload', 'M6 T0', 1], ['probe load', 'M6 T99', 1], ['probe unload', 'M6 T1', 99]]) {
  t(`${name}: never machine Z0, waits at Z safe`, () => {
    const lines = run(cmd, holding(tool), base);
    assert.ok(!lines.some(l => /^G53 G0 Z0$/.test(l)), lines.join('\n'));
    const park = lines.findIndex(l => l === 'G53 G0 X208 Y50');
    assert.ok(park > 0 && lines[park - 1] === 'G53 G0 Z-10', lines.join('\n'));
  });
}
console.log(`${n} passed`);
