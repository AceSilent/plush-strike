import * as THREE from 'three';

// Bake a rich procedural Sunlit Resort Courtyard HDRI environment map via PMREMGenerator!
// Gives metallic weapons, chrome wheelchair, goggles, pool water, and plush sheen realistic warm bounce reflections.
export function createResortEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Warm sky-to-courtyard gradient dome
  const skyGeo = new THREE.SphereGeometry(40, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 zenith = vec3(0.24, 0.56, 0.92);
        vec3 horizon = vec3(0.88, 0.74, 0.58);
        vec3 sandstone = vec3(0.62, 0.50, 0.38);
        vec3 poolBounce = vec3(0.16, 0.64, 0.74);

        vec3 col;
        if (y >= 0.0) {
          col = mix(horizon, zenith, pow(clamp(y, 0.0, 1.0), 0.55));
        } else {
          float poolMask = smoothstep(0.65, 0.15, length(vDir.xz));
          vec3 ground = mix(sandstone, poolBounce, poolMask * 0.65);
          col = mix(horizon * 0.8, ground, clamp(-y * 2.5, 0.0, 1.0));
        }

        // Focused golden sun orb for crisp metallic specular glints without washing out diffuse!
        vec3 sunDir = normalize(vec3(24.0, 38.0, 22.0));
        float sunDot = max(dot(vDir, sunDir), 0.0);
        col += vec3(3.2, 2.6, 1.8) * pow(sunDot, 72.0);
        col += vec3(0.35, 0.26, 0.16) * pow(sunDot, 8.0);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Subtle warm studio highlight bounce card for soft metal & goggle glints
  const keyCard = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 1.18, 0.95), side: THREE.DoubleSide })
  );
  keyCard.position.set(16, 18, 16);
  keyCard.lookAt(0, 0, 0);
  envScene.add(keyCard);

  const fillCard = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 0.78, 0.95), side: THREE.DoubleSide })
  );
  fillCard.position.set(-18, 10, -14);
  fillCard.lookAt(0, 0, 0);
  envScene.add(fillCard);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  skyGeo.dispose();
  skyMat.dispose();

  return rt;
}

// Soft radial warm ambient-occlusion contact shadow disc directly beneath plush dolls!
let _contactShadowTex = null;
function getContactShadowTexture() {
  if (_contactShadowTex) return _contactShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(38, 22, 12, 0.48)');
  grad.addColorStop(0.55, 'rgba(42, 26, 14, 0.22)');
  grad.addColorStop(1, 'rgba(42, 26, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  _contactShadowTex = new THREE.CanvasTexture(c);
  return _contactShadowTex;
}

export function createContactShadow(radius = 0.62) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.userData.noFur = true;
  mesh.raycast = () => {};
  return mesh;
}
