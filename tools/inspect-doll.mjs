// Inspect a local binary glTF before importing into the six-section UE host.
// No network access, external buffers, or changes to the source asset.
import { openSync, closeSync, readSync, fstatSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export function inspectDoll(file) {
  const fd = openSync(file, 'r');
  try {
    const size = fstatSync(fd).size;
    const header = Buffer.alloc(20);
    assert.equal(readSync(fd, header), 20, 'Incomplete glTF header');
    assert.equal(header.toString('ascii',0,4), 'glTF', 'Expected a GLB file');
    assert.equal(header.readUInt32LE(4), 2, 'Expected glTF 2.0');
    assert.equal(header.readUInt32LE(8), size, 'File incomplete');
    const bytes = header.readUInt32LE(12);
    assert.ok(bytes > 0 && bytes <= Math.min(size - 20, 16 * 1024 ** 2), 'Unexpected JSON length');
    assert.equal(header.toString('ascii',16,20), 'JSON');
    const json = Buffer.alloc(bytes);
    assert.equal(readSync(fd,json),bytes);
    const doc = JSON.parse(json.toString('utf8'));
    const sections = doc.meshes.flatMap(mesh => mesh.primitives.map(p => {
      const pos = doc.accessors[p.attributes.POSITION];
      const indices = p.indices == null ? pos.count : doc.accessors[p.indices].count;
      assert.equal(p.mode ?? 4, 4, 'Expected triangles');
      assert.ok(Number.isSafeInteger(indices) && indices > 0 && indices % 3 === 0);
      assert.ok(Number.isSafeInteger(pos.count) && pos.count > 0);
      return {
        mesh:mesh.name, vertices:pos.count, triangles:indices/3, material:p.material,
        attributes:Object.keys(p.attributes), min:pos.min, max:pos.max,
      };
    }));
    return {
      size, sections, triangles:sections.reduce((s,p)=>s+p.triangles,0),
      vertices:sections.reduce((s,p)=>s+p.vertices,0),
      textures: (doc.images ?? []).map(im => ({mime:im.mimeType,bytes:doc.bufferViews?.[im.bufferView]?.byteLength})),
      skins:doc.skins?.length ?? 0, animations:doc.animations?.length ?? 0,
      extensions:doc.extensionsRequired ?? [],
    };
  } finally {
    closeSync(fd);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  assert.ok(process.argv[2], 'Usage: node tools/inspect-doll.mjs file.glb');
  console.log(JSON.stringify(inspectDoll(process.argv[2]),null,2));
}
