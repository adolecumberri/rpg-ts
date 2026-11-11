// Backwards-compatible damage facade: component/layer builders plus the
// basic-attack application. The implementations live in the leaf-facing
// layers.ts and basicAttack.ts modules so this file does not close a
// cycle back into the general resolver.
export { attackComponentsOf, defenceLayersOf } from './layers';
export { applyDamageResult, resolveBasicAttack } from './basicAttack';
