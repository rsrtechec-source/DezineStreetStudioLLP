import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Sun, Moon, Eye, Maximize2, Compass, Camera } from 'lucide-react';

export default function ThreeCanvas({ roomName = 'Living Lounge', layoutData }) {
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
  const items = layoutData?.items || [];

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 580;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isNight ? 0x111210 : 0x22221F);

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

    // Lighting
    const ambient = new THREE.AmbientLight(isNight ? 0x2a2f3a : 0xfff8ee, isNight ? 0.55 : 0.78);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const sun = new THREE.DirectionalLight(0xfffaf0, isNight ? 0.25 : 1.25);
    sun.position.set(lenFt * 0.8, htFt * 2.2, widFt * 0.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);
    sunLightRef.current = sun;

    // Procedural Hardwood / Tile Floor Texture tinted by floorHex
    const fCanvas = document.createElement('canvas');
    fCanvas.width = 512;
    fCanvas.height = 512;
    const ctx = fCanvas.getContext('2d');
    ctx.fillStyle = floorHex;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 0; x < 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    const floorTex = new THREE.CanvasTexture(fCanvas);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(Math.max(2, lenFt / 4), Math.max(2, widFt / 4));

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(lenFt, widFt),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Cutaway Architectural Walls (North & West walls full height, South & East low sill for clear orbit)
    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.85 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: '#252522', roughness: 0.5 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(lenFt, htFt, 0.35), wallMat);
    backWall.position.set(0, htFt / 2, -widFt / 2 - 0.17);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, htFt, widFt), wallMat);
    leftWall.position.set(-lenFt / 2 - 0.17, htFt / 2, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // Baseboards
    const skirtB = new THREE.Mesh(new THREE.BoxGeometry(lenFt, 0.35, 0.42), skirtMat);
    skirtB.position.set(0, 0.175, -widFt / 2 - 0.14);
    const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, widFt), skirtMat);
    skirtL.position.set(-lenFt / 2 - 0.14, 0.175, 0);
    scene.add(skirtB, skirtL);

    // Ceiling Cove Beam Accent
    const ceilingCove = new THREE.Mesh(
      new THREE.BoxGeometry(lenFt - 1, 0.25, widFt - 1),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#F5E4C3', emissiveIntensity: isNight ? 0.35 : 0.08, transparent: true, opacity: 0.2 })
    );
    ceilingCove.position.set(0, htFt - 0.15, 0);
    scene.add(ceilingCove);

    // Render every 2D layout item at exact 1:1 3D coordinates!
    lampLightsRef.current = [];
    items.forEach((item) => {
      const w = Number(item.wFt || 3);
      const d = Number(item.dFt || 2);
      const h = Number(item.hFt || 2.5);
      // Map 2D top-left (xFt, yFt) in [0..lenFt, 0..widFt] to 3D centered coordinates
      const cx = Number(item.xFt || 0) + w / 2 - lenFt / 2;
      const cz = Number(item.yFt || 0) + d / 2 - widFt / 2;

      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: item.color || '#A88A63', roughness: 0.6, metalness: 0.08 });

      if (item.type === 'sofa' || item.type === 'sectional') {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.45, d), mat);
        seat.position.y = h * 0.25;
        seat.castShadow = true;
        seat.receiveShadow = true;
        const back = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.65, d * 0.25), mat);
        back.position.set(0, h * 0.6, -d * 0.36);
        back.castShadow = true;
        group.add(seat, back);
      } else if (item.type === 'bed') {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.35, d), new THREE.MeshStandardMaterial({ color: '#3E3B35', roughness: 0.6 }));
        frame.position.y = h * 0.18;
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h * 0.25, d * 0.88), new THREE.MeshStandardMaterial({ color: '#F7F5F0', roughness: 0.8 }));
        mattress.position.set(0, h * 0.45, d * 0.04);
        const headboard = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.95, 0.35), mat);
        headboard.position.set(0, h * 0.48, -d * 0.48);
        frame.castShadow = mattress.castShadow = headboard.castShadow = true;
        group.add(frame, mattress, headboard);
      } else if (item.type === 'table' || item.type === 'dining') {
        const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), mat);
        top.position.y = h;
        top.castShadow = true;
        const legMat = new THREE.MeshStandardMaterial({ color: '#252522', metalness: 0.6, roughness: 0.3 });
        const legGeo = new THREE.CylinderGeometry(0.07, 0.07, h, 12);
        [[-w * 0.4, -d * 0.4], [w * 0.4, -d * 0.4], [-w * 0.4, d * 0.4], [w * 0.4, d * 0.4]].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(legGeo, legMat);
          leg.position.set(lx, h / 2, lz);
          leg.castShadow = true;
          group.add(leg);
        });
        group.add(top);
      } else if (item.type === 'tv') {
        const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        consoleBox.position.y = h / 2 + 0.4;
        consoleBox.castShadow = true;
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.72, 3.0, 0.12),
          new THREE.MeshStandardMaterial({ color: '#111418', emissive: '#1D2C3A', emissiveIntensity: 0.45 })
        );
        screen.position.set(0, h + 2.4, -d * 0.3);
        group.add(consoleBox, screen);
      } else if (item.type === 'light') {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 12), new THREE.MeshStandardMaterial({ color: '#252522' }));
        pole.position.y = h / 2;
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.8, 20), new THREE.MeshStandardMaterial({ color: '#A88A63', emissive: '#FFE5B4', emissiveIntensity: isNight ? 0.6 : 0.2 }));
        shade.position.y = h;
        const ptLight = new THREE.PointLight(0xffdfb0, isNight ? 2.4 : 0.8, 14);
        ptLight.position.set(0, h - 0.3, 0);
        lampLightsRef.current.push(ptLight);
        group.add(pole, shade, ptLight);
      } else if (item.type === 'window') {
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshPhysicalMaterial({ color: '#AED8F2', transparent: true, opacity: 0.55, roughness: 0.1 })
        );
        glass.position.y = h / 2 + 1.5;
        group.add(glass);
      } else {
        // Wardrobe, Kitchen Cabinet, Door, Planter, MEP blocks
        const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        block.position.y = h / 2;
        block.castShadow = true;
        block.receiveShadow = true;
        group.add(block);
      }

      group.position.set(cx, 0, cz);
      group.rotation.y = -((item.rot || 0) * Math.PI) / 180;
      scene.add(group);
    });

    // Interactive Orbit Controls
    let dragging = false;
    let px = 0;
    let py = 0;
    const spherical = { radius: Math.max(lenFt, widFt) * 1.45, theta: 0.78, phi: 0.92 };

    const updateCam = () => {
      if (camPreset === 'top') {
        camera.position.set(0, Math.max(lenFt, widFt) * 1.4, 0.01);
        camera.lookAt(0, 0, 0);
        return;
      }
      if (camPreset === 'eye') {
        camera.position.set(0, 4.5, widFt * 0.45);
        camera.lookAt(0, 3.5, -widFt * 0.4);
        return;
      }
      spherical.phi = Math.max(0.15, Math.min(Math.PI / 2 - 0.05, spherical.phi));
      spherical.radius = Math.max(8, Math.min(60, spherical.radius));
      camera.position.x = spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
      camera.position.y = spherical.radius * Math.cos(spherical.phi);
      camera.position.z = spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
      camera.lookAt(0, htFt * 0.3, 0);
    };
    updateCam();

    const onDown = (e) => { dragging = true; px = e.clientX; py = e.clientY; };
    const onMove = (e) => {
      if (!dragging) return;
      if (camPreset !== 'iso') setCamPreset('iso');
      spherical.theta -= (e.clientX - px) * 0.007;
      spherical.phi -= (e.clientY - py) * 0.007;
      px = e.clientX;
      py = e.clientY;
      updateCam();
    };
    const onUp = () => { dragging = false; };
    const onWheel = (e) => {
      e.preventDefault();
      spherical.radius += e.deltaY * 0.025;
      updateCam();
    };

    container.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    container.addEventListener('wheel', onWheel, { passive: false });

    let animId;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight || 580;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      container.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      container.removeEventListener('wheel', onWheel);
      renderer.dispose();
    };
  }, [lenFt, widFt, htFt, wallHex, floorHex, JSON.stringify(items), isNight, camPreset]);

  const captureScreenshot = () => {
    if (!rendererRef.current) return;
    const dataUrl = rendererRef.current.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${roomName.replace(/\s+/g, '_')}_3D_Render.png`;
    a.click();
  };

  return (
    <div className="three-viewport-wrap">
      <div ref={mountRef} style={{ width: '100%', height: '100%', position: 'absolute', inset: 0, cursor: 'grab' }} />

      <div className="three-hud-controls">
        <button className={`three-hud-btn ${camPreset === 'iso' ? 'active' : ''}`} onClick={() => setCamPreset('iso')}>
          <Compass size={14} /> Isometric
        </button>
        <button className={`three-hud-btn ${camPreset === 'top' ? 'active' : ''}`} onClick={() => setCamPreset('top')}>
          <Maximize2 size={14} /> Top-Down
        </button>
        <button className={`three-hud-btn ${camPreset === 'eye' ? 'active' : ''}`} onClick={() => setCamPreset('eye')}>
          <Eye size={14} /> Walkthrough
        </button>
        <button className={`three-hud-btn ${isNight ? 'active' : ''}`} onClick={() => setIsNight(!isNight)}>
          {isNight ? <Moon size={14} /> : <Sun size={14} />} {isNight ? 'Night Scene' : 'Daylight'}
        </button>
        <button className="three-hud-btn" onClick={captureScreenshot}>
          <Camera size={14} /> Render PNG
        </button>
      </div>

      <div className="three-info-badge">
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#6EE7B7' }} />
        <strong>{roomName}</strong>
        <span>·</span>
        <span>{lenFt}′ × {widFt}′ × {htFt}′H ({items.length} synced 2D objects)</span>
        <span>·</span>
        <small style={{ color: '#B8A995' }}>Drag to orbit · Scroll to zoom</small>
      </div>
    </div>
  );
}
