// 3D showroom: a car built from shapes on a turntable.
function showroom() {
  if (!window.THREE) return;

  const box = $("stage");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  box.append(renderer.domElement);

  const car = buildCar();
  scene.add(car, new THREE.HemisphereLight(0xffffff, 0x0b2136, .9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(3, 6, 4);
  scene.add(sun);

  const resize = () => {
    const width = box.clientWidth;
    const height = box.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.position.set(0, 3.4, Math.max(11, 15 / camera.aspect));
    camera.lookAt(0, 1.3, 0);
    car.position.x = width > 800 ? 1.5 : 0;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();

  enableDrag(box, car, () => renderer.render(scene, camera));
}

// Create the car body, wheels, lights and turntable.
function buildCar() {
  const car = new THREE.Group();
  const material = (color, metalness = .6, roughness = .3) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });

  const add = (geometry, mat, x = 0, y = 0, z = 0) => {
    const object = new THREE.Mesh(geometry, mat);
    object.position.set(x, y, z);
    car.add(object);
    return object;
  };

  const side = (points, depth, mat) => {
    const shape = new THREE.Shape();
    points.forEach((point, index) => index ? shape.lineTo(...point) : shape.moveTo(...point));
    add(new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSize: .09, bevelThickness: .09, bevelSegments: 4
    }), mat, 0, 0, -depth / 2);
  };

  // Body and cabin
  side([[-2.3, .4], [2.3, .4], [2.35, .85], [1.3, 1.05], [-1.9, 1.1], [-2.35, .95]], 1.7, material(0xffb020));
  side([[-1.5, 1.1], [-.8, 1.7], [.45, 1.7], [1.25, 1.08]], 1.5, material(0x16344d, .9, .1));

  // Wheels
  [-1.45, 1.45].forEach(x => [-.93, .93].forEach(z => {
    add(new THREE.CylinderGeometry(.47, .47, .34, 32), material(0x10151a, .2, .8), x, .47, z).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(.27, .27, .36, 8), material(0xdfe6ec, .9, .2), x, .47, z).rotation.x = Math.PI / 2;
  }));

  // Headlights and tail lights
  [-.55, .55].forEach(z => {
    add(new THREE.BoxGeometry(.08, .14, .38), new THREE.MeshBasicMaterial({ color: 0xffffff }), 2.42, .78, z);
    add(new THREE.BoxGeometry(.08, .14, .38), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), -2.42, .88, z);
  });

  // Turntable
  add(new THREE.CylinderGeometry(3.1, 3.2, .16, 72), material(0x1c4563), 0, -.09, 0);
  add(new THREE.TorusGeometry(3.12, .03, 8, 100), new THREE.MeshBasicMaterial({ color: 0x46d6cc })).rotation.x = Math.PI / 2;

  return car;
}

// Drag to rotate, plus slow automatic spin.
function enableDrag(box, car, render) {
  let drag = null;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  box.addEventListener("pointerdown", event => {
    drag = event.clientX;
    box.setPointerCapture(event.pointerId);
  });
  box.addEventListener("pointerup", () => drag = null);
  box.addEventListener("pointermove", event => {
    if (drag === null) return;
    car.rotation.y += (event.clientX - drag) * .01;
    drag = event.clientX;
  });

  car.rotation.y = -.6;
  (function loop() {
    if (drag === null && !reducedMotion) car.rotation.y += .004;
    render();
    requestAnimationFrame(loop);
  })();
}
