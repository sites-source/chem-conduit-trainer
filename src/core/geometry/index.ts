/**
 * [3D BIM Dev] 幾何工廠公開出口（純 TS，禁止 React）。
 * `buildPartGeometry(spec)` 依 PartSpec.kind 分派；回傳的 pending 清單即 Inspector 的「待確認」徽章內容。
 */
export * from './types';
export * from './primitives';
export * from './materials';
export * from './conduit';
export * from './fittings';
export * from './boxes';
export * from './supports';
export * from './tray';
export * from './equipment';
export * from './scene';
export * from './partBuilders';
export * from './placed';
