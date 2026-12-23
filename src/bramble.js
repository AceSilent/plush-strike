import { studio } from './atelier.js';
import { portrait } from './portraits.js';

// Bramble: an orchard guardian with a thorny carapace and a brass diver's harness.
export function bramble(rig, track) {
  const { fabric, metal, leather, glass, group, ball, loft, band, cord, disc, body, head } = studio(rig, track);
  const green = fabric(0x89b749, 0.02),
    pistachio = fabric(0xb8d666, 0.017),
    pine = fabric(0x417847, 0.014);
  const bark = leather(0x603d36),
    canvas = fabric(0x32424c, 0.009);
  const rim = metal(0x566776),
    copper = metal(0xe79244),
    ink = 0x23303b,
    ring = 0x14212b;
  const bright = glass(0x99fff2, .85),
    core = glass(0x1ed8b6, .47),
    citrine = glass(0xffe859, .62);
  function port(p, x, y, z, r, turn = 0) {
    const socket = group(p, x, y, z);
    socket.rotation.y = turn;
    disc(socket, ring, 0, 0, 0, r, 0.075, 1, 20);
    disc(socket, rim, 0, 0, 0.04, r * 0.93, 0.043, 1, 20);
    disc(socket, copper, 0, 0, 0.066, r * 0.77, 0.02, 1, 20);
    disc(socket, ink, 0, 0, 0.078, r * 0.67, 0.016, 1, 20);
    ball(socket, core, 0, 0, 0.089, r * 0.54, r * 0.54, 0.027, 0, 18, 10);
    ball(socket, bright, 0, 0, 0.108, r * 0.4, r * 0.4, 0.013);
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 2;
      disc(socket, ring, r * 0.846 * Math.sin(a), r * 0.846 * Math.cos(a), 0.065, 0.009, 0.01, 1, 7);
    }
    return socket;
  }
  function thorn(p, x, y, z, r, h, angle, tilt) {
    const root = group(p, x, y, z, angle);
    root.rotation.x = tilt;
    band(root, ink, 0.01, r * 1.28, r * 1.28, 0.087);
    band(root, copper, 0.05, r * 1.18, r * 1.18, 0.023);
    loft(
      root,
      pistachio,
      [
        [0.04, r, r],
        [h * 0.46, r * 0.84, r * 0.84],
        [h * 0.76, r * 0.49, r * 0.49, 0.012],
        [h, 0.006, 0.006, 0.024],
      ],
      12,
    );
    band(root, pine, 0.075, r, r, 0.017);
  }
  head.position.set(0, 1.252, 0.106);
  loft(
    head,
    fabric(0xffffff, 0.02, portrait(true)),
    [
      [-0.372, 0.004, 0.004],
      [-0.351, 0.174, 0.165],
      [-0.304, 0.311, 0.272],
      [-0.228, 0.407, 0.347],
      [-0.13, 0.462, 0.389],
      [0, 0.482, 0.41],
      [0.114, 0.461, 0.398],
      [0.216, 0.408, 0.349],
      [0.295, 0.321, 0.271],
      [0.36, 0.209, 0.178],
      [0.389, 0.004, 0.004],
    ],
    44,
    null,
    0.95,
    0.39,
  );
  for (const s of [-1, 1]) {
    const eye = group(head, s * 0.201, 0.014, 0.382, s * 0.07);
    eye.rotation.y = s * 0.366;
    // A dark embroidered surround makes the amber glass eyes readable in sun.
    ball(eye, fabric(0x315730, 0.006), 0, 0, -0.01, 0.108, 0.106, 0.033, 0, 18, 10);
    ball(eye, ring, 0, 0, 0.006, 0.093, 0.094, 0.033, 0, 20, 12);
    ball(eye, 0xff9916, 0, 0, 0.023, 0.074, 0.075, 0.03, 0, 20, 12);
    ball(eye, citrine, 0, 0, 0.037, 0.063, 0.063, 0.022, 0, 20, 12);
    ball(eye, 0xfffee2, -0.019, 0.017, 0.058, 0.016, 0.018, 0.006);
    cord(
      head,
      fabric(0x284532, 0.009),
      [
        [s * 0.097, 0.123, 0.389],
        [s * 0.168, 0.15, 0.36],
        [s * 0.235, 0.159, 0.325],
        [s * 0.27, 0.149, 0.306],
      ],
      0.022,
    );
    ball(head, green, s * 0.447, -0.034, 0.018, 0.085, 0.094, 0.073);
    ball(head, pine, s * 0.48, -0.03, 0.065, 0.041, 0.05, 0.031);
    disc(head, copper, s * 0.481, -0.099, 0.076, 0.026);
    // Leaf-shaped head markings follow the curve of the scalp.
    for (const [x, y, z, r] of [
      [0.326, 0.181, 0.227, 0.026],
      [0.36, 0.136, 0.225, 0.015],
      [0.288, 0.22, 0.22, 0.015],
    ]) {
      ball(head, pine, s * x, y, z, r, r, 0.018, 0, 8, 5);
    }
  }
  const shoot = group(head, 0.037, 0.368, -0.051, -0.12);
  ball(shoot, pine, -0.052, 0.046, 0, 0.088, 0.036, 0.045, -0.49);
  ball(shoot, green, 0.054, 0.061, 0, 0.106, 0.044, 0.064, 0.62);
  cord(
    shoot,
    pistachio,
    [
      [0, 0, 0.03],
      [0.048, 0.06, 0.062],
      [0.096, 0.09, 0.049],
    ],
    0.008,
    5,
  );
  // Heavy, deep-set torso, smaller pelvis and a soft inset belly.
  loft(
    body,
    green,
    [
      [0.274, 0.216, 0.213],
      [0.357, 0.39, 0.324],
      [0.501, 0.489, 0.39],
      [0.67, 0.522, 0.428],
      [0.792, 0.528, 0.394],
      [0.947, 0.492, 0.351],
      [1.041, 0.344, 0.268],
      [1.097, 0.054, 0.049],
    ],
    28,
  );
  ball(body, pistachio, 0, 0.661, 0.234, 0.383, 0.335, 0.218, 0, 24, 15);
  band(body, canvas, 0.338, 0.407, 0.342, 0.161);
  band(body, bark, 0.409, 0.458, 0.378, 0.105);
  for (const h of [0.374, 0.447]) band(body, ink, h, 0.466, 0.381, 0.017);
  disc(body, copper, 0, 0.416, 0.409, 0.112, 0.063, 0.67, 8);
  disc(body, ink, 0, 0.416, 0.446, 0.084, 0.02, 0.62, 8);
  for (let j = -1; j <= 1; j++) ball(body, bright, j * 0.031, 0.415, 0.458, 0.008, 0.023, 0.006, -0.25, 6, 4);
  port(body, 0, 0.716, 0.435, 0.156);
  for (const s of [-1, 1]) {
    const pauldron = group(body, s * 0.469, 0.954, -0.132, -s * 0.36);
    ball(pauldron, pine, 0, 0, 0, 0.267, 0.236, 0.316, 0, 16, 10);
    thorn(pauldron, -s * 0.053, 0.169, -0.072, 0.099, 0.39, -s * 0.043, -0.19);
    thorn(pauldron, s * 0.126, 0.103, 0.017, 0.094, 0.32, -s * 0.62, 0.02);
    const strap = [
      [s * 0.079, 0.733, 0.461],
      [s * 0.262, 0.748, 0.407],
      [s * 0.379, 0.824, 0.28],
      [s * 0.422, 0.956, 0.156],
      [s * 0.408, 1.044, -0.006],
      [s * 0.35, 1.033, -0.23],
      [s * 0.282, 0.893, -0.381],
      [s * 0.197, 0.468, -0.352],
    ];
    cord(body, bark, strap, 0.055, 24, 8);
    cord(
      body,
      copper,
      strap.map(([x, y, z]) => [x, y + 0.026, z + 0.045]),
      0.007,
      20,
    );
    for (const y of [0.583, 0.651])
      cord(
        body,
        ink,
        [
          [s * 0.025, y + 0.031, 0.463],
          [s * 0.132, y, 0.458],
          [s * 0.276, y - 0.027, 0.398],
          [s * 0.394, y - 0.077, 0.263],
          [s * 0.447, y - 0.076, 0.151],
        ],
        0.019,
        12,
      );
    for (const j of [0, 1]) disc(body, copper, s * (0.202 + 0.063 * j), 0.748 + j * 0.015, 0.49 - j * 0.024, 0.015);
  }
  band(body, ink, 0.822, 0.31, 0.153, 0.762, -0.399, 0, 16, null, 0.63);
  for (const s of [-1, 1]) {
    const tank = group(body, s * 0.158, 0.829, -0.508);
    ball(tank, rim, 0, 0, 0, 0.147, 0.424, 0.138);
    band(tank, core, 0, 0.145, 0.14, 0.436);
    for (const j of [-1, 1]) {
      band(tank, ink, j * 0.23, 0.156, 0.151, 0.096);
      band(tank, copper, j * 0.185, 0.159, 0.154, 0.026);
      band(tank, rim, j * 0.137, 0.152, 0.145, 0.014);
    }
    band(tank, ink, 0.374, 0.09, 0.09, 0.115);
    cord(
      body,
      ink,
      [
        [s * 0.158, 1.24, -0.514],
        [s * 0.272, 1.333, -0.487],
        [s * 0.38, 1.24, -0.382],
        [s * 0.467, 0.959, -0.266],
      ],
      0.048,
      16,
      8,
    );
  }
  port(body, 0, 0.798, -0.627, 0.114, Math.PI);
  for (const s of [-1, 1]) {
    const arm = s < 0 ? rig.leftArm : rig.rightArm,
      leg = s < 0 ? rig.leftLeg : rig.rightLeg;
    arm.position.set(s * 0.523, 0.886, 0.01);
    leg.position.set(s * 0.207, 0.361, 0);
    const a = group(arm, 0, 0, 0, s * 0.15);
    a.rotation.x = -0.39;
    loft(
      a,
      green,
      [
        [-0.448, 0.161, 0.165],
        [-0.289, 0.203, 0.207],
        [-0.19, 0.193, 0.198],
        [-0.094, 0.224, 0.231],
        [0.016, 0.215, 0.226],
        [0.116, 0.145, 0.163],
        [0.16, 0.024, 0.022],
      ],
      22,
    );
    port(a, s * 0.088, -0.042, 0.187, 0.104, s * 0.418);
    band(a, ink, -0.321, 0.237, 0.237, 0.222);
    band(a, rim, -0.316, 0.244, 0.244, 0.134);
    for (const j of [1, -1]) {
      band(a, copper, -0.32 + j * 0.089, 0.243, 0.243, 0.027);
      band(a, core, -0.32 + j * 0.053, 0.246, 0.246, 0.012);
    }
    port(a, s * 0.124, -0.32, 0.193, 0.099, s * 0.657);
    ball(a, green, 0, -0.496, 0.009, 0.201, 0.183, 0.195, 0, 14, 10);
    for (let j = -1; j <= 1; j++) {
      ball(a, pistachio, j * 0.099, -0.511, 0.128, 0.074, 0.113, 0.089, 0, 10, 8);
      ball(a, 0xefe4b3, j * 0.099, -0.545, 0.208, 0.042, 0.041, 0.019);
    }
    ball(a, green, -s * 0.142, -0.46, 0.111, 0.087, 0.077, 0.113, -s * 0.52);
    const foot = group(leg);
    foot.rotation.y = s * 0.172;
    ball(foot, canvas, 0, -0.083, 0, 0.193, 0.196, 0.206);
    band(foot, bark, -0.172, 0.196, 0.201, 0.059);
    band(foot, ink, -0.299, 0.194, 0.239, 0.098, 0.053, 0, 20, null, 0.75);
    band(foot, green, -0.223, 0.178, 0.18, 0.079, 0.028);
    for (let j = -1; j <= 1; j++) {
      ball(foot, green, j * 0.098, -0.261, 0.17, 0.078, 0.071, 0.106);
      ball(foot, 0xffe7ab, j * 0.098, -0.265, 0.257, 0.054, 0.04, 0.036);
    }
    ball(foot, ink, 0, -0.126, 0.177, 0.103, 0.087, 0.046);
    disc(foot, copper, 0, -0.126, 0.221, 0.052, 0.013, 0.89, 6);
  }
}
