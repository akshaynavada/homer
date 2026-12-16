// Tests for the Yjs-backed project store (src/core/store.js).
// One test per acceptance criterion; each fails if the behavior breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/store.js';

const META_FIELDS = ['id', 'title', 'type', 'parentId', 'orderKey', 'synopsis', 'label', 'status'];

test('createNode returns an id and getNode exposes full metadata', () => {
  const p = new Project();
  const id = p.createNode({ title: 'Alpha', text: 'Body text' });
  assert.ok(id, 'createNode must return an id');
  const node = p.getNode(id);
  assert.ok(node, 'getNode must return the node');
  for (const field of META_FIELDS) {
    assert.ok(field in node, `getNode result is missing "${field}"`);
  }
  assert.equal(node.title, 'Alpha');
  assert.equal(node.type, 'document');
  assert.equal(node.parentId, null);
});

test('content returns the created text; nodes without text are empty', () => {
  const p = new Project();
  const withText = p.createNode({ title: 'Has text', text: 'Some words.' });
  assert.equal(p.content(withText), 'Some words.');
  const noText = p.createNode({ title: 'No text' });
  assert.equal(p.content(noText), '');
});

test('childrenOf returns children in creation order, scoped to one parent', () => {
  const p = new Project();
  const parentA = p.createNode({ title: 'Parent A' });
  const parentB = p.createNode({ title: 'Parent B' });
  const titlesA = [];
  for (let i = 0; i < 20; i++) titlesA.push(p.createNode({ parentId: parentA, title: 'A' + i }));
  const titlesB = [];
  for (let i = 0; i < 3; i++) titlesB.push(p.createNode({ parentId: parentB, title: 'B' + i }));
  assert.deepEqual(p.childrenOf(parentA).map((n) => n.title), titlesA.map((id) => p.getNode(id).title));
  assert.deepEqual(p.childrenOf(parentB).map((n) => n.title), titlesB.map((id) => p.getNode(id).title));
});

test('ensureRoot is idempotent and rootIdByName resolves known names', () => {
  const p = new Project();
  const first = p.ensureRoot('Draft');
  const second = p.ensureRoot('Draft');
  assert.equal(first, second, 'ensureRoot must be idempotent');
  assert.equal(p.rootIdByName('Draft'), first);
  const unknown = p.rootIdByName('Not a root');
  assert.ok(unknown === null || unknown === undefined, 'unknown root name must be null/undefined');
});

test('moveNode reparents a node between parents', () => {
  const p = new Project();
  const p1 = p.createNode({ title: 'P1' });
  const p2 = p.createNode({ title: 'P2' });
  const child = p.createNode({ parentId: p1, title: 'Child' });
  p.moveNode(child, { parentId: p2 });
  assert.ok(!p.childrenOf(p1).some((n) => n.id === child), 'node must leave the old parent');
  assert.ok(p.childrenOf(p2).some((n) => n.id === child), 'node must appear under the new parent');
  assert.equal(p.getNode(child).parentId, p2);
});

test('deleteNode soft-deletes under the Trash root', () => {
  const p = new Project();
  const root = p.createNode({ title: 'Root' });
  const doc = p.createNode({ parentId: root, title: 'Doc' });
  p.deleteNode(doc);
  const trash = p.rootIdByName('Trash');
  assert.ok(trash, 'Trash root must exist');
  assert.equal(p.getNode(doc).parentId, trash, 'deleted node parent must be Trash');
  assert.ok(p.getNode(doc), 'getNode must still return the soft-deleted node');
  assert.ok(!p.childrenOf(root).some((n) => n.id === doc), 'node must leave its old parent');
});

test('getNode of an unknown id returns null without throwing', () => {
  const p = new Project();
  assert.equal(p.getNode('nope'), null);
});

test('applyTextChange produces the expected new content', () => {
  const p = new Project();
  const id = p.createNode({ title: 'Doc', text: 'hello world' });
  p.applyTextChange(id, 'hello world', 'hello brave world');
  assert.equal(p.content(id), 'hello brave world');
});

test('two projects converge through localUpdate/applyRemote', () => {
  const a = new Project();
  const b = new Project();
  const aNode = a.createNode({ title: 'A doc', text: 'alpha text' });
  const bNode = b.createNode({ title: 'B doc', text: 'bravo text' });
  b.applyRemote(a.localUpdate());
  a.applyRemote(b.localUpdate());
  assert.deepEqual(
    a.childrenOf(null).map((n) => n.title).sort(),
    b.childrenOf(null).map((n) => n.title).sort(),
  );
  for (const n of a.childrenOf(null)) assert.equal(a.content(n.id), b.content(n.id));
  for (const n of b.childrenOf(null)) assert.equal(a.content(n.id), b.content(n.id));
  assert.ok(aNode && bNode);
});