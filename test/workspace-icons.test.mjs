import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LUCIDE_BY_NAME, LUCIDE_ICONS } from '../src/host/lucide-icons.js';
import {
  DEFAULT_WORKSPACE_ICON,
  WORKSPACE_ICON_ATTR, WORKSPACE_ICON_GLYPH_ATTR, WORKSPACE_ICON_SEEN_KEY,
  WORKSPACE_ICON_STORAGE_KEY,
  parseWorkspaceIcons, workspaceIconDefaults, workspaceIdOfRowKey,
} from '../src/host/workspace-icons.js';
import { SIDEBAR_PARTS } from '../src/host/runtime.js';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('the palette is a curated Lucide set with unique, drawable glyphs', async () => {
  assert.equal(LUCIDE_ICONS.length, 69);
  assert.equal(LUCIDE_BY_NAME.size, LUCIDE_ICONS.length);
  for (const icon of LUCIDE_ICONS) {
    assert.match(icon.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u, icon.name);
    assert.equal(icon.viewBox, '0 0 24 24', icon.name);
    assert.ok(icon.body.startsWith('<'), icon.name);
    assert.doesNotMatch(icon.body, /<script|onload=|onerror=/iu, icon.name);
    // Lucide icon nodes are geometry only. The stroke is applied by the
    // wrapper (`LucideGlyph` / `createGlyph`), so check both sides.
    assert.doesNotMatch(icon.body, /stroke=/u, `${icon.name} keeps its body geometry-only`);
  }
  const template = await read('src/client.template.js');
  assert.match(template, /stroke: 'currentColor',\s*strokeWidth: 2/u);
  const controller = await read('src/host/workspace-icons.js');
  assert.match(controller, /svg\.setAttribute\('stroke', 'currentColor'\)/u);
  // Required by code, not by preference: `folder` is the one default and
  // `palette` is the row glyph of "Change icon…".
  for (const name of ['folder', 'palette']) {
    assert.ok(LUCIDE_BY_NAME.has(name), name);
  }
  // Spot-check one icon from each theme the palette promises to cover.
  for (const name of ['file-image', 'scan-face', 'pill', 'book-open', 'bus', 'handshake', 'sprout', 'binary']) {
    assert.ok(LUCIDE_BY_NAME.has(name), name);
  }
});

test('stored choices keep only ids and names this build can draw', () => {
  const valid = '{"ws-1":"rocket","ws-2":"folder-code"}';
  assert.deepEqual(parseWorkspaceIcons(valid), { 'ws-1': 'rocket', 'ws-2': 'folder-code' });
  assert.deepEqual(parseWorkspaceIcons('not json'), {});
  assert.deepEqual(parseWorkspaceIcons('null'), {});
  assert.deepEqual(parseWorkspaceIcons('[]'), {});
  assert.deepEqual(parseWorkspaceIcons(undefined), {});
  assert.deepEqual(
    parseWorkspaceIcons('{"ws-1":"rocket","ws-2":"does-not-exist","":"rocket","ws-3":42}'),
    { 'ws-1': 'rocket' },
  );
});

test('row keys map to workspace ids, other rows do not', () => {
  assert.equal(workspaceIdOfRowKey('workspace:42d4586c'), '42d4586c');
  assert.equal(workspaceIdOfRowKey('workspace:'), null);
  assert.equal(workspaceIdOfRowKey('session:42d4586c'), null);
  assert.equal(workspaceIdOfRowKey(null), null);
});

