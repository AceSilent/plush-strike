import { instantiateModel, type Scene, type SceneGraph } from '../.echo/sdk.ts';
import manifest from '../.echo/native/assets/manifest.json';

// A quick preview may still point at a pre-masonry asset pack. Render its
// original primitives until both the mesh and its list of replacement IDs exist.
type Packed = { arena?: Record<string,string>; arenaIds?: Record<string,number[]>; villageWidth?: number };
const pack: Packed = manifest as Packed;
const names = ['courtyard', 'manor', 'street', 'village', 'harbor'];
export const arenaModels = names.flatMap(name => {
  const asset = pack.arena?.[name];
  return asset && pack.arenaIds?.[name]?.length ? [asset] : [];
});

export function nativeArena(scene: Scene, graph: SceneGraph, stage: number, villageWidth=54) {
  if(stage===3&&(pack.villageWidth??36)!==villageWidth)return;
  const name = names[stage]!;
  const asset = pack.arena?.[name], ids = pack.arenaIds?.[name];
  if (!asset || !ids?.length) return;
  const model = scene.model(asset);
  if (!model) throw new Error('Missing native arena ' + asset);
  instantiateModel(graph, asset, model);
  const baked = new Set(ids);
  return (id: number) => baked.has(id);
}
