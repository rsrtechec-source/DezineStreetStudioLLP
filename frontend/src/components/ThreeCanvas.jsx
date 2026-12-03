import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Sun, Moon, Eye, Maximize2, Compass, Camera } from 'lucide-react';

function createProceduralPbrTexture(hex = '#B8A995', textureType = 'laminate', repeatX = 2, repeatY = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 512, 512);

  if (textureType === 'wood') {
    for (let i = 0; i < 95; i++) {
      const y = (i / 95) * 512;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(30,18,8,0.16)' : 'rgba(255,245,230,0.08)';
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + Math.sin(i) * 8, 340, y - Math.cos(i) * 8, 512, y);
      ctx.stroke();
    }
  } else if (textureType === 'marble') {
    ctx.strokeStyle = 'rgba(130, 120, 105, 0.25)';
    ctx.lineWidth = 2.2;
    for (let v = 0; v < 14; v++) {
      ctx.beginPath();
      let x = (v * 43) % 512;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 0; s < 8; s++) {
        x += (Math.sin(v * 3 + s) * 35);
        y += 64;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (textureType === 'quartz') {
    for (let d = 0; d < 650; d++) {
      ctx.fillStyle = d % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(60,55,50,0.12)';
      ctx.fillRect((d * 73) % 512, (d * 137) % 512, 2.5, 2.5);
    }
  } else if (textureType === 'tile') {
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2.5;
    for (let g = 0; g <= 512; g += 128) {
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(512, g); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 512); ctx.stroke();
    }
  } else if (textureType === 'fabric') {
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    for (let p = 0; p < 512; p += 8) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    }
  } else if (textureType === 'metal') {
    for (let m = 0; m < 180; m++) {
      ctx.strokeStyle = m % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.moveTo(0, m * 3); ctx.lineTo(512, m * 3); ctx.stroke();
    }
  } else {
    for (let n = 0; n < 450; n++) {
      ctx.fillStyle = 'rgba(0,0,0,0.03)';
      ctx.fillRect((n * 97) % 512, (n * 53) % 512, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function makePbrMaterial(hex, textureType = 'laminate', isSelected = false, repeatX = 1, repeatY = 1) {
  const map = createProceduralPbrTexture(hex, textureType, repeatX, repeatY);
  const roughnessMap = { wood: 0.58, marble: 0.22, quartz: 0.28, tile: 0.42, fabric: 0.88, metal: 0.28, glass: 0.12, paint: 0.82, laminate: 0.48 };
  const metalMap = { metal: 0.72, glass: 0.15 };
  return new THREE.MeshStandardMaterial({
    map,
    roughness: roughnessMap[textureType] ?? 0.55,
    metalness: metalMap[textureType] ?? 0.05,
    emissive: isSelected ? new THREE.Color('#F36B32') : new THREE.Color('#000000'),
    emissiveIntensity: isSelected ? 0.18 : 0
  });
}

export default function ThreeCanvas({
  roomName = 'Living Lounge',
  layoutData,
  selectedId = null,
  onSelectItem
}) {
  const mountRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const sunLightRef = useRef(null);
  const ambientLightRef = useRef(null);
  const lampLightsRef = useRef([]);

  const [isNight, setIsNight] = useState(false);
  const [camPreset, setCamPreset] = useState('iso');

  const lenFt = Number(layoutData?.roomLengthFt || 18);
  const widFt = Number(layoutData?.roomWidthFt || 14);
  const htFt = Number(layoutData?.wallHeightFt || 10);
  const wallHex = layoutData?.wallColor || '#F7F5F0';
  const floorHex = layoutData?.floorColor || '#C89D66';
  const floorTexture = layoutData?.floorTexture || 'tile';
  const items = layoutData?.items || [];

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isNight ? 0x111210 : 0x1e1d1b);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 400);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const ambient = new THREE.AmbientLight(isNight ? 0x2a2f3a : 0xfff8ee, isNight ? 0.55 : 0.8);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const sun = new THREE.DirectionalLight(0xfffaf0, isNight ? 0.3 : 1.25);
    sun.position.set(lenFt * 0.8, htFt * 2.2, widFt * 0.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);
    sunLightRef.current = sun;

    // PBR Floor
    const floorMat = makePbrMaterial(floorHex, floorTexture, false, Math.max(2, lenFt / 4), Math.max(2, widFt / 4));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(lenFt, widFt), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Architectural Walls & Skirting
    const wallMat = makePbrMaterial(wallHex, 'paint', false, 2, 2);
    const skirtMat = makePbrMaterial('#242321', 'wood', false, 2, 1);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(lenFt, htFt, 0.35), wallMat);
    backWall.position.set(0, htFt / 2, -widFt / 2 - 0.17);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, htFt, widFt), wallMat);
    leftWall.position.set(-lenFt / 2 - 0.17, htFt / 2, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const backSkirt = new THREE.Mesh(new THREE.BoxGeometry(lenFt, 0.35, 0.08), skirtMat);
    backSkirt.position.set(0, 0.175, -widFt / 2 + 0.04);
    scene.add(backSkirt);

    const leftSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, widFt), skirtMat);
    leftSkirt.position.set(-lenFt / 2 + 0.04, 0.175, 0);
    scene.add(leftSkirt);

    const rightSill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.2, widFt), wallMat);
    rightSill.position.set(lenFt / 2 + 0.14, 0.6, 0);
    scene.add(rightSill);

    const frontSill = new THREE.Mesh(new THREE.BoxGeometry(lenFt, 1.2, 0.28), wallMat);
    frontSill.position.set(0, 0.6, widFt / 2 + 0.14);
    scene.add(frontSill);

    // False Ceiling Perimeter Cove
    const ceilingMat = new THREE.MeshStandardMaterial({ color: '#FAF8F5', roughness: 0.9, transparent: true, opacity: 0.4 });
    const coveRim = new THREE.Mesh(new THREE.BoxGeometry(lenFt - 1.2, 0.35, widFt - 1.2), ceilingMat);
    coveRim.position.set(0, htFt - 0.3, 0);
    scene.add(coveRim);

    const lamps = [];
    const pickableGroups = [];

    items.forEach((item) => {
      const w = Number(item.wFt || 3);
      const d = Number(item.dFt || 2);
      const h = Number(item.hFt || 2.5);
      const cx = Number(item.xFt || 0) + w / 2 - lenFt / 2;
      const cz = Number(item.yFt || 0) + d / 2 - widFt / 2;
      const rotRad = -((Number(item.rot || 0) * Math.PI) / 180);
      const isSel = selectedId && item.id === selectedId;
      const texType = item.textureType || (item.type === 'sofa' || item.type === 'bed' ? 'fabric' : item.type === 'kitchen' || item.type === 'wardrobe' || item.type === 'tv' ? 'wood' : 'laminate');

      const group = new THREE.Group();
      group.position.set(cx, 0, cz);
      group.rotation.y = rotRad;
      group.userData = { itemId: item.id };

      const mainMat = makePbrMaterial(item.color || '#8D714D', texType, isSel, 1, 1);
      const darkWoodMat = makePbrMaterial('#242321', 'wood', isSel);
      const brassMat = makePbrMaterial('#D4A76A', 'metal', isSel);
      const cushionMat = makePbrMaterial('#EAE6DD', 'fabric', isSel);

      if (item.type === 'sofa' || item.type === 'sectional') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.48, d), mainMat);
        base.position.y = h * 0.28;
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);

        const back = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.58, d * 0.25), mainMat);
        back.position.set(0, h * 0.62, -d * 0.36);
        back.castShadow = true;
        group.add(back);

        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.42, h * 0.65, d), mainMat);
        armL.position.set(-w / 2 + 0.21, h * 0.35, 0);
        group.add(armL);

        const armR = new THREE.Mesh(new THREE.BoxGeometry(0.42, h * 0.65, d), mainMat);
        armR.position.set(w / 2 - 0.21, h * 0.35, 0);
        group.add(armR);
      } else if (item.type === 'bed') {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.32, d), darkWoodMat);
        frame.position.y = h * 0.16;
        frame.castShadow = true;
        group.add(frame);

        const mattress = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.24, d * 0.9), cushionMat);
        mattress.position.set(0, h * 0.44, d * 0.03);
        mattress.castShadow = true;
        group.add(mattress);

        const headboard = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, h * 1.15, 0.35), mainMat);
        headboard.position.set(0, h * 0.58, -d / 2 + 0.17);
        headboard.castShadow = true;
        group.add(headboard);
      } else if (item.type === 'table' || item.type === 'dining') {
        const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), mainMat);
        top.position.y = h - 0.09;
        top.castShadow = true;
        group.add(top);

        [[-w / 2 + 0.2, -d / 2 + 0.2], [w / 2 - 0.2, -d / 2 + 0.2], [-w / 2 + 0.2, d / 2 - 0.2], [w / 2 - 0.2, d / 2 - 0.2]].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, h - 0.15, 12), brassMat);
          leg.position.set(lx, (h - 0.15) / 2, lz);
          leg.castShadow = true;
          group.add(leg);
        });
      } else if (item.type === 'wardrobe' || item.type === 'kitchen' || item.type === 'tv') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
        body.position.y = h / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.06, 0.05), brassMat);
        trim.position.set(0, h * 0.52, d / 2 + 0.03);
        group.add(trim);
      } else if (item.type === 'window') {
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshStandardMaterial({ color: '#93C5FD', transparent: true, opacity: 0.45, roughness: 0.1 })
        );
        glass.position.y = h / 2 + 1.5;
        group.add(glass);
      } else if (item.type === 'light') {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h * 0.85, 10), brassMat);
        pole.position.y = h * 0.42;
        group.add(pole);

        const shade = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 0.7, 18),
          new THREE.MeshStandardMaterial({ color: '#F3D299', emissive: '#FF9D25', emissiveIntensity: isNight ? 1.8 : 0.45 })
        );
        shade.position.y = h * 0.85;
        group.add(shade);

        const pt = new THREE.PointLight(0xffb86b, isNight ? 2.8 : 0.7, 16);
        pt.position.set(cx, h * 0.8, cz);
        scene.add(pt);
        lamps.push(pt);
      } else {
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
        box.position.y = h / 2;
        box.castShadow = true;
        group.add(box);
      }

      group.traverse((child) => {
        if (child.isMesh) child.userData = { itemId: item.id };
      });
      scene.add(group);
      pickableGroups.push(group);
    });

    lampLightsRef.current = lamps;

    // Orbit + Click Raycasting
    let theta = 0.78;
    let phi = 0.92;
    let radius = Math.max(lenFt, widFt) * 1.38;
    let isDragging = false;
    let didDrag = false;
    let prevX = 0;
    let prevY = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const updateCamera = () => {
      if (camPreset === 'top') {
        camera.position.set(0, Math.max(lenFt, widFt) * 1.45, 0.01);
        camera.lookAt(0, 0, 0);
      } else if (camPreset === 'walk') {
        camera.position.set(lenFt * 0.35, 5.2, widFt * 0.38);
        camera.lookAt(-lenFt * 0.15, 3.8, -widFt * 0.25);
      } else {
        camera.position.set(
          radius * Math.sin(phi) * Math.cos(theta),
          Math.max(2.2, radius * Math.cos(phi)),
          radius * Math.sin(phi) * Math.sin(theta)
        );
        camera.lookAt(0, htFt * 0.25, 0);
      }
    };
    updateCamera();

    const onDown = (e) => {
      isDragging = true;
      didDrag = false;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onMove = (e) => {
      if (!isDragging || camPreset !== 'iso') return;
      if (Math.abs(e.clientX - prevX) > 3 || Math.abs(e.clientY - prevY) > 3) didDrag = true;
      theta += (e.clientX - prevX) * 0.007;
      phi = Math.max(0.25, Math.min(1.42, phi - (e.clientY - prevY) * 0.006));
      prevX = e.clientX;
      prevY = e.clientY;
      updateCamera();
    };
    const onUp = (e) => {
      if (!didDrag && onSelectItem) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(pickableGroups, true);
        if (hits.length && hits[0].object?.userData?.itemId) {
          onSelectItem(hits[0].object.userData.itemId);
        }
      }
      isDragging = false;
    };
    const onWheel = (e) => {
      e.preventDefault();
      radius = Math.max(10, Math.min(55, radius + e.deltaY * 0.02));
      updateCamera();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w2 = container.clientWidth || 960;
      const h2 = container.clientHeight || 560;
      camera.aspect = w2 / h2;
      camera.updateProjectionMatrix();
      renderer.setSize(w2, h2);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [lenFt, widFt, htFt, wallHex, floorHex, floorTexture, JSON.stringify(items), selectedId, isNight, camPreset]);

  const exportSnapshot = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const url = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${roomName.replace(/\s+/g, '_')}_3D_PBR_Render.png`;
    a.click();
  };

  return (
    <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border-strong)', background: '#191917' }}>
      <div
        className="three-hud-controls"
        style={{
          position: 'absolute',
          top: 14,
          left: 14,
          right: 14,
          zIndex: 10,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pointerEvents: 'none',
          flexWrap: 'wrap',
          gap: 8
        }}
      >
        <div style={{ pointerEvents: 'auto', background: 'rgba(17,17,17,0.85)', backdropFilter: 'blur(8px)', color: '#F7F5F0', padding: '7px 14px', borderRadius: 10, fontSize: 12.5, border: '1px solid rgba(255,157,37,0.35)' }}>
          <strong>{roomName}</strong> · {lenFt}′ × {widFt}′ × {htFt}′ · PBR Materials · Click object in 3D to edit
        </div>

        <div style={{ pointerEvents: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'iso', label: 'Isometric', icon: Maximize2 },
            { id: 'top', label: 'Top View', icon: Compass },
            { id: 'walk', label: 'Walkthrough', icon: Eye }
          ].map((preset) => {
            const Icon = preset.icon;
            return (
              <button
                key={preset.id}
                className="btn btn-sm"
                style={{
                  background: camPreset === preset.id ? '#F36B32' : 'rgba(17,17,17,0.85)',
                  color: camPreset === preset.id ? '#111111' : '#F7F5F0',
                  border: '1px solid rgba(255,255,255,0.16)'
                }}
                onClick={() => setCamPreset(preset.id)}
              >
                <Icon size={13} /> {preset.label}
              </button>
            );
          })}
          <button
            className="btn btn-sm"
            style={{ background: 'rgba(17,17,17,0.85)', color: '#F7F5F0', border: '1px solid rgba(255,255,255,0.16)' }}
            onClick={() => setIsNight(!isNight)}
          >
            {isNight ? <Sun size={13} /> : <Moon size={13} />} {isNight ? 'Daylight' : 'Night Warm'}
          </button>
          <button className="btn btn-gradient btn-sm" onClick={exportSnapshot}>
            <Camera size={13} /> Export PNG
          </button>
        </div>
      </div>

      <div ref={mountRef} style={{ width: '100%', height: 520, cursor: 'grab' }} />
    </div>
  );
}