test('the folder cell is a contract part, not a hashed class', async () => {
  assert.equal(SIDEBAR_PARTS.folder, 'workspace-folder');
  const css = await read('src/47-workspace-icon.css');
  assert.match(css, /\[data-islands-part~="workspace-folder"\]/u);
  assert.doesNotMatch(css, /\.JoiKIa_/u);
  const controller = await read('src/host/workspace-icons.js');
  assert.match(controller, /\[data-islands-part~="workspace-folder"\]/u);
  assert.doesNotMatch(controller, /querySelector\(\s*['"`]\./u);
});

test('the workspace context menu contributes the picker beside rename', async () => {
  const source = await read('src/client.template.js');
  assert.match(source, /id: 'islands\.workspaceIcon',\s*target: 'workspace',\s*order: 150/u);
  assert.match(source, /key: 'islands\.workspaceIcon'/u);
  assert.match(source, /copy\.changeWorkspaceIcon/u);
  assert.match(source, /openWorkspaceIconDialog\(workspaceId, displayTitle\)/u);
});

test('every workspace defaults to the one folder glyph', () => {
  assert.equal(DEFAULT_WORKSPACE_ICON, 'folder');
  assert.ok(LUCIDE_BY_NAME.has(DEFAULT_WORKSPACE_ICON));

  const items = [
    { workspaceId: 'default' },
    { workspaceId: 'existing' },
  ];

  // First ready list on a fresh install: seed every workspace with folder.
  const first = workspaceIconDefaults(items, null, () => false);
  assert.deepEqual(first.assignments, [
    { workspaceId: 'default', icon: 'folder' },
    { workspaceId: 'existing', icon: 'folder' },
  ]);
  assert.deepEqual(first.seen.sort(), ['default', 'existing']);

  // Later frames seed only ids the plugin has never seen; the first-use
  // Workspace is not special-cased, so it keeps its stored choice.
  const second = workspaceIconDefaults(
    [...items, { workspaceId: 'new' }],
    first.seen,
    (id) => id === 'default',
  );
  assert.deepEqual(second.assignments, [{ workspaceId: 'new', icon: 'folder' }]);

  // An explicit choice wins.
  assert.deepEqual(
    workspaceIconDefaults(items, first.seen, (id) => id === 'default' || id === 'existing').assignments,
    [],
  );

  // A seen row without a choice is never re-seeded after "restore default".
  assert.deepEqual(
    workspaceIconDefaults([{ workspaceId: 'existing' }], ['existing'], () => false).assignments,
    [],
  );

  // Removed ids stay in the seen set, so a transient re-add is not re-seeded.
  assert.deepEqual(workspaceIconDefaults([], ['gone'], () => false).seen, ['gone']);
  assert.ok(WORKSPACE_ICON_SEEN_KEY.endsWith(':workspace-icons-seen'));
});

test('the skin installs the automatic defaults with the Workspace list', async () => {
  const source = await read('src/client.template.js');
  assert.match(source, /installWorkspaceIconDefaults\(scope\.workspaces\.list\)/u);
  assert.match(source, /DEFAULT_WORKSPACE_ICON/u);
  assert.doesNotMatch(source, /isDefaultWorkspacePath/u);
});

test('both locales carry the picker copy', async () => {
  const source = await read('src/client.template.js');
  for (const text of [
    '更改图标…', '工作区图标', '图标来自Lucide', '打开 dsh-islands-ui-next 设置',
    '搜索图标…', '没有匹配的图标', '恢复默认', '保存',
    '统一工作区图标', '全部改为 folder', '确认修改', '已更新 {count} 个工作区', '没有找到工作区',
    '基础设置', '输入设置', '图标设置',
  ]) {
    assert.ok(source.includes(text), text);
  }
  for (const text of [
    'Change icon…', 'Workspace icon', 'Icons from Lucide', 'Open dsh-islands-ui-next settings',
    'Search icons…', 'No matching icons', 'Reset to default', 'Save',
    'Set all workspace icons', 'Set all to folder', 'Change all', 'Updated {count} workspaces',
    'No workspaces found', 'Basic settings', 'Input settings', 'Icon settings',
  ]) {
    assert.ok(source.includes(text), text);
  }
});

test('the settings page layers the master switch and three groups', async () => {
  const source = await read('src/client.template.js');
  const master = source.indexOf("className: 'isl-settingsMaster'");
  const basic = source.indexOf('copy.settingsGroupBasic');
  const accent = source.indexOf('copy.accent');
  const model = source.indexOf('copy.modelOverride');
  const input = source.indexOf('copy.settingsGroupInput');
  const smooth = source.indexOf('copy.smoothCaret');
  const icons = source.indexOf('copy.settingsGroupIcons');
  const bulk = source.indexOf('copy.workspaceIconsBulkTitle');
  assert.notEqual(master, -1);
  assert.ok(master < basic, 'the master switch sits above the groups');
  assert.ok(basic < accent && accent < model, 'basics contain accent and model override');
  assert.ok(model < input && input < smooth, 'input group contains the smooth caret');
  assert.ok(smooth < icons && icons < bulk, 'icon group contains the bulk action');
  // Group headings are the title alone: no subtitle row, and no CSS for one.
  assert.doesNotMatch(source, /isl-settingsGroupDesc/u);
  const css = await read('src/50-components.css');
  assert.match(css, /\.isl-settingsMaster\s*\{/u);
  assert.match(css, /\.isl-settingsGroupTitle::before/u);
  assert.doesNotMatch(css, /\.isl-settingsGroupDesc/u);
});

test('the settings page offers a confirmed bulk change to folder', async () => {
  const source = await read('src/client.template.js');
  assert.match(source, /function BulkWorkspaceIconsAction/u);
  assert.match(source, /function applyDefaultIconsToAllWorkspaces/u);
  assert.match(source, /applyWorkspaceIcon\(item\.workspaceId, DEFAULT_WORKSPACE_ICON\)/u);
  assert.match(source, /className: 'isl-bulkIconsBtn'/u);
  assert.match(source, /className: 'isl-bulkIconsPop'/u);
  assert.match(source, /role: 'dialog'/u);
  assert.match(source, /copy\.workspaceIconsBulkConfirmTitle/u);
  assert.doesNotMatch(source, /window\.confirm\(/u);

  // Danger sits on the left as a ghost button; the safe cancel takes the
  // primary (right-hand) corner and the initial focus.
  const confirmAt = source.indexOf("className: 'isl-bulkIconsPopConfirm'");
  const cancelAt = source.indexOf("className: 'isl-bulkIconsPopCancel'");
  assert.notEqual(confirmAt, -1);
  assert.notEqual(cancelAt, -1);
  assert.ok(confirmAt < cancelAt, 'danger precedes cancel in the action row');
  assert.match(source, /cancelRef\.current\?\.focus\(\)/u);

  const css = await read('src/47-workspace-icon.css');
  const start = css.lastIndexOf('.isl-bulkIconsPopConfirm {');
  assert.notEqual(start, -1);
  const rule = css.slice(start, css.indexOf('}', start));
  assert.match(rule, /--dsw-alias-state-error-primary/u, 'the confirm button is danger-toned');
  assert.match(rule, /background: transparent/u, 'the danger button is ghost, not solid');
});

test('the package badge opens the Islands UI settings section', async () => {
  const source = await read('src/client.template.js');
  assert.match(source, /className: 'isl-wsIconBrand'/u);
  assert.match(source, /'dsh-islands-ui-next'/u);
  assert.match(source, /closeWorkspaceIconDialog\(\);\s*openSettings\(\{ section: 'Islands UI' \}\)/u);
});

test('the stylesheet hides the native folder only while the row is marked', async () => {
  const css = await read('src/47-workspace-icon.css');
  assert.match(css, /\[data-islands-workspace-icon-glyph\]/u);
  assert.match(css, /svg:not\(\[data-islands-workspace-icon-glyph\]\)/u);
  assert.ok(css.includes(WORKSPACE_ICON_GLYPH_ATTR));
  assert.ok(css.includes(WORKSPACE_ICON_ATTR));
  assert.ok(WORKSPACE_ICON_STORAGE_KEY.endsWith(':workspace-icons'));
});
