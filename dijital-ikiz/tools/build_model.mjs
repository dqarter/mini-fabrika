/**
 * 3D Builds dışa aktarımını ("--built" JSON) ikizin okuduğu tek GLB dosyasına çevirir.
 *
 *   node tools/build_model.mjs <built.json>   →  public/models/maket.glb
 *
 * Kaynak model: mm, Z yukarı, bant ekseni Y = 0, zemin Y [-60, 340].
 * Sahne: cm, Y yukarı. Dönüşüm saf dönme + ötelemedir (ayna yok), bu yüzden parçalar gerçek
 * basılan yönündedir: (X, Y, Z) mm → (X/10, Z/10, 14 - Y/10) cm.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MM_PER_CM = 10;
const BELT_AXIS_SCENE_Z = 14;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/models/maket.glb');

// Ürünleri ve dönen oda fanını ikiz kendisi çizer.
const SKIP = /^(kup_|fan$)/;

// Hareketli parçalar ayrı düğüm olur; ilk eşleşen kural geçerlidir.
const GROUPS = [
  [/^kol\.(kol_tabla_dislisi|kol_govde|omuz_servo|dirsek_servo)$/, 'arm_yaw'],
  [/^kol\.kol_servo_dislisi$/, 'arm_servo_gear'],
  [/^kol\.kol_ana$/, 'arm_main'],
  [/^kol\.kol_surus$/, 'arm_drive'],
  [/^kol\.kol_bag135$/, 'arm_link135'],
  [/^kol\.kol_bag135_acili$/, 'arm_link135_angled'],
  [/^kol\.kol_yatay$/, 'arm_forearm'],
  [/^kol\.kol_ucgen$/, 'arm_triangle'],
  [/^kol\.kol_bag147$/, 'arm_link147'],
  [/^kol\.(kol_on_ucgen|tutucu_taban|tutucu_servo)$/, 'arm_hand'],
  [/^kol\.tutucu_parmak_sag$/, 'finger_right'],
  [/^kol\.(tutucu_parmak_sol|tutucu_disli)$/, 'finger_left'],
  [/^kol\.tutucu_disli_surucu$/, 'finger_drive'],
  [/^kol\./, 'arm_base'],
  [/^makara_gergi$/, 'roller_idle'],
  [/^makara_surucu$/, 'roller_drive'],
  [/^(yatak_|bant$|bant_yatagi$|gergi_)/, 'conveyor'],
  [/^bant_motoru$/, 'belt_motor'],
  [/^itici_kol$/, 'pusher_lever'],
  [/^itici_/, 'pusher_post'],
  [/^(kamera_direk|webcam)/, 'webcam'],
  [/^(ir_ayak|istasyon_ir)$/, 'station_ir'],
  [/^cep_ir$/, 'pocket_ir'],
  [/^alma_cebi$/, 'pickup_pocket'],
  [/^saglam_haznesi$/, 'good_bin'],
  [/^bozuk_kutusu$/, 'reject_box'],
  [/^(guc_kaynagi|kosebent)/, 'power_supply'],
  [/^oda_kapisi$/, 'room_door'],
  [/^led$/, 'room_led'],
  [/^(oda_kapagi|oled|buzzer)$/, 'room_lid'],
  [/^(oda_kutusu|esp32|l298n|ina219|adxl345|klemens|dht22|sigorta|ana_anahtar|ara_parca)/, 'room_box'],
  [/^(zemin|ayak|vida)/, 'board'],
];

const METAL = /steel|brass|aluminum/i;
const ROUGH = { Plywood: 0.85, MDF: 0.9, 'Butyl rubber': 0.95, FR4: 0.5, Epoxy: 0.3 };

const src = process.argv[2];
if (!src) {
  console.error('Kullanım: node tools/build_model.mjs <built.json>');
  process.exit(1);
}
const built = JSON.parse(fs.readFileSync(src, 'utf8'));

const decode = (s, Type) => {
  const b = Buffer.from(s, 'base64');
  return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const toScene = ([x, y, z]) => [x / MM_PER_CM, z / MM_PER_CM, BELT_AXIS_SCENE_Z - y / MM_PER_CM];
const dirToScene = ([x, y, z]) => [x, z, -y];

// 1. Gövdeleri dünya eksenine taşı, grup + malzemeye göre birleştir
const nodes = new Map();
for (const body of built.bodies) {
  const id = body.id.replace(/^main\.asm#/, '');
  if (SKIP.test(id)) continue;
  const rule = GROUPS.find(([re]) => re.test(id));
  if (!rule) throw new Error(`Grubu olmayan parça: ${id}`);
  const key = `${rule[1]}|${body.color}|${body.material}`;
  if (!nodes.has(key)) {
    nodes.set(key, { group: rule[1], color: body.color, material: body.material, pos: [], nor: [], idx: [] });
  }
  const out = nodes.get(key);
  const shape = built.shapes[body.shape];
  const p = decode(shape.positions, Float32Array);
  const n = decode(shape.normals, Float32Array);
  const ix = decode(shape.indices, Uint32Array);
  const m = body.matrix; // sütun öncelikli
  const base = out.pos.length / 3;
  for (let i = 0; i < p.length; i += 3) {
    const row = (v, k, w) => m[k] * v[i] + m[4 + k] * v[i + 1] + m[8 + k] * v[i + 2] + m[12 + k] * w;
    out.pos.push(...toScene([row(p, 0, 1), row(p, 1, 1), row(p, 2, 1)]));
    out.nor.push(...dirToScene([row(n, 0, 0), row(n, 1, 0), row(n, 2, 0)]));
  }
  for (const v of ix) out.idx.push(base + v);
}

// 2. Eklem eksenleri (sahne ekseninde) ve dışa aktarım anındaki açıları
const joints = Object.fromEntries(
  built.joints.map((j) => [
    j.name.replace(/^kol\./, ''),
    { value: j.value, limits: j.limits, point: toScene(j.axis[0]), axis: dirToScene(j.axis[1]) },
  ]),
);

// 3. GLB (KHR_mesh_quantization: konum int16, normal int8)
const chunks = [];
let offset = 0;
const gltf = {
  asset: { version: '2.0', generator: 'fabrika build_model.mjs' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0,
  scenes: [{ nodes: [], extras: { joints } }],
  nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [],
};
function addView(typed, target, byteStride) {
  const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const pad = (4 - (b.length % 4)) % 4;
  gltf.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: b.length, target, ...(byteStride && { byteStride }) });
  chunks.push(b, Buffer.alloc(pad));
  offset += b.length + pad;
  return gltf.bufferViews.length - 1;
}

let triangles = 0;
for (const node of nodes.values()) {
  const count = node.pos.length / 3;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  node.pos.forEach((v, i) => {
    lo[i % 3] = Math.min(lo[i % 3], v);
    hi[i % 3] = Math.max(hi[i % 3], v);
  });
  const center = lo.map((v, k) => (v + hi[k]) / 2);
  const half = Math.max(...lo.map((v, k) => (hi[k] - v) / 2));

  const qp = new Int16Array(count * 4);
  const qn = new Int8Array(count * 4);
  const min = [32767, 32767, 32767];
  const max = [-32767, -32767, -32767];
  for (let i = 0; i < count; i += 1) {
    const len = Math.hypot(node.nor[i * 3], node.nor[i * 3 + 1], node.nor[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k += 1) {
      const q = Math.round(((node.pos[i * 3 + k] - center[k]) / half) * 32767);
      qp[i * 4 + k] = q;
      min[k] = Math.min(min[k], q);
      max[k] = Math.max(max[k], q);
      qn[i * 4 + k] = Math.round((node.nor[i * 3 + k] / len) * 127);
    }
  }
  const wide = count > 65535;
  const ix = wide ? new Uint32Array(node.idx) : new Uint16Array(node.idx);
  triangles += ix.length / 3;

  const acc = gltf.accessors.length;
  gltf.accessors.push(
    { bufferView: addView(qp, 34962, 8), componentType: 5122, normalized: true, count, type: 'VEC3', min, max },
    { bufferView: addView(qn, 34962, 4), componentType: 5120, normalized: true, count, type: 'VEC3' },
    { bufferView: addView(ix, 34963), componentType: wide ? 5125 : 5123, count: ix.length, type: 'SCALAR' },
  );
  const srgb = [1, 3, 5].map((i) => parseInt(node.color.slice(i, i + 2), 16) / 255);
  const linear = srgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const metal = METAL.test(node.material);
  gltf.materials.push({
    name: `${node.material} ${node.color}`,
    pbrMetallicRoughness: {
      baseColorFactor: [...linear, 1],
      metallicFactor: metal ? 0.6 : 0,
      roughnessFactor: metal ? 0.42 : ROUGH[node.material] ?? 0.6,
    },
  });
  gltf.meshes.push({
    name: node.group,
    primitives: [{ attributes: { POSITION: acc, NORMAL: acc + 1 }, indices: acc + 2, material: gltf.materials.length - 1 }],
  });
  gltf.nodes.push({
    name: `${node.group}__${gltf.nodes.length}`,
    mesh: gltf.meshes.length - 1,
    translation: center,
    scale: [half, half, half],
    extras: { group: node.group },
  });
  gltf.scenes[0].nodes.push(gltf.nodes.length - 1);
}

gltf.buffers = [{ byteLength: offset }];
const json = Buffer.from(JSON.stringify(gltf));
const jsonPad = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const head = (len, type) => {
  const b = Buffer.alloc(8);
  b.writeUInt32LE(len, 0);
  b.writeUInt32LE(type, 4);
  return b;
};
const top = Buffer.alloc(12);
top.write('glTF', 0);
top.writeUInt32LE(2, 4);
top.writeUInt32LE(12 + 16 + jsonPad.length + bin.length, 8);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, Buffer.concat([top, head(jsonPad.length, 0x4e4f534a), jsonPad, head(bin.length, 0x004e4942), bin]));
console.log(`${OUT}\n${gltf.nodes.length} düğüm, ${triangles} üçgen, ${(fs.statSync(OUT).size / 1e6).toFixed(2)} MB`);
