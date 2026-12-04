// Run: node --test seek-travel.test.js
//
// With soft limits on, the controller refuses a probe seek whose END is
// below the bottom of the Z travel (ALARM:2), even when the tool setter is
// well above it. The seek is shortened to end inside the travel.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

function load(firmware) {
  const sandbox = { console };
  if (firmware !== undefined) {
    sandbox.pluginContext = {
      armTlsWriteback() {},
      getFirmwareSetting: (id) => (firmware && id in firmware ? firmware[id] : null)
    };
  }
  const context = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'commands.js'), 'utf8') +
    '\nthis.api = { buildInitialConfig, onBeforeCommand };', context);
  return context.api;
}

function run(firmware, command = '$TLS', raw = {}) {
  const { buildInitialConfig, onBeforeCommand } = load(firmware);
  const settings = buildInitialConfig({
    toolSetter: { x: -2.078, y: -644.923, z: -28.852 },
    numberOfTools: 6,
    seekDistance: 120,
    ...raw
  });
  return Array.from(onBeforeCommand([{ command, isOriginal: true }], {
    machineState: { tool: 7 }, tools: [], safeZHeight: -5
  }, settings), item => item.command);
}

const seeks = lines => lines.filter(line => line.startsWith('G38.2 G91 Z-'));

// The machine from the report: Z travel 137.615, pull-off 3, seek 120 from Z-28.852.
const SHORT_Z = { 20: 1, 27: 3, 132: 137.615 };

test('a seek that would end below the Z travel is shortened to the room left', () => {
  const lines = run(SHORT_Z);
  // -28.852 + 137.615 - (3 + 0.1) = 105.663
  assert.deepEqual(seeks(lines), ['G38.2 G91 Z-105.663 F100']);
  assert(lines.includes('(Seek shortened from 120 to stay inside the Z travel)'));
});

test('M6 shortens the seek the same way', () => {
  assert.deepEqual(seeks(run(SHORT_Z, 'M6 T2')), ['G38.2 G91 Z-105.663 F100']);
});

test('the legacy two-touch method shortens only the first seek', () => {
  const lines = run(SHORT_Z, '$TLS', { legacyProbe: true });
  assert.deepEqual(seeks(lines), ['G38.2 G91 Z-105.663 F100', 'G38.2 G91 Z-1 F25']);
});

test('a seek that already fits is left alone', () => {
  const lines = run(SHORT_Z, '$TLS', { seekDistance: 60 });
  assert.deepEqual(seeks(lines), ['G38.2 G91 Z-60 F100']);
  assert(!lines.some(line => line.includes('Seek shortened')));
});

test('soft limits off: the configured seek is sent', () => {
  assert.deepEqual(seeks(run({ 20: 0, 27: 3, 132: 137.615 })), ['G38.2 G91 Z-120 F100']);
});

test('travel unknown: the configured seek is sent', () => {
  assert.deepEqual(seeks(run({ 20: 1, 27: 3 })), ['G38.2 G91 Z-120 F100']);
  assert.deepEqual(seeks(run({ 20: 1, 27: 3, 132: 0 })), ['G38.2 G91 Z-120 F100']);
});

test('a host without getFirmwareSetting: the configured seek is sent', () => {
  assert.deepEqual(seeks(run(undefined)), ['G38.2 G91 Z-120 F100']);
});

test('pull-off unknown: 1 mm is assumed', () => {
  // -28.852 + 137.615 - 1.1 = 107.663
  assert.deepEqual(seeks(run({ 20: 1, 132: 137.615 })), ['G38.2 G91 Z-107.663 F100']);
});

test('a tool setter outside the 0..-travel machine space is left alone', () => {
  assert.deepEqual(seeks(run(SHORT_Z, '$TLS', { toolSetter: { x: 0, y: 0, z: 30 } })), ['G38.2 G91 Z-120 F100']);
  assert.deepEqual(seeks(run(SHORT_Z, '$TLS', { toolSetter: { x: 0, y: 0, z: -200 } })), ['G38.2 G91 Z-120 F100']);
});

test('no room left to seek: the configured seek is sent so the controller reports it', () => {
  assert.deepEqual(seeks(run(SHORT_Z, '$TLS', { toolSetter: { x: 0, y: 0, z: -134 } })), ['G38.2 G91 Z-120 F100']);
});
