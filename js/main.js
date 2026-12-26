import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

// ---------------------------------------------------------------------------
// Model catalogue — mirrors assets/kenney_mini-characters/Overview.html
// ---------------------------------------------------------------------------

const CHARACTERS = [
	'character-alien',
	'character-female-a', 'character-female-b', 'character-female-c',
	'character-female-d', 'character-female-e', 'character-female-f',
	'character-knight',
	'character-male-a', 'character-male-b', 'character-male-c', 'character-male-d',
	'character-male-e', 'character-male-f', 'character-male-g',
	'character-raider', 'character-robot', 'character-soldier',
	'character-worker', 'character-zombie',
];

const PROPS = [
	'aid-cane', 'aid-cane-blind', 'aid-cane-low-vision', 'aid-crutch',
	'aid-defibrillator-green', 'aid-defibrillator-red', 'aid-glasses',
	'aid-mask', 'aid-sunglasses', 'aid_hearing',
	'item-luggage', 'item-luggage-upright',
	'shield-rectangle', 'shield-round',
	'weapon-arrow', 'weapon-bow', 'weapon-shooter', 'weapon-spear', 'weapon-sword',
	'wheelchair', 'wheelchair-deluxe', 'wheelchair-power', 'wheelchair-power-deluxe',
];

const ALL = [...CHARACTERS, ...PROPS];

const MODEL_BASE = 'assets/kenney_mini-characters/Models/FBX format/';
const TEXTURE_PATH = MODEL_BASE + 'Textures/colormap.png';

// ---------------------------------------------------------------------------
// Renderer / scene / camera
// ---------------------------------------------------------------------------

const container = document.getElementById('scene');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171b21);
scene.fog = new THREE.Fog(0x171b21, 40, 90);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 10, 19);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, -1);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 2;
controls.maxDistance = 45;

// ---------------------------------------------------------------------------
// Lights
// ---------------------------------------------------------------------------

scene.add(new THREE.HemisphereLight(0xcdd6ff, 0x40342a, 0.9));

