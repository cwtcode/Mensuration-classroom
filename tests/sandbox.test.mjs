import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const source = readFileSync(new URL('../src/sandbox-model.js', import.meta.url), 'utf8');
const {solidMeasures, solidAnswer, solidAnswerMatches, solidShape, solidTypes} =
  runInNewContext(source+'\n({solidMeasures, solidAnswer, solidAnswerMatches, solidShape, solidTypes})');

test('sandbox calculates volume and total surface area for each closed solid', () => {
  const cases = [
    ['cube', {edge:3}, 27, 54],
    ['cuboid', {length:3.5, width:4, height:5}, 70, 103],
    ['cylinder', {radius:3, height:7}, 63*Math.PI, 60*Math.PI],
    ['cone', {radius:5, height:12}, 100*Math.PI, 90*Math.PI],
    ['sphere', {radius:3}, 36*Math.PI, 36*Math.PI],
    ['hemisphere', {radius:3}, 18*Math.PI, 27*Math.PI],
    ['pyramid', {length:8, width:6, height:7}, 112, 48 + 8*Math.sqrt(58) + 6*Math.sqrt(65)],
    ['frustum', {lower:6, upper:3, height:4}, 84*Math.PI, 90*Math.PI]
  ];
  for (const [type, dimensions, volume, surface] of cases) {
    const [v, s] = solidMeasures(type, dimensions);
    assert.ok(Math.abs(v.value-volume) < 1e-8, type+' volume');
    assert.ok(Math.abs(s.value-surface) < 1e-8, type+' total surface area');
    const shape = solidShape(type, dimensions);
    const extents = shape.faces.flat().map(point=>point[1]);
    const height = dimensions.height ?? dimensions.edge ?? dimensions.radius*(type==='sphere'?2:1);
    assert.ok(Math.abs(Math.max(...extents)-Math.min(...extents)-height) < 1e-8, type+' model height');
  }
  assert.equal(cases.length, Object.keys(solidTypes).length);
});

test('sandbox accepts answers in terms of pi or correctly rounded decimals', () => {
  assert.equal(solidAnswer('250/3 π'), 250/3*Math.PI);
  assert.equal(solidAnswer('25 * pi'), 25*Math.PI);
  assert.equal(solidAnswer('4.50e-7'), 4.5e-7);
  assert.ok(solidAnswerMatches(solidAnswer('314'), 100*Math.PI));
  assert.ok(solidAnswerMatches(solidAnswer('314.16'), 100*Math.PI));
  assert.ok(!solidAnswerMatches(solidAnswer('315'), 100*Math.PI));
  assert.ok(!solidAnswerMatches(solidAnswer('1 + 2'), 3));
  assert.ok(!solidAnswerMatches(solidAnswer('1/0π'), 100*Math.PI));
});

test('frustum solutions use the whole cone and removed tip', () => {
  const [volume, surface] = solidMeasures('frustum',{lower:6,upper:3,height:4});
  assert.match(volume.steps.join(' '), /similar right triangles.*x = 4 cm.*H = 8 cm/);
  assert.match(volume.steps.join(' '), /Whole cone = 96π cm³.*Tip = 12π cm³.*Subtract/);
  assert.match(surface.steps.join(' '), /Pythagoras.*L = 10 cm.*ℓ = 5 cm/);
  assert.match(surface.steps.join(' '), /Subtract the tip’s curved area.*Add the two circular ends/);
});
