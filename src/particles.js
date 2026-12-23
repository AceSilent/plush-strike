import * as THREE from 'three';
import { getCrateTexture } from './textures.js';

export class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.tracers = [];
    this.rings = [];
    this.grenades = [];
    this.supplyCrates = [];

    this.fluffGeo = new THREE.SphereGeometry(0.11, 7, 6);
    this.buttonGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8);
    this.grenadeGeo = new THREE.SphereGeometry(0.16, 10, 8);
  }

  // Signature Plush Cotton Burst when shooting zombies or scoring headshots!
  spawnCottonBurst(pos, count = 10, tintHex = 0xfff8ee, spread = 4.2, isHeadshot = false) {
    for (let i = 0; i < count; i++) {
      const isBtn = isHeadshot && i % 3 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: isBtn ? 0xfacc15 : i % 3 === 0 ? tintHex : 0xfffaf2,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(isBtn ? this.buttonGeo : this.fluffGeo, mat);
      mesh.position.copy(pos);
      const scale = isHeadshot ? 0.85 + Math.random() * 0.95 : 0.65 + Math.random() * 0.7;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * spread,
        1.8 + Math.random() * (spread * 0.85),
        (Math.random() - 0.5) * spread
      );

      this.particles.push({
        mesh,
        vel,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.85,
        gravity: 9.5,
        spin: new THREE.Vector3(Math.random() * 7, Math.random() * 7, Math.random() * 7),
      });
    }
  }

  spawnTracer(start, end, colorHex = 0xffe89e) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.065, maxLife: 0.065 });
  }

  spawnShockwave(pos, maxRadius = 6.5, colorHex = 0x38bdf8) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.65, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.15, pos.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0.42, maxLife: 0.42, maxRadius });
  }

  spawnGrenade(origin, velocity, onExplode) {
    const mesh = new THREE.Mesh(
      this.grenadeGeo,
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.6,
        roughness: 0.6,
      })
    );
    mesh.position.copy(origin);
    mesh.castShadow = true;
    this.scene.add(mesh);

    this.grenades.push({
      mesh,
      pos: origin.clone(),
      vel: velocity.clone(),
      fuse: 1.55,
      onExplode,
    });
  }

  spawnSupplyCrate(targetPos) {
    const group = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.05, 1.05),
      new THREE.MeshStandardMaterial({
        map: getCrateTexture('supply'),
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        roughness: 0.65,
      })
    );
    crate.castShadow = true;
    group.add(crate);

    // Cute glowing beacon beam so humans can spot supply crates across the map!
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.55, 14, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 7.0;
    group.add(beam);

    // Cute little pastel parachute while descending!
    const chute = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85, side: THREE.DoubleSide })
    );
    chute.position.y = 2.0;
    group.add(chute);

    const startY = targetPos.y + 14;
    group.position.set(targetPos.x, startY, targetPos.z);
    this.scene.add(group);

    const obj = {
      group,
      chute,
      pos: group.position,
      targetY: targetPos.y + 0.55,
      landed: false,
      age: 0,
      collected: false,
    };
    this.supplyCrates.push(obj);
    return obj;
  }

  clearAll() {
    for (const p of this.particles) this.scene.remove(p.mesh);
    for (const t of this.tracers) this.scene.remove(t.line);
    for (const r of this.rings) this.scene.remove(r.mesh);
    for (const g of this.grenades) this.scene.remove(g.mesh);
    for (const s of this.supplyCrates) this.scene.remove(s.group);
    this.particles = [];
    this.tracers = [];
    this.rings = [];
    this.grenades = [];
    this.supplyCrates = [];
  }

  update(dt) {
    // Cotton particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.vel.y *= -0.35;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.material.opacity = Math.min(1, p.life / (p.maxLife * 0.45));
    }

    // Bullet tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
        continue;
      }
      tr.line.material.opacity = tr.life / tr.maxLife;
    }

    // Shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const sc = 1 + prog * r.maxRadius;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - prog) * 0.85;
    }

    // Thrown cotton shock grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 20 * dt;
      g.pos.addScaledVector(g.vel, dt);
      if (g.pos.y < 0.16) {
        g.pos.y = 0.16;
        g.vel.y *= -0.46;
        g.vel.x *= 0.72;
        g.vel.z *= 0.72;
      }
      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;
      if (g.fuse <= 0) {
        const expPos = g.pos.clone();
        this.scene.remove(g.mesh);
        g.mesh.material.dispose();
        this.grenades.splice(i, 1);
        this.spawnCottonBurst(expPos, 32, 0x38bdf8, 11.0, true);
        this.spawnShockwave(expPos, 11.5, 0x38bdf8);
        if (g.onExplode) g.onExplode(expPos);
      }
    }

    // Supply crates
    for (let i = this.supplyCrates.length - 1; i >= 0; i--) {
      const s = this.supplyCrates[i];
      s.age += dt;
      if (s.collected || s.age > 38) {
        this.scene.remove(s.group);
        this.supplyCrates.splice(i, 1);
        continue;
      }
      if (!s.landed) {
        s.pos.y -= 4.2 * dt;
        s.group.rotation.y += dt * 1.1;
        if (s.pos.y <= s.targetY) {
          s.pos.y = s.targetY;
          s.landed = true;
          s.chute.visible = false;
          this.spawnShockwave(s.pos, 3.2, 0x38bdf8);
        }
      } else {
        s.group.rotation.y += dt * 1.4;
        s.pos.y = s.targetY + Math.sin(s.age * 3.2) * 0.14;
      }
    }
  }
}
