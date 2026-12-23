import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Single-pass Hardware DepthTexture Macro Bokeh DoF + Warm Toy-Photography Grade
// Reads from dedicated sceneRT (color + depthTexture) and writes to depthless composer RT
// -> ZERO feedback loops, ZERO scene.overrideMaterial, ZERO even/odd buffer flicker!
const MacroDofGradeShader = {
  uniforms: {
    tSceneColor: { value: null },
    tDepth: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 800) },
    uCameraNear: { value: 0.08 },
    uCameraFar: { value: 260.0 },
    uFocus: { value: 6.1 },
    uFocusRange: { value: 3.0 },
    uMaxBlur: { value: 3.2 },
    uDofAmount: { value: 1.0 },
    uWarmth: { value: 0.05 },
    uVignette: { value: 0.16 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>

    uniform sampler2D tSceneColor;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform float uFocus;
    uniform float uFocusRange;
    uniform float uMaxBlur;
    uniform float uDofAmount;
    uniform float uWarmth;
    uniform float uVignette;

    varying vec2 vUv;

    float readLinearDepth(vec2 uv) {
      float fragCoordZ = texture2D(tDepth, uv).x;
      float viewZ = perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);
      return -viewZ;
    }

    void main() {
      vec4 baseTex = texture2D(tSceneColor, vUv);
      vec3 col = baseTex.rgb;

      if (uDofAmount > 0.01) {
        float depth = readLinearDepth(vUv);
        // Tack-sharp focus band on the 4 foreground plush dolls; creamy soft blur on distant pool/resort
        float distFromFocus = max(0.0, abs(depth - uFocus) - uFocusRange * 0.5);
        float coc = clamp(distFromFocus / 12.0, 0.0, 1.0) * uDofAmount;
        float radius = coc * uMaxBlur;

        if (radius > 0.25) {
          vec2 texel = radius / max(uResolution, vec2(1.0));
          vec3 acc = col * 0.22;
          float totalW = 0.22;

          vec2 dirs[8];
          dirs[0] = vec2( 1.0,  0.0);
          dirs[1] = vec2(-1.0,  0.0);
          dirs[2] = vec2( 0.0,  1.0);
          dirs[3] = vec2( 0.0, -1.0);
          dirs[4] = vec2( 0.707,  0.707);
          dirs[5] = vec2(-0.707,  0.707);
          dirs[6] = vec2( 0.707, -0.707);
          dirs[7] = vec2(-0.707, -0.707);

          for (int i = 0; i < 8; i++) {
            vec2 sampleUv = clamp(vUv + dirs[i] * texel, vec2(0.002), vec2(0.998));
            float sDepth = readLinearDepth(sampleUv);
            float w = sDepth + 0.6 >= depth ? 0.0975 : 0.025;
            acc += texture2D(tSceneColor, sampleUv).rgb * w;
            totalW += w;
          }
          col = acc / totalW;
        }
      }

      // Subtle sunlit golden warmth
      col.r *= 1.0 + uWarmth * 0.4;
      col.g *= 1.0 + uWarmth * 0.12;
      col.b *= 1.0 - uWarmth * 0.16;

      // Soft warm lens vignette
      vec2 dist = vUv - 0.5;
      float vig = smoothstep(0.95, 0.34, length(dist));
      col *= mix(1.0 - uVignette, 1.0, vig);

      // Strict non-negative clamp before Bloom/OutputPass
      col = clamp(col, vec3(0.0), vec3(6.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFXPipeline {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    const pr = renderer.getPixelRatio();
    const bw = Math.max(1, Math.floor(window.innerWidth * pr));
    const bh = Math.max(1, Math.floor(window.innerHeight * pr));

    // Dedicated scene render target with hardware DepthTexture (written once, read once -> ZERO feedback loop!)
    this.depthTexture = new THREE.DepthTexture(bw, bh, THREE.UnsignedIntType);
    this.sceneRT = new THREE.WebGLRenderTarget(bw, bh, {
      type: THREE.HalfFloatType,
      depthBuffer: true,
      depthTexture: this.depthTexture,
    });

    // Separate depthless composer ping-pong target
    const postRT = new THREE.WebGLRenderTarget(bw, bh, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });

    this.composer = new EffectComposer(renderer, postRT);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(window.innerWidth, window.innerHeight);

    // Pass 1: Macro DoF + Warm Grade (samples sceneRT color + depthTexture)
    this.dofGradePass = new ShaderPass(MacroDofGradeShader);
    this.dofGradePass.uniforms.tSceneColor.value = this.sceneRT.texture;
    this.dofGradePass.uniforms.tDepth.value = this.depthTexture;
    this.dofGradePass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    this.dofGradePass.uniforms.uCameraNear.value = camera.near;
    this.dofGradePass.uniforms.uCameraFar.value = camera.far;
    this.composer.addPass(this.dofGradePass);

    // Pass 2: High-threshold sunlit Bloom (only bright glowing flames/highlights bloom)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.16,
      0.42,
      1.25
    );
    this.composer.addPass(this.bloomPass);

    // Pass 3: ACES Filmic tone mapping + sRGB output
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.userDofEnabled = true;
    this.userBloomEnabled = true;
    this.mode = 'MENU';
  }

  setMode(mode) {
    this.mode = mode;
    this._syncUniforms();
  }

  _syncUniforms() {
    const dofOn = this.userDofEnabled && this.mode === 'MENU';
    this.dofGradePass.uniforms.uDofAmount.value = dofOn ? 1.0 : 0.0;
    this.dofGradePass.uniforms.uVignette.value = this.mode === 'MENU' ? 0.16 : 0.1;
    this.bloomPass.enabled = this.userBloomEnabled;
    this.bloomPass.strength = this.mode === 'MENU' ? 0.16 : 0.12;
  }

  setLobbyFocus(distance) {
    this.dofGradePass.uniforms.uFocus.value = distance;
  }

  setBloomEnabled(enabled) {
    this.userBloomEnabled = enabled;
    this._syncUniforms();
  }

  setDofEnabled(enabled) {
    this.userDofEnabled = enabled;
    this._syncUniforms();
  }

  resize(w, h) {
    const pr = this.renderer.getPixelRatio();
    const bw = Math.max(1, Math.floor(w * pr));
    const bh = Math.max(1, Math.floor(h * pr));
    this.sceneRT.setSize(bw, bh);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.dofGradePass.uniforms.uResolution.value.set(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  render() {
    // Fast direct render when user disabled PostFX
    if (!this.userBloomEnabled && !this.userDofEnabled) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // 1. Render scene cleanly into dedicated sceneRT (color + hardware depth)
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);

    // 2. Run zero-feedback DoF/Grade -> Bloom -> ACES OutputPass to screen
    this.composer.render();
  }

  dispose() {
    this.sceneRT.dispose();
    this.depthTexture.dispose();
    this.composer.dispose();
  }
}