const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(8, 14, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -16;
sun.shadow.camera.right = 16;
sun.shadow.camera.top = 16;
sun.shadow.camera.bottom = -16;
sun.shadow.camera.far = 50;
sun.shadow.bias = -0.0005;
scene.add(sun);

const fill = new THREE.DirectionalLight(0x8fb0ff, 0.5);
fill.position.set(-6, 6, -8);
scene.add(fill);

// ---------------------------------------------------------------------------
// Floor (subtle checkerboard, like the Kenney previews)
// ---------------------------------------------------------------------------

function makeFloorTexture() {
	const c = document.createElement('canvas');
	c.width = c.height = 256;
	const g = c.getContext('2d');
	g.fillStyle = '#22262d';
	g.fillRect(0, 0, 256, 256);
	g.fillStyle = '#262a32';
	g.fillRect(0, 0, 128, 128);
	g.fillRect(128, 128, 128, 128);
	const tex = new THREE.CanvasTexture(c);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(24, 24);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

const floor = new THREE.Mesh(
	new THREE.PlaneGeometry(80, 80),
	new THREE.MeshStandardMaterial({ map: makeFloorTexture(), roughness: 0.95, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

const manager = new THREE.LoadingManager();

// The FBX files reference the texture as "colormap.png" relative to the FBX
// folder, but it actually lives in the Textures/ subfolder. Redirect any
// .png request from the FBX loader to the real colormap.
const pngHandler = new THREE.TextureLoader(manager);
pngHandler.load = (url, onLoad, onProgress, onError) => {
	const base = pngHandler.path;
	pngHandler.path = ''; // don't let the FBX folder prefix the absolute path
	const result = THREE.TextureLoader.prototype.load.call(pngHandler, TEXTURE_PATH, onLoad, onProgress, onError);
	pngHandler.path = base;
	return result;
};
manager.addHandler(/\.png$/i, pngHandler);

const loader = new FBXLoader(manager);

const colormap = new THREE.TextureLoader().load(TEXTURE_PATH);
colormap.colorSpace = THREE.SRGBColorSpace;

const loadFill = document.getElementById('load-fill');
const loadCount = document.getElementById('load-count');
manager.onProgress = (_url, loaded, total) => {
	loadFill.style.width = `${(loaded / total) * 100}%`;
	loadCount.textContent = `${loaded} / ${total}`;
};

// ---------------------------------------------------------------------------
// Showroom placement
// ---------------------------------------------------------------------------

const CHAR_COLS = 5;
const PROP_COLS = 6;
const CHAR_SPACING = 2.6;
const PROP_SPACING = 2.2;

const CHAR_ROW_Z = 0.0;    // characters in front rows (closest to the camera)
const PROP_ROW_Z = -9.0;   // props at the back

const pedestalGeo = new THREE.CylinderGeometry(0.62, 0.7, 0.16, 40);
const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.6, metalness: 0.1 });
const rimGeo = new THREE.TorusGeometry(0.62, 0.02, 10, 48);
const rimMat = new THREE.MeshStandardMaterial({ color: 0xffbe07, roughness: 0.4, metalness: 0.3, emissive: 0x7a5c00 });

const entries = new Map(); // name -> { group, root, mixer, clips, isCharacter, pedestal, label }
let textureFallbacks = 0;  // how many materials needed the manual colormap fix

function makeLabel(text) {
	const c = document.createElement('canvas');
	c.width = 512; c.height = 128;
	const g = c.getContext('2d');
	g.font = '600 52px system-ui, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillStyle = '#d7d9da';
	g.fillText(text, 256, 64);
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 4;
	const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
	sprite.scale.set(1.7, 0.42, 1);
	return sprite;
}

function placeOnGrid(index, count, cols, spacing, rowZ) {
	const col = index % cols;
	const row = Math.floor(index / cols);
	const rowCount = Math.min(cols, count - row * cols);
	const x = (col - (rowCount - 1) / 2) * spacing;
	return { x, z: rowZ + row * spacing };
}

// ---------------------------------------------------------------------------
// Model loading
// ---------------------------------------------------------------------------

let lastTime = performance.now();
let pending = ALL.length;

function onModelLoaded(name, object, isCharacter) {
	const group = new THREE.Group();

	// normalize: uniform scale so the largest dimension fits the target size
	const box = new THREE.Box3().setFromObject(object);
	const size = box.getSize(new THREE.Vector3());
	const maxDim = Math.max(size.x, size.y, size.z) || 1;
	const target = isCharacter ? 1.5 : 1.0;
	const scale = target / maxDim;
	object.scale.setScalar(scale);

	// recompute after scaling and sit the model on the pedestal
	const box2 = new THREE.Box3().setFromObject(object);
	const center = box2.getCenter(new THREE.Vector3());
	object.position.x -= center.x;
	object.position.z -= center.z;
	object.position.y -= box2.min.y;

	object.traverse((child) => {
		if (child.isMesh) {
			child.castShadow = true;
			child.receiveShadow = true;
			const mats = Array.isArray(child.material) ? child.material : [child.material];
			for (const m of mats) {
				// fallback if the FBX-embedded texture reference failed to resolve
				if (m.map && m.map.image === undefined) { m.map = colormap; textureFallbacks++; }
				m.needsUpdate = true;
			}
		}
	});

	group.add(object);

	let mixer = null;
	let clips = [];
	if (isCharacter && object.animations?.length) {
		clips = object.animations;
		mixer = new THREE.AnimationMixer(object);
		const preferred =
			clips.find(c => /idle|stand|idle2/i.test(c.name)) ||
			clips.find(c => /walk/i.test(c.name)) ||
			clips[0];
		mixer.clipAction(preferred).play();
	}

	entries.set(name, { group, root: object, mixer, clips, isCharacter });
	scene.add(group);

	pending--;
	if (pending === 0) finish();
}

function loadModel(name, isCharacter) {
	loader.load(`${MODEL_BASE}${name}.fbx`, (object) => {
		positionEntry(name, object, isCharacter);
	}, undefined, (err) => {
		console.error(`Failed to load ${name}`, err);
		recordError(`load ${name}: ${err?.message || err}`);
		pending--;
		if (pending === 0) finish();
	});
}

// placement happens after load so we know the bounding box; keep it separate
function positionEntry(name, object, isCharacter) {
	const isChar = CHARACTERS.includes(name);
	const index = isChar ? CHARACTERS.indexOf(name) : PROPS.indexOf(name);
	const count = isChar ? CHARACTERS.length : PROPS.length;
	const cols = isChar ? CHAR_COLS : PROP_COLS;
	const spacing = isChar ? CHAR_SPACING : PROP_SPACING;
	const rowZ = isChar ? CHAR_ROW_Z : PROP_ROW_Z;
	const { x, z } = placeOnGrid(index, count, cols, spacing, rowZ);

	// pedestal
	const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
	pedestal.position.set(x, 0.08, z);
	pedestal.castShadow = pedestal.receiveShadow = true;
	scene.add(pedestal);

	const rim = new THREE.Mesh(rimGeo, rimMat);
	rim.rotation.x = -Math.PI / 2;
	rim.position.set(x, 0.16, z);
	scene.add(rim);

	// label
	const label = makeLabel(name);
	label.position.set(x, 0.34, z + (isChar ? 0.85 : 0.75));
	scene.add(label);

	onModelLoaded(name, object, isChar);

	const entry = entries.get(name);
	entry.group.position.set(x, 0.16, z);
	entry.pedestal = pedestal;
	entry.label = label;
}

// ---------------------------------------------------------------------------
// Interaction
// ---------------------------------------------------------------------------

const HOME_POS = new THREE.Vector3(0, 10, 19);
const HOME_TARGET = new THREE.Vector3(0, 1, -1);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function pick(event) {
	pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
	pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
	raycaster.setFromCamera(pointer, camera);
	const groups = [...entries.values()].map(e => e.group);
	const hits = raycaster.intersectObjects(groups, true);
	if (!hits.length) return null;
	let obj = hits[0].object;
	while (obj && !groups.includes(obj)) obj = obj.parent;
	for (const [name, e] of entries) if (e.group === obj) return e;
	return null;
}

// click (not drag) selects a model
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (event) => {
	downAt = { x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener('pointerup', (event) => {
	if (!downAt || event.button !== 0) return;
	const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
	downAt = null;
	if (moved > 6) return; // it was a drag
	const entry = pick(event);
	if (entry) focusEntry(entry);
	else resetView();
});

let transition = null; // { pos, target } — smoothed camera moves
let savedView = null;

function focusEntry(entry) {
	savedView = savedView || { pos: HOME_POS.clone(), target: HOME_TARGET.clone() };
	const box = new THREE.Box3().setFromObject(entry.group);
	const center = box.getCenter(new THREE.Vector3());
	const radius = box.getSize(new THREE.Vector3()).length() / 2;
	const dir = new THREE.Vector3(0.55, 0.42, 1).normalize();
	transition = {
		pos: center.clone().addScaledVector(dir, radius * 2.4 + 0.8),
		target: center.clone(),
	};
}

function resetView() {
	const home = savedView || { pos: HOME_POS, target: HOME_TARGET };
	transition = { pos: home.pos.clone(), target: home.target.clone() };
}

// any manual orbit cancels the transition
controls.addEventListener('start', () => { transition = null; });

window.addEventListener('keydown', (e) => { if (e.key === 'Escape') resetView(); });

renderer.domElement.addEventListener('pointermove', (event) => {
	renderer.domElement.style.cursor = pick(event) ? 'pointer' : 'grab';
});

// ---------------------------------------------------------------------------
// Errors (surfaced for verification)
// ---------------------------------------------------------------------------

const errors = [];
function recordError(msg) { errors.push(msg); }
window.addEventListener('error', (e) => recordError(String(e.message)));

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

let booted = false;
function finish() {
	if (booted) return;
	booted = true;
	document.getElementById('loading').classList.add('done');
	window.SHOWROOM_READY = true;
}

ALL.forEach(name => loadModel(name, CHARACTERS.includes(name)));

// ---------------------------------------------------------------------------
// Verification / debug API
// ---------------------------------------------------------------------------

window.showroom = {
	names: ALL,
	errors,
	textureFallbacks: () => textureFallbacks,
	debug: () => ({
		camera: camera.position.toArray(),
		target: controls.target.toArray(),
		transition: transition ? transition.pos.toArray() : null,
	}),
	clips: (name) => entries.get(name)?.clips.map(c => c.name) ?? [],
	focus: (name) => { const e = entries.get(name); if (e) focusEntry(e); },
	reset: () => resetView(),
	setLabels: (visible) => {
		for (const e of entries.values()) if (e.label) e.label.visible = visible;
	},
	setClip: (name, indexOrName) => {
		const e = entries.get(name);
		if (!e?.mixer) return false;
		const clip = typeof indexOrName === 'number' ? e.clips[indexOrName] : e.clips.find(c => c.name === indexOrName);
		if (!clip) return false;
		e.mixer.stopAllAction();
		e.mixer.clipAction(clip).play();
		return true;
	},
};

// ---------------------------------------------------------------------------
// Render loop
// ---------------------------------------------------------------------------

function animate() {
	requestAnimationFrame(animate);
	const now = performance.now();
	const dt = Math.min((now - lastTime) / 1000, 0.1);
	lastTime = now;

	for (const e of entries.values()) e.mixer?.update(dt);

	// smooth camera transitions
	if (transition) {
		const k = 1 - Math.pow(0.0001, dt); // frame-rate independent smoothing
		camera.position.lerp(transition.pos, k);
		controls.target.lerp(transition.target, k);
		if (camera.position.distanceTo(transition.pos) < 0.02) {
			camera.position.copy(transition.pos);
			controls.target.copy(transition.target);
			transition = null;
		}
	}

	controls.update();
	renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(window.innerWidth, window.innerHeight);
});