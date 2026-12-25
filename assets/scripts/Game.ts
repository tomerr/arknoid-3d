// Letter Breaker 3D — a Cocos Creator makeover of the classic Letter Breaker.
// All gameplay logic is simulated here in normalized game space (x/y 0..1,
// y down) exactly like the classic game; Cocos nodes are the presentation:
// extruded neon bricks, glossy ball + trail, tilting paddle, particles,
// camera sway/dolly and tweened UI. Gold and portal bricks are permanent
// fixtures and never block finishing a level.
import {
    _decorator, assetManager, AudioClip, AudioSource, Camera, Color, Component, DirectionalLight,
    EventKeyboard, EventTouch, Graphics, HorizontalTextAlignment, input, Input,
    KeyCode, Label, Layers, Material, Mesh, MeshRenderer, Node, primitives,
    sys, Texture2D, tween, Tween, UITransform, utils, Vec3, VerticalTextAlignment, view,
} from 'cc';

const { ccclass } = _decorator;

const API_BASE = 'https://letter-breaker-api.tomerr.workers.dev';
const MUSIC_URL = 'https://tomerr.github.io/arknoid/music3.m4a';
const VICTORY_URL = 'https://tomerr.github.io/arknoid/victory.m4a';
const SAVE_KEY = 'letter-breaker-3d-save-v1';
const GLUE_STICK_SECONDS = 5;
const EXTRA_LIFE_DROP_CHANCE = 0.03;

const POWERS: Record<string, { name: string; color: string; seconds: number }> = {
    S: { name: 'Shooting', color: '#ff5964', seconds: 18 },
    G: { name: 'Glue paddle', color: '#06d6a0', seconds: 20 },
    L: { name: 'Extra life', color: '#ff8fab', seconds: 0 },
    N: { name: 'Skip level', color: '#ffd23f', seconds: 0 },
    P: { name: 'Piercing ball', color: '#c77dff', seconds: 14 },
    W: { name: 'Wide paddle', color: '#4cc9f0', seconds: 20 },
    M: { name: 'Multi-ball', color: '#fb8500', seconds: 0 },
    B: { name: 'Big ball', color: '#ff006e', seconds: 16 },
};
const POWER_POOL = ['S', 'G', 'P', 'W', 'M', 'B', 'S', 'G', 'P', 'B', 'N'];
const BRICK_COLORS = ['#ff3355', '#ff7a00', '#ffcf00', '#35e065', '#00bfff', '#a03cff', '#ff2ea6', '#00e5ff'];
const SKINS = [
    { name: 'Classic', stars: 0, color: '#4361ee' },
    { name: 'Sunset', stars: 5, color: '#ff5964' },
    { name: 'Mint', stars: 12, color: '#06d6a0' },
    { name: 'Royal', stars: 22, color: '#7209b7' },
    { name: 'Gold', stars: 35, color: '#e9c46a' },
];

const LEVELS: string[][] = [
    ['1111.11111', '2222.22222', '3333.33333', '4444.44444', '5555.55555', '6666.66666'],
    ['1.1.1.1.1.', '.22.22222.', '33..333.33', '.44.44444.', '5.5.55.5.5', '666.666666', '..7.7777..'],
    ['8..1111..8', '.2.222222.', '33.8..8.33', '.4.444444.', '55.5555.55', '.6.666666.', '8..7777..8'],
    ['.1..22..1.', '11..222.11', '111.333111', '.44.44444.', '55..555.55', '666.66.666', '777.777777', '..8.88.8..'],
    ['9.11.111.9', '.222.2222.', '33.9..9.33', '4444.44444', '55.9..9.55', '.666.6666.'],
    ['...1..11..', '.1.111111.', '11.1111111', '.1.111111.', '...11111..', '...1111...', '....11....'],
    ['O..2222..O', '.3.333333.', '44.T..T.44', '.5.555555.', '66.6666.66', '.7.777777.'],
    ['1.2...4.5.', '.6.7.1.2.3', '4.5...7.1.', '.2.3.4.5.6', '7.1...3.4.', '.5.6.7.1.2'],
    ['88.8888888', '8..1111..8', '8..T22T2.8', '8..22222.8', '8..3333..8', '.4.444444.'],
    ['...11111..', '.2.222222.', '33.G..G.33', '.4.444444.', '55.5555.55', '.6.666666.'],
    ['1...11...1', '11..11..11', '111.111111', '.11.11111.', '..1.11.1..', '..1....1..'],
    ['C..3333..C', '.4.444444.', '55.TTT.55.', '.6.666666.', '77.7777.77', '.1.111111.'],
    ['O.88.888.O', '.111.1111.', '22.9..9.22', '.333.3333.', '44.T..T.44', '.555.5555.'],
    ['..1....1..', '.111..111.', '1111.11111', '1111.11111', '.111.1111.', '..11.111..', '...1.11...'],
    ['9.11.111.9', '.222.2222.', '33.T..T.33', '4444.44444', '55.G..G.55', '.666.6666.'],
    ['7777.77777', '7.88.888.7', '77.7..7.77', '.666.6666.', '5555..5555', '4444.44444', '3333..3333'],
    ['O.11.111.O', '.222.2222.', '3T33.33.3T', '.444.4444.', '5555.55555', '.666.6666.', '7777.77777'],
    ['8.88.888.8', '.111.1111.', '2222..2222', '.333.3333.', '4444..4444', '.555.5555.', '6666.66666', '7777.77777'],
    ['C.11.111.C', '.2T2.22.T2', '3333.33333', '.444.4444.', '5G55.55.G5', '.666.6666.', '7777.77777'],
    ['9.88.888.9', '.111.1111.', '22T2.2T.22', '.333.3333.', '4444.44444', '.555.5555.', '6666.66666'],
    ['1.23.332.1', '.444.4444.', '5555.55555', '.6T6.66.T6', '7777.77777', '.888.8888.', '1111.11111'],
    ['..11.111..', '.222.2222.', '3333.33333', '.444.4444.', '5555.55555', '.666.6666.', '7777.77777', '.888.8888.'],
    ['G.11.111.G', '.2C2.22.C2', '3333.33333', '.4T4.44.T4', '5555.55555', '.666.6666.', 'O777.777.O'],
    ['8888.88888', '8.11.111.8', '.222.2222.', '3333.33333', '.444.4444.', '55T5.5T.55', '.666.6666.', '7777.77777'],
    ['9.11.111.9', '.888.8888.', '33T3.3T.33', '.444.4444.', '55G5.5G.55', '.666.6666.', '7777.77777'],
];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function hexColor(hex: string, alpha = 255): Color {
    const n = parseInt(hex.slice(1), 16);
    return new Color((n >> 16) & 255, (n >> 8) & 255, n & 255, alpha);
}
function loadJSON<T>(key: string, fallback: T): T {
    try {
        const raw = sys.localStorage.getItem(key);
        return raw ? JSON.parse(raw) as T : fallback;
    } catch { return fallback; }
}
function saveJSON(key: string, value: unknown) {
    try { sys.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

interface Brick { x: number; y: number; w: number; h: number; color: string; kind: string; hp: number; alive: boolean; flash: number; node: Node; mat: Material; baseScale: Vec3; bornAt: number; }
interface Ball { x: number; y: number; vx: number; vy: number; r: number; stuck: boolean; glueTimer: number; portalCd: number; node: Node; mat: Material; glow: Node; trail: { node: Node; age: number }[]; }
interface LetterItem { letter: string; word: boolean; x: number; y: number; vy: number; spin: number; node: Node; }
interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; node: Node; }
interface Floater { label: Label; node: Node; age: number; life: number; }

@ccclass('Game')
export class Game extends Component {
    // ---- game state (normalized space, mirrors classic) ----
    private state = 'menu'; // menu | playing | paused | transition | over | win
    private gameMode = 'normal'; // normal | daily
    private level = 1;
    private score = 0;
    private lives = 3;
    private bricks: Brick[] = [];
    private balls: Ball[] = [];
    private letters: LetterItem[] = [];
    private lasers: { x: number; y: number; vy: number; node: Node }[] = [];
    private enemyShots: { x: number; y: number; vx: number; vy: number; node: Node }[] = [];
    private particles: Particle[] = [];
    private floaters: Floater[] = [];
    private boss: any = null;
    private paddle = { x: 0.5, targetX: 0.5, w: 0.19 };
    private timers: Record<string, number> = { S: 0, G: 0, P: 0, W: 0, B: 0 };
    private shrinkTimer = 0;
    private feverTimer = 0;
    private brickCombo = 0;
    private comboTimer = 0;
    private wordCollected = new Set<string>();
    private extraLifeDroppedThisLevel = false;
    private shootCooldown = 0;
    private shake = 0;
    private messageTimer = 0;
    private transitionTimer = 0;
    private transitionDuration = 0;
    private celebrating = false;
    private completingLevel = false;
    private levelStartAt = 0;
    private saveTimer = 0;
    private elapsed = 0;
    private keys = { left: false, right: false };
    private skinIndex = 0;
    private musicOn = true;
    private playerName = 'Player';

    // ---- scene ----
    private camera!: Camera;
    private worldH = 16;
    private camDist = 24;
    private arena = new Node('Arena');
    private entityRoot = new Node('Entities');
    private paddleNode!: Node;
    private paddleMat!: Material;
    private paddleStrip!: Node;
    private glueStrip!: Node;
    private cannons: Node[] = [];
    private thrusters: Node[] = [];
    private hudProgress: Graphics | null = null;
    private levelTotal = 1;
    private bossNode: Node | null = null;
    private bossHpFg: Node | null = null;
    private ballLight: Node | null = null;
    private meshes: Record<string, Mesh> = {};
    private materials = new Map<string, Material>();
    private textures = new Map<string, Texture2D>();
    private dragStart: { x: number; paddleX: number } | null = null;
    private bricksSinceLetter = 0;
    private uiRoot!: Node;
    private hud: Record<string, Label> = {};
    private panels: Record<string, Node> = {};
    private panelBody!: Label;
    private messageLabel!: Label;
    private titleLabel!: Label;
    private resumeBtn: Node | null = null;
    private buttons: { node: Node; panel: Node; x: number; y: number; w: number; h: number; onTap: () => void }[] = [];
    private musicSource: AudioSource | null = null;
    private victorySource: AudioSource | null = null;
    private audioCtx: any = null;

    onLoad() {
        this.skinIndex = clamp(Number(loadJSON('letter-breaker-3d-skin', 0)) || 0, 0, SKINS.length - 1);
        this.playerName = String(loadJSON('letter-breaker-3d-name', 'Player') || 'Player');
        this.musicOn = loadJSON('letter-breaker-3d-music', true) !== false;
        this.setupScene();
        this.buildArena();
        this.buildPaddle();
        this.buildUI();
        this.buildLevel(1);
        this.resetBall();
        this.showMenu();
        this.apiPost('/visit', { name: this.playerName });
        (globalThis as any).__letterBreakerReady = true;
    }

    onEnable() {
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.on(Input.EventType.MOUSE_UP, this.onMouseUp, this);
        input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    }
    onDisable() {
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
        input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
    }

    // ================= scene setup =================
    private setupScene() {
        try { (view as any).enableRetina(true); } catch { /* older engine */ }
        const scene = this.node.scene;
        const mainCamNode = scene.getChildByName('Main Camera');
        this.camera = (mainCamNode ? mainCamNode.getComponent(Camera) : scene.getComponentInChildren(Camera))!;
        this.camera.fov = 42;
        this.camera.near = 0.1;
        this.camera.far = 120;
        this.camera.clearColor = hexColor('#070b1e');
        const light = scene.getComponentInChildren(DirectionalLight);
        if (light) {
            light.illuminance = 65000;
            light.shadowEnabled = true;
            light.node.setRotationFromEuler(-52, -28, 0);
        }
        this.meshes = {
            box: utils.MeshUtils.createMesh(primitives.box()),
            sphere: utils.MeshUtils.createMesh(primitives.sphere(0.5, { segments: 24 })),
            capsule: utils.MeshUtils.createMesh(primitives.capsule(0.5, 0.5, 1, { segments: 20 })),
            cylinder: utils.MeshUtils.createMesh(primitives.cylinder(0.5, 0.5, 1, { radialSegments: 16 })),
            plane: utils.MeshUtils.createMesh(primitives.plane()),
            torus: utils.MeshUtils.createMesh(primitives.torus(0.5, 0.09, { radialSegments: 32, tubularSegments: 12 })),
        };
        this.arena.parent = this.node;
        this.entityRoot.parent = this.node;
        this.layout();
    }

    private layout() {
        const size = view.getVisibleSize();
        const aspect = size.width / Math.max(1, size.height);
        this.worldH = clamp(10 / Math.max(0.3, aspect), 12.5, 22);
        this.camDist = this.worldH * 1.38;
    }

    private wx(x: number) { return (x - 0.5) * 10; }
    private wy(y: number) { return (0.5 - y) * this.worldH; }

    private material(color: string, emissiveScale = 0.35, roughness = 0.32, metallic = 0.1): Material {
        const key = `${color}|${emissiveScale}|${roughness}|${metallic}`;
        let mat = this.materials.get(key);
        if (!mat) {
            mat = new Material();
            mat.initialize({ effectName: 'builtin-standard' });
            mat.setProperty('mainColor', hexColor(color));
            const e = hexColor(color);
            mat.setProperty('emissive', new Color(e.r, e.g, e.b, 255));
            mat.setProperty('emissiveScale', new Vec3(emissiveScale, emissiveScale, emissiveScale));
            mat.setProperty('roughness', roughness);
            mat.setProperty('metallic', metallic);
            this.materials.set(key, mat);
        }
        return mat;
    }

    private ownMaterial(color: string, emissiveScale = 0.4): Material {
        const mat = new Material();
        mat.initialize({ effectName: 'builtin-standard' });
        mat.setProperty('mainColor', hexColor(color));
        const e = hexColor(color);
        mat.setProperty('emissive', new Color(e.r, e.g, e.b, 255));
        mat.setProperty('emissiveScale', new Vec3(emissiveScale, emissiveScale, emissiveScale));
        mat.setProperty('roughness', 0.3);
        mat.setProperty('metallic', 0.15);
        return mat;
    }


    // ---- canvas-painted textures (reference-art look, no binary assets) ----
    private canvasTexture(key: string, w: number, h: number, draw: (ctx: any, w: number, h: number) => void): Texture2D {
        let tex = this.textures.get(key);
        if (tex) return tex;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        draw(ctx, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        if (key.startsWith('gem:') || key === 'ship') {
            for (let i = 0; i < data.length; i += 4) {
                for (let c = 0; c < 3; c++) data[i + c] = Math.round(255 * Math.pow(data[i + c] / 255, 2.0));
            }
        }
        tex = new Texture2D();
        tex.reset({ width: w, height: h, format: Texture2D.PixelFormat.RGBA8888 });
        tex.uploadData(new Uint8Array(data.buffer.slice(0)));
        (tex as any).flipY = true;
        try {
            tex.setFilters(Texture2D.Filter.LINEAR_MIPMAP_LINEAR, Texture2D.Filter.LINEAR);
            (tex as any).generateMipmaps?.();
        } catch { /* filtering optional */ }
        this.textures.set(key, tex);
        return tex;
    }

    private texMaterial(key: string, w: number, h: number, draw: (ctx: any, w: number, h: number) => void, emissiveScale = 0.9): Material {
        const mat = new Material();
        mat.initialize({ effectName: 'builtin-standard', technique: 1, defines: { USE_ALBEDO_MAP: true, USE_EMISSIVE_MAP: true } } as any);
        const tex = this.canvasTexture(key, w, h, draw);
        mat.setProperty('mainTexture', tex);
        mat.setProperty('emissiveMap', tex);
        mat.setProperty('mainColor', new Color(80, 80, 80, 255));
        mat.setProperty('emissive', new Color(255, 255, 255, 255));
        mat.setProperty('emissiveScale', new Vec3(emissiveScale, emissiveScale, emissiveScale));
        mat.setProperty('roughness', 0.9);
        mat.setProperty('metallic', 0);
        return mat;
    }

    private shade(hex: string, f: number): string {
        const n = parseInt(hex.slice(1), 16);
        const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
        const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
        const b = clamp(Math.round((n & 255) * f), 0, 255);
        return `rgb(${r},${g},${b})`;
    }
    private tint(hex: string, f: number): string {
        const n = parseInt(hex.slice(1), 16);
        const mix = (v: number) => clamp(Math.round(v + (255 - v) * f), 0, 255);
        return `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
    }
    private rr(ctx: any, x: number, y: number, w: number, h: number, r: number) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    private gemTexture(color: string, icon = ''): Texture2D {
        return this.canvasTexture(`gem:${color}:${icon}`, 512, 336, (ctx, w, h) => {
            ctx.clearRect(0, 0, w, h);
            ctx.shadowColor = color;
            ctx.shadowBlur = 18;
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, this.tint(color, 0.34));
            grad.addColorStop(0.35, this.tint(color, 0.08));
            grad.addColorStop(0.75, color);
            grad.addColorStop(1, this.shade(color, 0.52));
            ctx.fillStyle = grad;
            this.rr(ctx, 7, 7, w - 14, h - 14, 34);
            ctx.fill();
            ctx.shadowBlur = 0;
            // inner bevel
            const inner = ctx.createLinearGradient(0, 0, w, h);
            inner.addColorStop(0, 'rgba(255,255,255,0.22)');
            inner.addColorStop(0.45, 'rgba(255,255,255,0.06)');
            inner.addColorStop(1, 'rgba(0,0,0,0.28)');
            ctx.fillStyle = inner;
            this.rr(ctx, 22, 20, w - 44, h - 40, 26);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 4;
            this.rr(ctx, 22, 20, w - 44, h - 40, 26);
            ctx.stroke();
            // diagonal shine
            ctx.save();
            this.rr(ctx, 7, 7, w - 14, h - 14, 34);
            ctx.clip();
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            ctx.beginPath();
            ctx.moveTo(-40, h * 0.72);
            ctx.lineTo(w * 0.55, -30);
            ctx.lineTo(w * 0.86, -30);
            ctx.lineTo(w * 0.08, h * 0.72);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.beginPath();
            ctx.moveTo(w * 0.16, h + 10);
            ctx.lineTo(w * 0.95, h * 0.2);
            ctx.lineTo(w + 30, h * 0.2);
            ctx.lineTo(w * 0.42, h + 10);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            ctx.strokeStyle = this.tint(color, 0.5);
            ctx.lineWidth = 6;
            this.rr(ctx, 9, 9, w - 18, h - 18, 32);
            ctx.stroke();
            if (icon) {
                ctx.font = '900 84px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(0,0,0,0.55)';
                ctx.shadowBlur = 6;
                ctx.fillStyle = '#ffffff';
                ctx.fillText(icon, w / 2, h / 2 + 4);
                ctx.shadowBlur = 0;
            }
        });
    }

    private nebulaMaterial(): Material {
        return this.texMaterial('nebula', 1080, 1920, (ctx, w, h) => {
            const bg = ctx.createLinearGradient(0, 0, 0, h);
            bg.addColorStop(0, '#03051a');
            bg.addColorStop(0.55, '#070a2e');
            bg.addColorStop(1, '#12063a');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, w, h);
            const blobs: [number, number, number, string][] = [
                [0.82, 0.16, 0.42, 'rgba(0,180,255,0.34)'], [0.12, 0.34, 0.4, 'rgba(110,40,255,0.36)'],
                [0.88, 0.52, 0.38, 'rgba(255,40,170,0.26)'], [0.18, 0.68, 0.44, 'rgba(60,60,255,0.34)'],
                [0.55, 0.86, 0.5, 'rgba(140,40,255,0.3)'], [0.3, 0.1, 0.34, 'rgba(0,230,220,0.2)'],
            ];
            for (const [fx, fy, fr, col] of blobs) {
                const g = ctx.createRadialGradient(w * fx, h * fy, 0, w * fx, h * fy, w * fr);
                g.addColorStop(0, col);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, w, h);
            }
            for (let i = 0; i < 420; i++) {
                const x = Math.random() * w;
                const y = Math.random() * h;
                const r = Math.random() * 1.9 + 0.4;
                ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, 6.29);
                ctx.fill();
            }
            for (let i = 0; i < 26; i++) {
                const x = Math.random() * w;
                const y = Math.random() * h * 0.92;
                const len = 4 + Math.random() * 7;
                ctx.strokeStyle = 'rgba(200,240,255,0.55)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(x - len, y); ctx.lineTo(x + len, y);
                ctx.moveTo(x, y - len); ctx.lineTo(x, y + len);
                ctx.stroke();
            }
            // curved horizon + perspective grid floor
            const hy = h * 0.79;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(0, hy + 46);
            ctx.quadraticCurveTo(w / 2, hy - 46, w, hy + 46);
            ctx.lineTo(w, h);
            ctx.lineTo(0, h);
            ctx.closePath();
            const floor = ctx.createLinearGradient(0, hy, 0, h);
            floor.addColorStop(0, 'rgba(30,50,130,0.92)');
            floor.addColorStop(1, 'rgba(8,10,40,0.96)');
            ctx.fillStyle = floor;
            ctx.fill();
            ctx.clip();
            ctx.strokeStyle = 'rgba(90,190,255,0.45)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            for (let i = -10; i <= 10; i++) {
                ctx.moveTo(w / 2 + i * 45, hy - 30);
                ctx.lineTo(w / 2 + i * 190, h);
            }
            for (let y = hy + 12, step = 18; y < h; y += step, step *= 1.3) {
                ctx.moveTo(0, y + 40);
                ctx.quadraticCurveTo(w / 2, y - 40, w, y + 40);
            }
            ctx.stroke();
            ctx.restore();
            ctx.strokeStyle = 'rgba(150,230,255,0.95)';
            ctx.shadowColor = '#4cc9f0';
            ctx.shadowBlur = 24;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(0, hy + 46);
            ctx.quadraticCurveTo(w / 2, hy - 46, w, hy + 46);
            ctx.stroke();
            ctx.shadowBlur = 0;
        }, 1.0);
    }

    private shipMaterial(): Material {
        return this.texMaterial('ship', 640, 320, (ctx, w, h) => {
            ctx.clearRect(0, 0, w, h);
            const cx = w / 2;
            // thruster flames
            for (const fx of [0.24, 0.76]) {
                const x = w * fx;
                const flame = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.99);
                flame.addColorStop(0, 'rgba(255,255,255,0.98)');
                flame.addColorStop(0.35, 'rgba(80,220,255,0.9)');
                flame.addColorStop(1, 'rgba(0,90,255,0)');
                ctx.fillStyle = flame;
                ctx.beginPath();
                ctx.moveTo(x - 30, h * 0.62);
                ctx.quadraticCurveTo(x, h * 1.02, x + 30, h * 0.62);
                ctx.closePath();
                ctx.fill();
            }
            // hull
            ctx.shadowColor = 'rgba(0,200,255,0.95)';
            ctx.shadowBlur = 34;
            const hull = ctx.createLinearGradient(0, h * 0.22, 0, h * 0.72);
            hull.addColorStop(0, '#eaf6ff');
            hull.addColorStop(0.35, '#9fc4e8');
            hull.addColorStop(0.72, '#4a6fa5');
            hull.addColorStop(1, '#22355e');
            ctx.fillStyle = hull;
            ctx.beginPath();
            ctx.moveTo(w * 0.045, h * 0.52);
            ctx.quadraticCurveTo(w * 0.1, h * 0.26, cx, h * 0.24);
            ctx.quadraticCurveTo(w * 0.9, h * 0.26, w * 0.955, h * 0.52);
            ctx.quadraticCurveTo(w * 0.9, h * 0.7, cx, h * 0.72);
            ctx.quadraticCurveTo(w * 0.1, h * 0.7, w * 0.045, h * 0.52);
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(160,240,255,0.95)';
            ctx.lineWidth = 5;
            ctx.stroke();
            // canopy
            const canopy = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.58);
            canopy.addColorStop(0, '#c8fbff');
            canopy.addColorStop(0.5, '#19c8ff');
            canopy.addColorStop(1, '#0a5cff');
            ctx.fillStyle = canopy;
            ctx.beginPath();
            ctx.moveTo(w * 0.2, h * 0.5);
            ctx.quadraticCurveTo(cx, h * 0.27, w * 0.8, h * 0.5);
            ctx.quadraticCurveTo(cx, h * 0.6, w * 0.2, h * 0.5);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 3;
            ctx.stroke();
            // canopy hex dots
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            for (let i = 0; i < 26; i++) {
                const x = w * (0.27 + Math.random() * 0.46);
                const y = h * (0.38 + Math.random() * 0.13);
                ctx.beginPath();
                ctx.arc(x, y, 4.5, 0, 6.29);
                ctx.fill();
            }
            // light strips + pods
            ctx.fillStyle = '#54f0ff';
            ctx.shadowColor = '#00d5ff';
            ctx.shadowBlur = 18;
            this.rr(ctx, w * 0.16, h * 0.6, w * 0.2, 13, 7); ctx.fill();
            this.rr(ctx, w * 0.64, h * 0.6, w * 0.2, 13, 7); ctx.fill();
            for (const fx of [0.1, 0.9]) {
                const pod = ctx.createRadialGradient(w * fx - 10, h * 0.44, 4, w * fx, h * 0.52, 52);
                pod.addColorStop(0, '#ffffff');
                pod.addColorStop(0.55, '#8fb8dd');
                pod.addColorStop(1, '#2c4470');
                ctx.fillStyle = pod;
                ctx.beginPath();
                ctx.arc(w * fx, h * 0.52, 46, 0, 6.29);
                ctx.fill();
                ctx.fillStyle = '#54f0ff';
                ctx.beginPath();
                ctx.arc(w * fx, h * 0.52, 15, 0, 6.29);
                ctx.fill();
            }
            ctx.shadowBlur = 0;
        }, 1.0);
    }

    private orbMaterial(): Material {
        return this.texMaterial('orb', 384, 384, (ctx, w, h) => {
            ctx.clearRect(0, 0, w, h);
            const c = w / 2;
            const halo = ctx.createRadialGradient(c, c, 10, c, c, c);
            halo.addColorStop(0, 'rgba(255,255,255,1)');
            halo.addColorStop(0.28, 'rgba(150,240,255,0.98)');
            halo.addColorStop(0.52, 'rgba(40,160,255,0.9)');
            halo.addColorStop(0.74, 'rgba(170,60,255,0.55)');
            halo.addColorStop(1, 'rgba(255,40,180,0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(c, c, c, 0, 6.29);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,80,220,0.95)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(c, c, c * 0.62, 0.4, 5.4);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.95)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            let x = c * 0.62;
            let y = c * 0.55;
            ctx.moveTo(x, y);
            for (const [dx, dy] of [[26, 34], [-16, 22], [34, 30], [-12, 26], [22, 28]]) {
                x += dx; y += dy;
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }, 1.15);
    }

    private capsuleMaterial(color: string, letter = ''): Material {
        return this.texMaterial(`capsule:${color}:${letter}`, 288, 432, (ctx, w, h) => {
            ctx.clearRect(0, 0, w, h);
            ctx.shadowColor = color;
            ctx.shadowBlur = 26;
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, this.tint(color, 0.62));
            grad.addColorStop(0.45, color);
            grad.addColorStop(1, this.shade(color, 0.55));
            ctx.fillStyle = grad;
            this.rr(ctx, 18, 12, w - 36, h - 24, (w - 36) / 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 6;
            this.rr(ctx, 24, 18, w - 48, h - 36, (w - 48) / 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.42)';
            ctx.beginPath();
            ctx.ellipse(w * 0.36, h * 0.3, w * 0.13, h * 0.2, 0.25, 0, 6.29);
            ctx.fill();
            if (letter) {
                ctx.font = '900 118px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(0,0,0,0.6)';
                ctx.shadowBlur = 8;
                ctx.lineWidth = 10;
                ctx.strokeStyle = 'rgba(6,10,40,0.85)';
                ctx.strokeText(letter, w / 2, h / 2 + 6);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(letter, w / 2, h / 2 + 6);
                ctx.shadowBlur = 0;
            }
        }, 1.05);
    }

    private box(parent: Node, name: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, mat: Material): Node {
        const n = new Node(name);
        n.parent = parent;
        n.setPosition(x, y, z);
        n.setScale(sx, sy, sz);
        const r = n.addComponent(MeshRenderer);
        r.mesh = this.meshes.box;
        r.setSharedMaterial(mat, 0);
        r.shadowCastingMode = 1 as any;
        r.receiveShadow = true;
        return n;
    }

    private buildArena() {
        const H = this.worldH;
        // back wall + floor
        const back = this.box(this.arena, 'BackWall', 12.6, H + 3.4, 0.2, 0, 0, -1.35, this.nebulaMaterial());
        back.getComponent(MeshRenderer)!.shadowCastingMode = 0 as any;
        const floor = this.box(this.arena, 'Floor', 11.4, 0.18, 8.5, 0, -H / 2 - 0.1, 3.1, this.material('#101a52', 0.18, 0.55, 0.3));
        floor.getComponent(MeshRenderer)!.shadowCastingMode = 0 as any;
        // faint neon side edges only — open space like the reference
        const edgeMat = this.material('#00c8ff', 1.1);
        for (const side of [-1, 1]) {
            this.box(this.arena, 'SideEdge', 0.05, H, 0.05, side * 5.05, 0, 0.4, edgeMat);
        }
    }

    private buildPaddle() {
        this.paddleNode = new Node('Paddle');
        this.paddleNode.parent = this.entityRoot;
        this.paddleMat = this.ownMaterial('#00c8ff', 1.15);
        const body = new Node('Body');
        body.parent = this.paddleNode;
        body.name = 'PaddleBody';
        body.setRotationFromEuler(0, 0, 90);
        const r = body.addComponent(MeshRenderer);
        r.mesh = this.meshes.capsule;
        r.setSharedMaterial(this.paddleMat, 0);
        r.shadowCastingMode = 1 as any;
        this.box(this.paddleNode, 'Ship', 1, 1, 0.02, 0, -0.18, 0.34, this.shipMaterial());
        this.paddleStrip = this.box(this.paddleNode, 'Strip', 1, 0.07, 0.1, 0, 0.16, 0.3, this.material('#e0fbfc', 1.8));
        this.glueStrip = this.box(this.paddleNode, 'GlueStrip', 1, 0.06, 0.08, 0, 0.24, 0.26, this.material('#06d6a0', 1.8));
        this.glueStrip.active = false;
        for (let i = 0; i < 2; i++) {
            const c = new Node('Cannon');
            c.parent = this.paddleNode;
            c.setScale(0.13, 0.5, 0.13);
            const cr = c.addComponent(MeshRenderer);
            cr.mesh = this.meshes.cylinder;
            cr.setSharedMaterial(this.material('#ff5964', 0.9, 0.3, 0.6), 0);
            c.active = false;
            this.cannons.push(c);
        }
    }

    // ================= UI =================
    private uiNode(parent: Node, name: string, x: number, y: number, w: number, h: number): Node {
        const n = new Node(name);
        n.layer = Layers.Enum.UI_2D;
        n.parent = parent;
        n.setPosition(x, y, 0);
        const t = n.addComponent(UITransform);
        t.setContentSize(w, h);
        return n;
    }

    private label(parent: Node, text: string, x: number, y: number, size: number, color = '#ffffff', w = 640, h = 60, bold = true): Label {
        const n = this.uiNode(parent, 'Label', x, y, w, h);
        const l = n.addComponent(Label);
        l.string = text;
        l.fontSize = size;
        l.lineHeight = Math.round(size * 1.25);
        l.color = hexColor(color);
        l.horizontalAlign = HorizontalTextAlignment.CENTER;
        l.verticalAlign = VerticalTextAlignment.CENTER;
        l.isBold = bold;
        l.enableOutline = true;
        (l as any).outlineColor = new Color(5, 8, 28, 220);
        (l as any).outlineWidth = 3;
        return l;
    }

    private panel(parent: Node, name: string, w: number, h: number): Node {
        const n = this.uiNode(parent, name, 0, 0, w, h);
        const g = n.addComponent(Graphics);
        g.fillColor = new Color(13, 17, 48, 238);
        g.strokeColor = new Color(0, 245, 212, 160);
        g.lineWidth = 3;
        g.roundRect(-w / 2, -h / 2, w, h, 36);
        g.fill();
        g.stroke();
        return n;
    }

    private button(parent: Node, text: string, x: number, y: number, w: number, h: number, color: string, onTap: () => void, fontSize = 34): Node {
        const n = this.uiNode(parent, `Btn:${text}`, x, y, w, h);
        const g = n.addComponent(Graphics);
        const draw = (alpha: number) => {
            g.clear();
            const c = hexColor(color, alpha);
            g.fillColor = c;
            g.roundRect(-w / 2, -h / 2, w, h, h / 2);
            g.fill();
            g.fillColor = new Color(255, 255, 255, Math.round(alpha * 0.22));
            g.roundRect(-w / 2 + 6, 2, w - 12, h / 2 - 6, h / 4);
            g.fill();
        };
        draw(235);
        this.label(n, text, 0, 0, fontSize, '#ffffff', w, h);
        this.buttons.push({ node: n, panel: parent, x, y, w, h, onTap });
        n.on(Node.EventType.TOUCH_START, () => { draw(180); tween(n).to(0.08, { scale: new Vec3(0.96, 0.96, 1) }).start(); });
        n.on(Node.EventType.TOUCH_END, () => {
            draw(235);
            tween(n).to(0.12, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
            this.ensureAudio();
            onTap();
        });
        n.on(Node.EventType.TOUCH_CANCEL, () => { draw(235); n.setScale(1, 1, 1); });
        return n;
    }

    private comboBolt!: Node;

    private buildUI() {
        const scene = this.node.scene;
        let canvasNode = scene.getChildByName('Canvas');
        if (!canvasNode) {
            canvasNode = new Node('Canvas');
            canvasNode.layer = Layers.Enum.UI_2D;
            canvasNode.parent = scene;
            const t = canvasNode.addComponent(UITransform);
            t.setContentSize(720, 1280);
        }
        this.uiRoot = canvasNode;
        const W = 720;
        const H = 1280;
        // HUD — glass bar: SCORE+COMBO left, LEVEL badge center, hearts+pause right
        const bar = this.uiNode(this.uiRoot, 'HudBar', 0, H / 2 - 54, W, 108);
        const bg = bar.addComponent(Graphics);
        bg.fillColor = new Color(14, 30, 78, 245);
        bg.strokeColor = new Color(80, 220, 255, 255);
        bg.lineWidth = 5;
        bg.roundRect(-W / 2 + 8, -54, W - 16, 108, 20);
        bg.fill();
        bg.stroke();
        bg.fillColor = new Color(255, 255, 255, 26);
        bg.roundRect(-W / 2 + 16, 16, W - 32, 32, 16);
        bg.fill();
        const badge = this.uiNode(this.uiRoot, 'LevelBadge', 0, H / 2 - 62, 216, 132);
        const bd = badge.addComponent(Graphics);
        bd.fillColor = new Color(16, 22, 66, 235);
        bd.strokeColor = new Color(155, 48, 255, 210);
        bd.lineWidth = 6;
        bd.roundRect(-108, -69, 216, 138, 30);
        bd.fill();
        bd.stroke();
        bd.strokeColor = new Color(0, 229, 255, 200);
        bd.lineWidth = 2;
        bd.roundRect(-108, 38, 216, 31, 16);
        bd.stroke();
        this.hud.scoreTitle = this.label(bar, 'SCORE', -W / 2 + 108, 34, 25, '#9fd8ff', 190, 36);
        this.hud.scoreTitle.horizontalAlign = HorizontalTextAlignment.LEFT;
        this.hud.score = this.label(bar, '0', -W / 2 + 108, -4, 46, '#ffd23f', 200, 58);
        this.hud.score.horizontalAlign = HorizontalTextAlignment.LEFT;
        this.hud.combo = this.label(bar, '', -W / 2 + 108, -44, 27, '#ffffff', 210, 40);
        this.hud.combo.horizontalAlign = HorizontalTextAlignment.LEFT;
        this.comboBolt = this.uiNode(bar, 'ComboBolt', -W / 2 + 108, -66, 210, 24);
        const bolt = this.comboBolt.addComponent(Graphics);
        const zig = [[-96, -4], [-58, 5], [-40, -8], [-4, 3], [14, -9], [52, 2], [66, -5], [100, 16], [88, 24], [108, 40]];
        for (const [width, color] of [[9, new Color(255, 190, 0, 70)], [3, new Color(255, 236, 140, 255)]] as [number, Color][]) {
            bolt.lineWidth = width;
            bolt.strokeColor = color;
            bolt.moveTo(zig[0][0], zig[0][1]);
            for (const [x, y] of zig.slice(1)) bolt.lineTo(x, y);
            bolt.stroke();
        }
        this.comboBolt.active = false;
        this.hud.level = this.label(badge, 'LEVEL 1', 0, 40, 36, '#ffffff', 240, 50);
        const progNode = this.uiNode(badge, 'Progress', 0, 2, 190, 18);
        this.hudProgress = progNode.addComponent(Graphics);
        this.hud.stars = this.label(badge, '☆☆☆', 0, -40, 34, '#ffd23f', 200, 48);
        this.hud.lives = this.label(bar, '❤️❤️❤️', W / 2 - 172, 0, 29, '#ffffff', 150, 56);
        this.hud.lives.horizontalAlign = HorizontalTextAlignment.RIGHT;
        this.hud.powers = this.label(this.uiRoot, '', -W / 2 + 150, H / 2 - 168, 28, '#cfe8ff', 300, 44);
        this.hud.powers.horizontalAlign = HorizontalTextAlignment.LEFT;
        this.hud.word = this.label(this.uiRoot, '·····', -W / 2 + 110, -H / 2 + 44, 34, '#ffd23f', 220, 52);
        this.hud.word.horizontalAlign = HorizontalTextAlignment.LEFT;
        this.hud.fever = this.label(this.uiRoot, '', W / 2 - 130, -H / 2 + 44, 30, '#ff5964', 260, 52);
        this.messageLabel = this.label(this.uiRoot, '', 0, -90, 40, '#ffffff', 680, 64);
        this.button(this.uiRoot, '⏸', W / 2 - 56, H / 2 - 54, 72, 72, '#1b2a6b', () => {
            if (this.state === 'playing') this.pauseGame();
            else if (this.state === 'paused') this.resumeGame();
        }, 32);

        // Menu panel
        const menu = this.panel(this.uiRoot, 'MenuPanel', 640, 980);
        this.panels.menu = menu;
        this.label(menu, '✨ ARKANOID 3D ✨', 0, 400, 30, '#00f5d4', 600, 48);
        this.titleLabel = this.label(menu, 'LETTER\nBREAKER', 0, 285, 92, '#ffffff', 620, 230);
        this.label(menu, 'Swipe to move · tap to launch & shoot\nCatch falling letters for special powers!', 0, 140, 30, '#cfe8ff', 600, 96, false);
        const legend = ['S Shooting', 'G Glue', 'L Extra life', 'N Skip', 'P Piercing', 'W Wide', 'M Multi-ball', 'B Big ball'];
        legend.forEach((text, i) => {
            const letter = text[0];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const chip = this.uiNode(menu, 'Chip', col === 0 ? -150 : 150, 48 - row * 52, 280, 46);
            const g = chip.addComponent(Graphics);
            g.fillColor = new Color(255, 255, 255, 26);
            g.roundRect(-140, -23, 280, 46, 23);
            g.fill();
            this.label(chip, letter, -108, 0, 30, POWERS[letter].color, 48, 44);
            const t = this.label(chip, text.slice(2), 22, 0, 27, '#e8f4ff', 220, 44, false);
            t.horizontalAlign = HorizontalTextAlignment.LEFT;
        });
        this.resumeBtn = this.button(menu, '▶ Resume saved game', 0, -196, 500, 84, '#06d6a0', () => this.resumeSaved(), 36);
        this.button(menu, '▶ Start game', 0, -292, 500, 96, '#ff5964', () => this.startGame('normal', 1), 42);
        this.button(menu, '📅 Daily', -160, -392, 300, 76, '#4361ee', () => this.startGame('daily', 1), 32);
        this.button(menu, '🗺️ Levels', 160, -392, 300, 76, '#7209b7', () => this.showMap(), 32);
        this.button(menu, '🏆 Scores', -160, -478, 300, 76, '#fb8500', () => this.showScores(), 32);
        this.button(menu, '🎵 Music', 160, -478, 300, 76, '#00bbf9', () => this.toggleMusic(), 32);

        // Pause panel
        const pause = this.panel(this.uiRoot, 'PausePanel', 560, 640);
        this.panels.pause = pause;
        this.label(pause, '⏸ Paused', 0, 240, 56, '#ffffff', 520, 80);
        this.button(pause, '▶ Resume', 0, 120, 440, 88, '#06d6a0', () => this.resumeGame(), 38);
        this.button(pause, '🎨 Paddle skin', 0, 8, 440, 80, '#7209b7', () => this.cycleSkin(), 34);
        this.button(pause, '🎵 Music on/off', 0, -96, 440, 80, '#00bbf9', () => this.toggleMusic(), 34);
        this.button(pause, '↻ Restart level', 0, -200, 440, 80, '#fb8500', () => { this.hidePanels(); this.startGame(this.gameMode, this.level); }, 34);
        this.button(pause, '🏠 Main menu', 0, -304, 440, 80, '#4361ee', () => this.showMenu(), 34);
        pause.active = false;

        // Info panel (map / scores / game over / win)
        const info = this.panel(this.uiRoot, 'InfoPanel', 640, 900);
        this.panels.info = info;
        this.hud.infoTitle = this.label(info, '', 0, 380, 54, '#ffffff', 600, 80);
        this.panelBody = this.label(info, '', 0, 40, 32, '#e8f4ff', 600, 560, false);
        this.panelBody.verticalAlign = VerticalTextAlignment.TOP;
        this.button(info, '▶ Play', -160, -392, 300, 84, '#06d6a0', () => this.startGame('normal', 1), 36);
        this.button(info, '🏠 Menu', 160, -392, 300, 84, '#4361ee', () => this.showMenu(), 36);
        info.active = false;

        // Level-complete celebration panel
        const complete = this.panel(this.uiRoot, 'CompletePanel', 600, 520);
        complete.setPosition(0, 60, 0);
        this.panels.complete = complete;
        this.label(complete, '🏆', 0, 196, 84, '#ffd23f', 200, 110);
        this.hud.completeTitle = this.label(complete, 'LEVEL COMPLETE!', 0, 112, 52, '#ffffff', 560, 76);
        this.hud.completeStars = this.label(complete, '★★★', 0, 30, 88, '#ffd23f', 400, 116);
        this.hud.completeScore = this.label(complete, '', 0, -62, 40, '#9fd8ff', 560, 60);
        this.hud.completeTime = this.label(complete, '', 0, -122, 32, '#cfe8ff', 560, 52);
        this.label(complete, 'Next level starting…', 0, -196, 28, '#8fa8c8', 560, 44, false);
        complete.active = false;
    }

    private hidePanels() {
        for (const key of Object.keys(this.panels)) this.panels[key].active = false;
    }

    private popPanel(node: Node) {
        node.active = true;
        node.setScale(0.82, 0.82, 1);
        Tween.stopAllByTarget(node);
        tween(node).to(0.32, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }

    private showMenu() {
        this.state = 'menu';
        this.hidePanels();
        if (this.resumeBtn) this.resumeBtn.active = !!this.savedGame();
        this.popPanel(this.panels.menu);
        this.stopMusic();
    }

    private showInfo(title: string, body: string) {
        this.hidePanels();
        this.hud.infoTitle.string = title;
        this.panelBody.string = body;
        this.popPanel(this.panels.info);
    }

    private showMap() {
        const stars = loadJSON<Record<string, number>>('letter-breaker-3d-stars', {});
        const lines: string[] = [];
        for (let r = 0; r < 5; r++) {
            const cells: string[] = [];
            for (let c = 0; c < 5; c++) {
                const n = r * 5 + c + 1;
                const s = stars[String(n)] || 0;
                cells.push(`${n}${n % 5 === 0 ? '👾' : ''}${'★'.repeat(s)}`);
            }
            lines.push(cells.join('   '));
        }
        const total = Object.values(stars).reduce((a, b) => a + b, 0);
        this.showInfo('🗺️ Level map', `${lines.join('\n\n')}\n\n⭐ ${total} stars total\n🎨 Skin: ${SKINS[this.skinIndex].name}\n\nTap Play, or finish levels\nto earn up to 3★ each!`);
    }

    private async showScores() {
        this.showInfo('🏆 Leaderboard', 'Loading…');
        try {
            const res = await fetch(`${API_BASE}/leaderboard`);
            const data = await res.json();
            const rows = (data.scores || data.leaderboard || data || []) as any[];
            const lines = rows.slice(0, 10).map((r, i) => `${i + 1}. ${r.name || 'Player'} — ${r.score} (Lv ${r.level || '?'})`);
            this.panelBody.string = lines.length ? lines.join('\n') : 'No scores yet — be the first!';
        } catch {
            this.panelBody.string = 'Could not load the leaderboard.\nCheck your connection and try again.';
        }
    }

    private cycleSkin() {
        const stars = loadJSON<Record<string, number>>('letter-breaker-3d-stars', {});
        const total = Object.values(stars).reduce((a, b) => a + b, 0);
        for (let i = 1; i <= SKINS.length; i++) {
            const next = (this.skinIndex + i) % SKINS.length;
            if (total >= SKINS[next].stars) {
                this.skinIndex = next;
                saveJSON('letter-breaker-3d-skin', next);
                this.paddleMat.setProperty('mainColor', hexColor(SKINS[next].color));
                const e = hexColor(SKINS[next].color);
                this.paddleMat.setProperty('emissive', new Color(e.r, e.g, e.b, 255));
                this.showMessage(`🎨 Skin: ${SKINS[next].name}`, 1.6);
                return;
            }
        }
    }

    private showMessage(text: string, secs = 2) {
        this.messageLabel.string = text;
        this.messageTimer = secs;
        const n = this.messageLabel.node;
        n.setScale(0.7, 0.7, 1);
        Tween.stopAllByTarget(n);
        tween(n).to(0.22, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }

    // ================= input =================
    private screenToGameX(screenX: number): number {
        const frame = view.getFrameSize();
        return clamp(screenX / Math.max(1, frame.width), 0, 1);
    }
    private onTouchStart(e: EventTouch) {
        this.ensureAudio();
        if (this.state !== 'playing') return;
        // Relative drag: remember where the finger landed and where the
        // paddle is; sliding moves the paddle by the same distance.
        // A tap alone never moves the paddle.
        this.dragStart = { x: e.getLocationX(), paddleX: this.paddle.targetX };
        this.tapAction();
    }
    private onTouchMove(e: EventTouch) {
        if (this.state !== 'playing' || !this.dragStart) return;
        const frame = view.getFrameSize();
        const dx = (e.getLocationX() - this.dragStart.x) / Math.max(1, frame.width);
        this.paddle.targetX = clamp(this.dragStart.paddleX + dx * 1.25, 0, 1);
    }
    private onMouseMove(e: any) {
        if (this.state !== 'playing') return;
        this.paddle.targetX = this.screenToGameX(e.getLocationX());
    }
    private onKeyDown(e: EventKeyboard) {
        if (e.keyCode === KeyCode.ARROW_LEFT || e.keyCode === KeyCode.KEY_A) this.keys.left = true;
        if (e.keyCode === KeyCode.ARROW_RIGHT || e.keyCode === KeyCode.KEY_D) this.keys.right = true;
        if (e.keyCode === KeyCode.SPACE) {
            this.ensureAudio();
            if (this.state === 'playing') this.tapAction();
            else if (this.state === 'menu') this.startGame('normal', 1);
        }
        if (e.keyCode === KeyCode.KEY_P || e.keyCode === KeyCode.ESCAPE) {
            if (this.state === 'playing') this.pauseGame();
            else if (this.state === 'paused') this.resumeGame();
        }
        if (e.keyCode === KeyCode.KEY_M) this.toggleMusic();
    }
    private onKeyUp(e: EventKeyboard) {
        if (e.keyCode === KeyCode.ARROW_LEFT || e.keyCode === KeyCode.KEY_A) this.keys.left = false;
        if (e.keyCode === KeyCode.ARROW_RIGHT || e.keyCode === KeyCode.KEY_D) this.keys.right = false;
    }
    private onTouchEnd(e: EventTouch) { this.dragStart = null; this.hitButtons(e.getLocationX(), e.getLocationY()); }
    private onMouseUp(e: any) { this.hitButtons(e.getLocationX(), e.getLocationY()); }
    private hitButtons(screenX: number, screenY: number) {
        // Touch locations are CSS pixels with a bottom-left origin.
        const frame = view.getFrameSize();
        const uiX = (screenX / Math.max(1, frame.width) - 0.5) * 720;
        const uiY = (screenY / Math.max(1, frame.height) - 0.5) * (720 * frame.height / Math.max(1, frame.width));
        for (const b of [...this.buttons].reverse()) {
            if (!b.node.active || !b.panel.active) continue;
            if (Math.abs(uiX - b.x) <= b.w / 2 && Math.abs(uiY - b.y) <= b.h / 2) {
                this.ensureAudio();
                tween(b.node).to(0.07, { scale: new Vec3(0.95, 0.95, 1) })
                    .to(0.14, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
                b.onTap();
                return;
            }
        }
    }
    private tapAction() {
        if (!this.launchBall() && this.timers.S > 0 && this.shootCooldown <= 0) this.shoot();
    }

    // ================= game flow =================
    private paddleY() { return 0.925; }
    private paddleWidth() {
        let w = this.paddle.w * (this.timers.W > 0 ? 1.55 : 1);
        if (this.shrinkTimer > 0) w *= 0.62;
        return w;
    }
    private ballRadius(ball: Ball) { return ball.r * (this.timers.B > 0 ? 1.9 : 1); }
    private isFixture(b: Brick) { return b.kind === 'gold' || b.kind === 'portal'; }

    private dailyPattern(): string[] {
        const seedText = new Date().toISOString().slice(0, 10);
        let seed = 2166136261;
        for (const ch of seedText) { seed ^= ch.charCodeAt(0); seed = Math.imul(seed, 16777619); }
        const rand = () => {
            seed = Math.imul(seed ^ (seed >>> 15), 2246822519);
            seed ^= seed >>> 13;
            return ((seed >>> 0) % 10000) / 10000;
        };
        const rows: string[] = [];
        for (let r = 0; r < 7; r++) {
            let row = '';
            for (let c = 0; c < 5; c++) {
                const roll = rand();
                row += roll < 0.14 ? '.' : roll < 0.20 ? '8' : roll < 0.25 ? 'T' : String(1 + Math.floor(rand() * 7));
            }
            const full = row + [...row].reverse().join('');
            rows.push(full.slice(0, 4) + '.' + full.slice(5));
        }
        return rows;
    }

    private startGame(mode: string, startLevel: number) {
        this.ensureAudio();
        this.gameMode = mode;
        this.level = startLevel;
        this.score = 0;
        this.lives = 3;
        this.wordCollected.clear();
        this.clearEntities();
        this.buildLevel(this.level);
        this.resetBall();
        this.hidePanels();
        this.state = 'playing';
        this.startMusic();
        this.showMessage(mode === 'daily' ? '📅 Daily challenge — tap to launch!' : `Level ${this.level} — tap to launch! 🚀`, 2);
        this.updateHUD();
    }

    private clearEntities() {
        for (const b of this.bricks) b.node.destroy();
        for (const b of this.balls) { b.node.destroy(); for (const t of b.trail) t.node.destroy(); }
        for (const l of this.letters) l.node.destroy();
        for (const l of this.lasers) l.node.destroy();
        for (const s of this.enemyShots) s.node.destroy();
        for (const p of this.particles) p.node.destroy();
        for (const f of this.floaters) f.node.destroy();
        if (this.bossNode) { this.bossNode.destroy(); this.bossNode = null; this.bossHpFg = null; }
        this.bricks = []; this.balls = []; this.letters = []; this.lasers = [];
        this.enemyShots = []; this.particles = []; this.floaters = [];
        this.boss = null;
        this.timers = { S: 0, G: 0, P: 0, W: 0, B: 0 };
        this.shrinkTimer = 0; this.feverTimer = 0; this.brickCombo = 0;
    }

    private buildLevel(n: number) {
        for (const b of this.bricks) b.node.destroy();
        for (const l of this.letters) l.node.destroy();
        for (const l of this.lasers) l.node.destroy();
        for (const s of this.enemyShots) s.node.destroy();
        if (this.bossNode) { this.bossNode.destroy(); this.bossNode = null; this.bossHpFg = null; }
        this.bricks = []; this.letters = []; this.lasers = []; this.enemyShots = [];
        this.levelStartAt = this.elapsed;
        this.extraLifeDroppedThisLevel = false;
        this.boss = null;
        const pattern = this.gameMode === 'daily' ? this.dailyPattern() : LEVELS[(n - 1) % LEVELS.length];
        if (this.gameMode === 'normal' && n % 5 === 0) {
            const tier = n / 5;
            this.boss = { x: 0.5, y: 0.085, w: 0.34, h: 0.052, hp: 14 + tier * 10, maxHp: 14 + tier * 10, vx: 0.10 + tier * 0.035, flash: 0, shootTimer: 2.2, tier };
            this.buildBossNode();
        }
        const cols = 10;
        const marginX = 0.045;
        const top = this.boss ? 0.185 : 0.148;
        const bw = (1 - marginX * 2) / cols;
        const bh = 0.034;
        const specialColors: Record<string, string> = { explosive: '#e63946', portal: '#00f5d4', magnet: '#7209b7', curse: '#3a0ca3' };
        pattern.forEach((row, r) => {
            [...row.padEnd(cols, '.')].forEach((ch, c) => {
                if (ch === '.') return;
                const kind = ch === '8' ? 'silver' : ch === '9' ? 'gold' : ch === 'T' ? 'explosive'
                    : ch === 'O' ? 'portal' : ch === 'G' ? 'magnet' : ch === 'C' ? 'curse' : 'normal';
                const color = kind === 'silver' ? '#c0c8d8' : kind === 'gold' ? '#e9c46a'
                    : specialColors[kind] || BRICK_COLORS[(Number(ch) - 1) % BRICK_COLORS.length];
                const brick: Brick = {
                    x: marginX + c * bw, y: top + r * (bh + 0.006), w: bw - 0.006, h: bh,
                    color, kind, hp: kind === 'silver' ? 2 : (kind === 'gold' || kind === 'portal') ? 999 : 1,
                    alive: true, flash: 0, node: null as any, mat: null as any,
                    baseScale: new Vec3(1, 1, 1), bornAt: this.elapsed + (c + r) * 0.035,
                };
                this.makeBrickNode(brick);
                this.bricks.push(brick);
            });
        });
        this.levelTotal = Math.max(1, this.bricks.filter((b) => b.kind !== 'gold' && b.kind !== 'portal').length);
    }

    private makeBrickNode(brick: Brick) {
        const node = new Node('Brick');
        node.parent = this.entityRoot;
        const sx = brick.w * 10;
        const sy = brick.h * this.worldH;
        brick.baseScale = new Vec3(sx, sy, 0.18);
        node.setPosition(this.wx(brick.x + brick.w / 2), this.wy(brick.y + brick.h / 2), 0);
        node.setScale(0.01, 0.01, 0.01);
        const metallic = brick.kind === 'gold' || brick.kind === 'silver' ? 0.85 : 0.15;
        brick.mat = new Material();
        brick.mat.initialize({ effectName: 'builtin-standard', technique: 1, defines: { USE_ALBEDO_MAP: true, USE_EMISSIVE_MAP: true } } as any);
        const icons: Record<string, string> = { gold: '★', explosive: '💣', portal: '🌀', magnet: '🧲', curse: '☠️', silver: '2' };
        brick.mat.setProperty('mainTexture', this.gemTexture(brick.color, icons[brick.kind] || ''));
        brick.mat.setProperty('emissiveMap', this.gemTexture(brick.color, icons[brick.kind] || ''));
        brick.mat.setProperty('mainColor', new Color(12, 12, 12, 255));
        brick.mat.setProperty('emissive', new Color(255, 255, 255, 255));
        brick.mat.setProperty('emissiveScale', new Vec3(0.88, 0.88, 0.88));
        brick.mat.setProperty('roughness', 0.85);
        brick.mat.setProperty('metallic', 0);
        const r = node.addComponent(MeshRenderer);
        r.mesh = this.meshes.box;
        r.setSharedMaterial(brick.mat, 0);
        r.shadowCastingMode = 1 as any;
        r.receiveShadow = true;
        brick.node = node;
        // flip-in entrance
        const delay = Math.max(0, brick.bornAt - this.elapsed);
        tween(node)
            .delay(delay)
            .to(0.42, { scale: brick.baseScale, eulerAngles: new Vec3(0, 0, 0) }, { easing: 'backOut' })
            .start();
        node.setRotationFromEuler(-95, 0, 0);
    }

    private buildBossNode() {
        const node = new Node('Boss');
        node.parent = this.entityRoot;
        const body = this.box(node, 'BossBody', this.boss.w * 10, this.boss.h * this.worldH, 0.9, 0, 0, 0, this.ownMaterial('#9d0208', 0.55));
        body.setScale(this.boss.w * 10, this.boss.h * this.worldH, 0.9);
        const ln = this.uiNode(node, 'BossFace', 0, 0, 160, 160);
        ln.setPosition(0, 0, 0.55);
        ln.setScale(0.014, 0.014, 1);
        const l = ln.addComponent(Label);
        l.string = '👾';
        l.fontSize = 120;
        l.lineHeight = 130;
        l.horizontalAlign = HorizontalTextAlignment.CENTER;
        const barW = this.boss.w * 10;
        this.box(node, 'HpBg', barW, 0.16, 0.06, 0, this.boss.h * this.worldH / 2 + 0.42, 0.3, this.material('#220a12', 0.2));
        this.bossHpFg = this.box(node, 'HpFg', barW, 0.13, 0.07, 0, this.boss.h * this.worldH / 2 + 0.42, 0.32, this.ownMaterial('#06d6a0', 1.2));
        this.bossNode = node;
        node.setScale(0.01, 0.01, 0.01);
        tween(node).to(0.55, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }

    private makeBallNode(ball: Ball) {
        const node = new Node('Ball');
        node.parent = this.entityRoot;
        ball.mat = this.orbMaterial();
        const r = node.addComponent(MeshRenderer);
        r.mesh = this.meshes.box;
        r.setSharedMaterial(ball.mat, 0);
        r.shadowCastingMode = 1 as any;
        const glow = new Node('Glow');
        glow.parent = node;
        ball.node = node;
        ball.glow = glow;
    }

    private resetBall() {
        for (const b of this.balls) { b.node.destroy(); for (const t of b.trail) t.node.destroy(); }
        const ball: Ball = {
            x: this.paddle.x, y: this.paddleY() - 0.022, vx: 0, vy: 0, r: 0.013,
            stuck: true, glueTimer: 0, portalCd: 0, node: null as any, mat: null as any, glow: null as any, trail: [],
        };
        this.makeBallNode(ball);
        this.balls = [ball];
    }

    private releaseBall(ball: Ball, auto: boolean): boolean {
        if (!ball || !ball.stuck) return false;
        const wasGlued = ball.glueTimer > 0;
        ball.stuck = false;
        ball.glueTimer = 0;
        const rel = clamp((ball.x - this.paddle.x) / (this.paddleWidth() / 2), -1, 1);
        const angle = wasGlued ? -Math.PI / 2 + rel * 1.05 : -Math.PI / 2 + (Math.random() * 0.5 - 0.25);
        const speed = clamp(Math.hypot(ball.vx, ball.vy) || (0.56 + this.level * 0.03), 0.5, 1.05);
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        ball.y = this.paddleY() - this.ballRadius(ball) - 0.002;
        this.sfx('launch');
        if (auto) this.showMessage('🧲 Glue released!', 0.9);
        return true;
    }

    private launchBall(): boolean {
        const stuck = this.balls.find((b) => b.stuck);
        return stuck ? this.releaseBall(stuck, false) : false;
    }

    private shoot() {
        this.shootCooldown = 0.22;
        const pw = this.paddleWidth();
        for (const off of [-0.42, 0.42]) {
            const node = new Node('Laser');
            node.parent = this.entityRoot;
            node.setScale(0.09, 0.55, 0.09);
            const r = node.addComponent(MeshRenderer);
            r.mesh = this.meshes.cylinder;
            r.setSharedMaterial(this.material('#ff5964', 1.9), 0);
            this.lasers.push({ x: this.paddle.x + off * pw, y: this.paddleY() - 0.02, vy: -1.5, node });
        }
        this.sfx('shoot');
    }

    private pauseGame() {
        if (this.state !== 'playing') return;
        this.state = 'paused';
        this.popPanel(this.panels.pause);
        this.saveGame();
    }
    private resumeGame() {
        if (this.state !== 'paused') return;
        this.hidePanels();
        this.state = 'playing';
    }

    private nextLevel(skipped: boolean) {
        const finished = this.level;
        this.recordLevelFinished(finished);
        this.awardStars(finished);
        this.celebrating = true;
        this.state = 'transition';
        this.transitionDuration = 3.4;
        this.transitionTimer = this.transitionDuration;
        this.confettiSplash(true);
        this.playVictory();
        const secs = Math.round(this.elapsed - this.levelStartAt);
        const stars = skipped ? 0 : secs < 75 ? 3 : secs < 140 ? 2 : 1;
        this.hud.completeTitle.string = skipped ? `LEVEL ${finished} SKIPPED` : `LEVEL ${finished} COMPLETE!`;
        this.hud.completeStars.string = '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars);
        this.hud.completeScore.string = `Score ${this.score.toLocaleString('en-US')}`;
        this.hud.completeTime.string = skipped ? '' : `Time ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}  ·  +200 bonus`;
        this.popPanel(this.panels.complete);
        const starNode = this.hud.completeStars.node;
        starNode.setScale(0.2, 0.2, 1);
        tween(starNode).delay(0.25).to(0.5, { scale: new Vec3(1.15, 1.15, 1) }, { easing: 'backOut' })
            .to(0.18, { scale: new Vec3(1, 1, 1) }).start();
        this.sfx('trumpet');
    }

    private finishTransition() {
        this.celebrating = false;
        if (this.panels.complete) this.panels.complete.active = false;
        this.stopVictory();
        if (this.gameMode === 'daily') {
            this.gameOver(true);
            return;
        }
        if (this.level >= 25) {
            this.gameOver(true);
            return;
        }
        this.level += 1;
        this.buildLevel(this.level);
        this.resetBall();
        this.state = 'playing';
        this.startMusic();
        this.showMessage(this.boss ? `👾 BOSS LEVEL ${this.level} — tap to launch!` : `Level ${this.level} — tap to launch!`, 1.8);
        this.updateHUD();
        this.saveGame();
    }

    private awardStars(finished: number) {
        if (this.gameMode !== 'normal') return;
        const secs = this.elapsed - this.levelStartAt;
        const stars = secs < 75 ? 3 : secs < 140 ? 2 : 1;
        const all = loadJSON<Record<string, number>>('letter-breaker-3d-stars', {});
        all[String(finished)] = Math.max(all[String(finished)] || 0, stars);
        saveJSON('letter-breaker-3d-stars', all);
    }

    private gameOver(won: boolean) {
        this.state = won ? 'win' : 'over';
        this.stopMusic();
        this.clearSave();
        this.submitScore();
        const best = Math.max(this.score, Number(loadJSON('letter-breaker-3d-best', 0)) || 0);
        saveJSON('letter-breaker-3d-best', best);
        if (won) this.confettiSplash(true);
        this.showInfo(
            won ? '🏆 YOU WIN!' : '💥 Out of lives',
            `Final score ${this.score}\nReached level ${this.level}\nBest score ${best}\n\n${won ? 'You broke every letter. Legend! 🎉' : 'The letters win this round…'}`,
        );
        this.updateHUD();
    }

    private loseBall() {
        if (this.lives > 0) {
            this.lives -= 1;
            this.brickCombo = 0;
            this.resetBall();
            this.showMessage(this.lives === 0 ? 'Last life!' : `${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left`, 2);
            this.sfx('lose');
        } else {
            this.gameOver(false);
        }
        this.updateHUD();
    }

    private checkLevelComplete(): boolean {
        if (this.completingLevel || this.state !== 'playing') return false;
        const bricksDone = this.bricks.every((b) => !b.alive || this.isFixture(b));
        if (bricksDone && (!this.boss || this.boss.hp <= 0)) {
            this.completingLevel = true;
            this.score += 200;
            for (const b of this.balls) { b.vx = 0; b.vy = 0; b.stuck = true; b.glueTimer = 0; }
            this.nextLevel(false);
            this.completingLevel = false;
            return true;
        }
        return false;
    }

    // ================= update =================
    update(dtRaw: number) {
        const dt = Math.min(dtRaw, 0.05);
        this.elapsed += dt;
        this.layout();
        if (this.messageTimer > 0) {
            this.messageTimer -= dt;
            if (this.messageTimer <= 0) this.messageLabel.string = '';
        }
        this.updateParticles(dt);
        this.updateFloaters(dt);

        if (this.state === 'transition') {
            this.transitionTimer -= dt;
            if (Math.random() < dt * 2.2) this.confettiSplash(false);
            if (this.transitionTimer <= 0) this.finishTransition();
        } else if (this.state === 'playing') {
            this.updatePlaying(dt);
        }
        this.syncVisuals(dt);
        this.updateCamera(dt);
    }

    private updatePlaying(dt: number) {
        // Checked every frame so a resumed save with only fixtures left completes.
        if (this.checkLevelComplete()) return;
        for (const k of Object.keys(this.timers)) this.timers[k] = Math.max(0, this.timers[k] - dt);
        this.shrinkTimer = Math.max(0, this.shrinkTimer - dt);
        this.shootCooldown = Math.max(0, this.shootCooldown - dt);
        if (this.feverTimer > 0) this.feverTimer -= dt;
        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) this.brickCombo = 0;
        }

        const pw = this.paddleWidth();
        if (this.keys.left) this.paddle.targetX -= dt * 1.15;
        if (this.keys.right) this.paddle.targetX += dt * 1.15;
        this.paddle.targetX = clamp(this.paddle.targetX, pw / 2, 1 - pw / 2);
        this.paddle.x = lerp(this.paddle.x, this.paddle.targetX, 1 - Math.exp(-dt / 0.045));

        // boss
        if (this.boss && this.boss.hp > 0) {
            const boss = this.boss;
            boss.x += boss.vx * dt;
            if (boss.x < boss.w / 2 + 0.03 || boss.x > 1 - boss.w / 2 - 0.03) boss.vx *= -1;
            boss.x = clamp(boss.x, boss.w / 2 + 0.03, 1 - boss.w / 2 - 0.03);
            boss.flash = Math.max(0, boss.flash - dt);
            boss.shootTimer -= dt;
            if (boss.shootTimer <= 0) {
                boss.shootTimer = Math.max(1.1, 2.4 - boss.tier * 0.25);
                const node = new Node('EnemyShot');
                node.parent = this.entityRoot;
                node.setScale(0.3, 0.3, 0.3);
                const r = node.addComponent(MeshRenderer);
                r.mesh = this.meshes.sphere;
                r.setSharedMaterial(this.material('#ff006e', 1.7), 0);
                const dx = this.paddle.x - boss.x;
                const dy = this.paddleY() - (boss.y + 0.04);
                const len = Math.hypot(dx, dy) || 1;
                this.enemyShots.push({ x: boss.x, y: boss.y + 0.04, vx: dx / len * 0.34, vy: dy / len * 0.34, node });
                this.sfx('enemy');
            }
        }
        // enemy shots
        for (let i = this.enemyShots.length - 1; i >= 0; i--) {
            const s = this.enemyShots[i];
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            if (Math.abs(s.y - this.paddleY()) < 0.018 && Math.abs(s.x - this.paddle.x) < pw / 2) {
                this.burst(s.x, s.y, '#ff006e', 18);
                this.shrinkTimer = Math.max(this.shrinkTimer, 4);
                this.showMessage('💥 Paddle hit — shrunk!', 1.4);
                this.sfx('curse');
                s.node.destroy();
                this.enemyShots.splice(i, 1);
            } else if (s.y > 1.05 || s.x < -0.05 || s.x > 1.05) {
                s.node.destroy();
                this.enemyShots.splice(i, 1);
            }
        }

        // balls
        const steps = 3;
        const sdt = dt / steps;
        for (let step = 0; step < steps; step++) {
            for (const ball of [...this.balls]) {
                if (ball.stuck) {
                    ball.x = clamp(ball.x, this.paddle.x - pw / 2 + 0.01, this.paddle.x + pw / 2 - 0.01);
                    if (ball.glueTimer > 0) {
                        ball.glueTimer -= sdt;
                        if (ball.glueTimer <= 0) this.releaseBall(ball, true);
                    }
                    continue;
                }
                ball.portalCd = Math.max(0, ball.portalCd - sdt);
                // magnet bricks bend the ball
                for (const brick of this.bricks) {
                    if (!brick.alive || brick.kind !== 'magnet') continue;
                    const dx = brick.x + brick.w / 2 - ball.x;
                    const dy = brick.y + brick.h / 2 - ball.y;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < 0.045 && d2 > 0.0004) {
                        const d = Math.sqrt(d2);
                        ball.vx += (dx / d) * sdt * 0.55;
                        ball.vy += (dy / d) * sdt * 0.55;
                        const sp = Math.hypot(ball.vx, ball.vy);
                        const cap = 1.05;
                        if (sp > cap) { ball.vx *= cap / sp; ball.vy *= cap / sp; }
                    }
                }
                ball.x += ball.vx * sdt;
                ball.y += ball.vy * sdt;
                const br = this.ballRadius(ball);
                if (ball.x < 0.045 + br) { ball.x = 0.045 + br; ball.vx = Math.abs(ball.vx); this.sfx('wall'); }
                if (ball.x > 0.955 - br) { ball.x = 0.955 - br; ball.vx = -Math.abs(ball.vx); this.sfx('wall'); }
                if (ball.y < 0.055 + br) { ball.y = 0.055 + br; ball.vy = Math.abs(ball.vy); this.sfx('wall'); }

                // paddle bounce / glue catch
                if (ball.vy > 0 && ball.y + br >= this.paddleY() - 0.008 && ball.y < this.paddleY() + 0.03
                    && Math.abs(ball.x - this.paddle.x) <= pw / 2 + br * 0.6) {
                    if (this.timers.G > 0) {
                        ball.stuck = true;
                        ball.glueTimer = GLUE_STICK_SECONDS;
                        ball.y = this.paddleY() - br - 0.002;
                        this.showMessage('🧲 Glued! Tap to release · auto in 5s', 1.4);
                        this.sfx('glue');
                    } else {
                        const rel = clamp((ball.x - this.paddle.x) / (pw / 2), -1, 1);
                        const angle = -Math.PI / 2 + rel * 1.12;
                        const speed = Math.min(1.05, Math.hypot(ball.vx, ball.vy) * 1.012 + 0.004);
                        ball.vx = Math.cos(angle) * speed;
                        ball.vy = Math.sin(angle) * speed;
                        ball.y = this.paddleY() - br - 0.002;
                        this.sfx('paddle');
                        this.burst(ball.x, this.paddleY(), SKINS[this.skinIndex].color, 5);
                    }
                }

                // bricks
                for (const brick of this.bricks) {
                    if (!brick.alive) continue;
                    if (ball.x + br < brick.x || ball.x - br > brick.x + brick.w
                        || ball.y + br < brick.y || ball.y - br > brick.y + brick.h) continue;
                    if (brick.kind === 'portal' && ball.portalCd <= 0) {
                        const other = this.bricks.find((b) => b !== brick && b.alive && b.kind === 'portal');
                        if (other) {
                            ball.x = other.x + other.w / 2;
                            ball.y = other.y + other.h + br + 0.01;
                            ball.vy = Math.abs(ball.vy);
                            ball.portalCd = 0.8;
                            this.burst(ball.x, ball.y, '#00f5d4', 16);
                            this.sfx('power');
                            break;
                        }
                    }
                    const piercing = this.timers.P > 0 && !this.isFixture(brick);
                    if (!piercing) {
                        const overlapLeft = (ball.x + br) - brick.x;
                        const overlapRight = (brick.x + brick.w) - (ball.x - br);
                        const overlapTop = (ball.y + br) - brick.y;
                        const overlapBottom = (brick.y + brick.h) - (ball.y - br);
                        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
                        if (minOverlap === overlapLeft || minOverlap === overlapRight) ball.vx *= -1;
                        else ball.vy *= -1;
                    }
                    if (this.timers.B > 0 && !this.isFixture(brick)) {
                        const cx = brick.x + brick.w / 2;
                        const cy = brick.y + brick.h / 2;
                        const victims = this.bricks
                            .filter((b) => b.alive && !this.isFixture(b))
                            .sort((a, b2) => {
                                const da = (a.x + a.w / 2 - cx) ** 2 + (a.y + a.h / 2 - cy) ** 2;
                                const db = (b2.x + b2.w / 2 - cx) ** 2 + (b2.y + b2.h / 2 - cy) ** 2;
                                return da - db;
                            })
                            .slice(0, 4);
                        for (const v of victims) { v.hp = 1; this.hitBrick(v); }
                        this.shake = Math.min(1, this.shake + 0.7);
                    } else {
                        this.hitBrick(brick);
                    }
                    if (!piercing) break;
                }

                // boss collision
                if (this.boss && this.boss.hp > 0) {
                    const boss = this.boss;
                    if (Math.abs(ball.x - boss.x) < boss.w / 2 + br && Math.abs(ball.y - boss.y) < boss.h / 2 + br) {
                        ball.vy = ball.y < boss.y ? -Math.abs(ball.vy) : Math.abs(ball.vy);
                        this.damageBoss(1, ball.x);
                    }
                }

                if (ball.y - br > 1.02) {
                    ball.node.destroy();
                    for (const t of ball.trail) t.node.destroy();
                    this.balls = this.balls.filter((b) => b !== ball);
                    if (this.balls.length === 0 && this.state === 'playing') this.loseBall();
                }
            }
        }

        // lasers
        for (let i = this.lasers.length - 1; i >= 0; i--) {
            const laser = this.lasers[i];
            const prevY = laser.y;
            laser.y += laser.vy * dt;
            let consumed = laser.y < 0.05;
            if (!consumed && this.boss && this.boss.hp > 0
                && Math.abs(laser.x - this.boss.x) < this.boss.w / 2 && laser.y < this.boss.y + this.boss.h / 2 && prevY > this.boss.y - this.boss.h / 2) {
                this.damageBoss(1, laser.x);
                consumed = true;
            }
            if (!consumed) {
                for (const brick of this.bricks) {
                    if (!brick.alive || this.isFixture(brick)) continue;
                    if (laser.x >= brick.x && laser.x <= brick.x + brick.w && laser.y <= brick.y + brick.h && prevY >= brick.y) {
                        this.hitBrick(brick);
                        consumed = true;
                        break;
                    }
                }
            }
            if (consumed) {
                laser.node.destroy();
                this.lasers.splice(i, 1);
            }
        }

        // falling letters
        for (let i = this.letters.length - 1; i >= 0; i--) {
            const item = this.letters[i];
            item.y += item.vy * dt;
            item.spin += dt * 4;
            if (Math.abs(item.y - this.paddleY()) < 0.03 && Math.abs(item.x - this.paddle.x) <= pw / 2 + 0.02) {
                if (item.word) this.collectWordLetter(item.letter);
                else this.applyPower(item.letter);
                item.node.destroy();
                this.letters.splice(i, 1);
            } else if (item.y > 1.03) {
                item.node.destroy();
                this.letters.splice(i, 1);
            }
        }

        this.saveTimer += dt;
        if (this.saveTimer > 1) {
            this.saveTimer = 0;
            this.saveGame();
        }
        this.updateHUD();
    }

    private hitBrick(brick: Brick) {
        if (!brick.alive) return;
        if (this.isFixture(brick)) {
            brick.flash = 0.15;
            this.sfx('gold');
            return;
        }
        brick.hp -= 1;
        brick.flash = 0.18;
        if (brick.hp > 0) {
            this.sfx('silver');
            this.burst(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 6);
            return;
        }
        brick.alive = false;
        this.brickCombo += 1;
        this.comboTimer = 2.5;
        const points = (brick.kind === 'silver' ? 30 : 20) * (this.feverTimer > 0 ? 2 : 1) + Math.min(50, this.brickCombo * 2);
        this.score += points;
        const cx = brick.x + brick.w / 2;
        const cy = brick.y + brick.h / 2;
        this.burst(cx, cy, brick.color, brick.kind === 'explosive' ? 34 : 16);
        this.floater(cx, cy, `+${points}`, brick.color);
        // shatter animation: spin + shrink, then destroy
        const node = brick.node;
        tween(node)
            .to(0.28, { scale: new Vec3(0.01, 0.01, 0.01), eulerAngles: new Vec3(140, 220, 90) }, { easing: 'quadIn' })
            .call(() => node.destroy())
            .start();
        if (this.brickCombo >= 10 && this.feverTimer <= 0) {
            this.feverTimer = 8;
            this.showMessage('🔥 FEVER MODE! 2x POINTS 🔥', 1.6);
        } else if (this.brickCombo > 0 && this.brickCombo % 8 === 0) {
            this.showMessage(`🔥 ${this.brickCombo} COMBO!`, 1.1);
        }
        this.spawnLetter(cx, cy);
        if (brick.kind === 'explosive') {
            const victims = this.bricks.filter((b) => b.alive && b !== brick && !this.isFixture(b)
                && Math.abs((b.x + b.w / 2) - cx) < brick.w * 1.7
                && Math.abs((b.y + b.h / 2) - cy) < brick.h * 2.1);
            this.shake = Math.min(1, this.shake + 0.8);
            victims.forEach((v, i) => {
                this.scheduleOnce(() => { if (v.alive) { v.hp = 1; this.hitBrick(v); } }, 0.07 * (i + 1));
            });
        }
        if (brick.kind === 'curse') {
            this.shrinkTimer = 8;
            this.showMessage('☠️ Cursed! Paddle shrunk!', 1.8);
            this.sfx('curse');
        }
        this.sfx('brick');
        this.checkLevelComplete();
    }

    private damageBoss(dmg: number, x: number) {
        if (!this.boss || this.boss.hp <= 0) return;
        this.boss.hp -= dmg;
        this.boss.flash = 0.18;
        this.score += 25 * dmg * (this.feverTimer > 0 ? 2 : 1);
        this.shake = Math.min(1, this.shake + 0.35);
        this.burst(x, this.boss.y, '#ff5964', 14);
        this.floater(this.boss.x, this.boss.y - 0.05, `-${dmg} HP`, '#ff8fab');
        this.sfx('silver');
        if (this.bossNode) {
            Tween.stopAllByTarget(this.bossNode);
            tween(this.bossNode).to(0.07, { scale: new Vec3(1.06, 0.9, 1) }).to(0.14, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        }
        if (this.boss.hp > 0 && this.boss.hp % 5 === 0) {
            this.dropLetter(this.randomPowerLetter(), false, this.boss.x, this.boss.y + 0.05);
        }
        if (this.boss.hp <= 0) {
            this.score += 500;
            this.confettiSplash(true);
            this.showMessage('👾 BOSS DEFEATED! +500', 2.4);
            this.burst(this.boss.x, this.boss.y, '#ffd23f', 60);
            if (this.bossNode) {
                const node = this.bossNode;
                tween(node).to(0.5, { scale: new Vec3(0.01, 0.01, 0.01), eulerAngles: new Vec3(0, 540, 0) }, { easing: 'quadIn' })
                    .call(() => node.destroy()).start();
                this.bossNode = null;
                this.bossHpFg = null;
            }
            this.sfx('trumpet');
            this.checkLevelComplete();
        }
    }

    private randomPowerLetter(): string {
        if (!this.extraLifeDroppedThisLevel && Math.random() < EXTRA_LIFE_DROP_CHANCE) {
            this.extraLifeDroppedThisLevel = true;
            return 'L';
        }
        const pool = this.boss ? POWER_POOL.filter((l) => l !== 'N') : POWER_POOL;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    private spawnLetter(x: number, y: number) {
        this.bricksSinceLetter += 1;
        const wordRoll = Math.random();
        if (wordRoll < 0.09) {
            const missing = [...'EXTRA'].filter((ch) => !this.wordCollected.has(ch));
            if (missing.length) {
                this.bricksSinceLetter = 0;
                this.dropLetter(missing[Math.floor(Math.random() * missing.length)], true, x, y);
                return;
            }
        }
        // ~1 in 3 bricks, and never more than 6 bricks without a letter.
        if (Math.random() < 0.34 || this.bricksSinceLetter >= 6) {
            this.bricksSinceLetter = 0;
            this.dropLetter(this.randomPowerLetter(), false, x, y);
        }
    }

    private dropLetter(letter: string, word: boolean, x: number, y: number) {
        const node = new Node(`Letter:${letter}`);
        node.parent = this.entityRoot;
        const color = word ? '#ffd23f' : POWERS[letter].color;
        const body = new Node('Capsule');
        body.parent = node;
        body.setScale(0.68, 1.02, 0.06);
        const r = body.addComponent(MeshRenderer);
        r.mesh = this.meshes.box;
        r.setSharedMaterial(this.capsuleMaterial(color, letter), 0);
        r.shadowCastingMode = 1 as any;
        if (word) {
            const ring = new Node('Ring');
            ring.parent = node;
            ring.setScale(0.85, 0.85, 0.85);
            ring.setRotationFromEuler(90, 0, 0);
            const rr = ring.addComponent(MeshRenderer);
            rr.mesh = this.meshes.torus;
            rr.setSharedMaterial(this.material('#ffd23f', 1.8), 0);
        }
        node.setScale(0.01, 0.01, 0.01);
        tween(node).to(0.3, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        this.letters.push({ letter, word, x, y, vy: 0.135, spin: Math.random() * 6.28, node });
    }

    private collectWordLetter(letter: string) {
        this.wordCollected.add(letter);
        this.score += 100;
        this.showMessage(`⭐ ${[...'EXTRA'].map((ch) => this.wordCollected.has(ch) ? ch : '·').join('')}`, 1.4);
        this.sfx('power');
        if (this.wordCollected.size >= 5) {
            this.wordCollected.clear();
            this.score += 1000;
            this.lives += 1;
            this.confettiSplash(true);
            this.showMessage('🌟 EXTRA! +1000 and +1 life!', 2.4);
        }
        this.updateHUD();
    }

    private applyPower(letter: string) {
        this.score += 50;
        this.sfx('power');
        if (letter === 'L') {
            this.lives += 1;
            this.showMessage('❤️ Extra life!', 2);
        } else if (letter === 'N') {
            if (this.boss) { this.showMessage('👾 No skipping the boss!', 1.6); return; }
            this.showMessage('⏭ Skip level!', 1.6);
            for (const b of this.balls) { b.vx = 0; b.vy = 0; b.stuck = true; b.glueTimer = 0; }
            this.nextLevel(true);
        } else if (letter === 'M') {
            const source = this.balls.find((b) => !b.stuck) || this.balls[0];
            if (source) {
                for (let i = 0; i < 2; i++) {
                    const speed = Math.hypot(source.vx, source.vy) || 0.65;
                    const angle = Math.atan2(source.vy, source.vx) + (i === 0 ? 0.45 : -0.45);
                    const ball: Ball = {
                        x: source.x, y: source.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                        r: source.r, stuck: false, glueTimer: 0, portalCd: 0,
                        node: null as any, mat: null as any, glow: null as any, trail: [],
                    };
                    this.makeBallNode(ball);
                    this.balls.push(ball);
                }
            }
            this.showMessage('⚪ Multi-ball!', 2);
        } else {
            this.timers[letter] = POWERS[letter].seconds;
            this.showMessage(`${letter} — ${POWERS[letter].name}!`, 2);
        }
        this.updateHUD();
    }

    // ================= effects =================
    private burst(x: number, y: number, color: string, count: number) {
        for (let i = 0; i < count; i++) {
            const node = new Node('Particle');
            node.parent = this.entityRoot;
            const sc = 0.06 + Math.random() * (i % 4 === 0 ? 0.2 : 0.1);
            node.setScale(sc, sc * (0.6 + Math.random() * 0.6), sc);
            node.setRotationFromEuler(Math.random() * 360, Math.random() * 360, Math.random() * 360);
            const r = node.addComponent(MeshRenderer);
            r.mesh = this.meshes.box;
            r.setSharedMaterial(this.material(color, 1.5), 0);
            r.shadowCastingMode = 0 as any;
            const angle = Math.random() * Math.PI * 2;
            const speed = 1.2 + Math.random() * 3.4;
            this.particles.push({
                x: this.wx(x), y: this.wy(y), z: 0.35,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, vz: (Math.random() - 0.3) * 2.4,
                age: 0, life: 0.45 + Math.random() * 0.5, node,
            });
        }
        if (this.particles.length > 420) {
            const excess = this.particles.splice(0, this.particles.length - 420);
            for (const p of excess) p.node.destroy();
        }
    }

    private confettiSplash(big: boolean) {
        const colors = ['#ff5964', '#ffd23f', '#06d6a0', '#00bbf9', '#9b5de5', '#f15bb5', '#fb8500'];
        const count = big ? 150 : 70;
        for (let i = 0; i < count; i++) {
            const node = new Node('Confetti');
            node.parent = this.entityRoot;
            node.setScale(0.11, 0.17, 0.02);
            const r = node.addComponent(MeshRenderer);
            r.mesh = this.meshes.box;
            r.setSharedMaterial(this.material(colors[i % colors.length], 1.2), 0);
            r.shadowCastingMode = 0 as any;
            const fromSide = i % 3 !== 2;
            this.particles.push({
                x: fromSide ? (i % 2 === 0 ? -5.4 : 5.4) : (Math.random() - 0.5) * 9,
                y: fromSide ? -this.worldH * 0.28 : this.worldH * 0.52,
                z: 1.2 + Math.random(),
                vx: fromSide ? (i % 2 === 0 ? 1 : -1) * (1.6 + Math.random() * 2.4) : (Math.random() - 0.5),
                vy: fromSide ? 3.4 + Math.random() * 3 : -(0.4 + Math.random()),
                vz: (Math.random() - 0.5) * 1.4,
                age: 0, life: 1.6 + Math.random() * 1.2, node,
            });
        }
    }

    private floater(x: number, y: number, text: string, color: string) {
        const n = this.uiNode(this.uiRoot, 'Floater', this.wx(x) * 62, this.wy(y) * (1280 / this.worldH) * 0.92, 220, 56);
        const l = n.addComponent(Label);
        l.string = text;
        l.fontSize = 36;
        l.lineHeight = 44;
        l.isBold = true;
        l.color = hexColor(color);
        l.horizontalAlign = HorizontalTextAlignment.CENTER;
        l.enableOutline = true;
        (l as any).outlineColor = new Color(5, 8, 28, 230);
        (l as any).outlineWidth = 3;
        this.floaters.push({ label: l, node: n, age: 0, life: 0.85 });
    }

    private updateParticles(dt: number) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.age += dt;
            if (p.age >= p.life) {
                p.node.destroy();
                this.particles.splice(i, 1);
                continue;
            }
            p.vy -= 5.2 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.node.setPosition(p.x, p.y, p.z);
            p.node.setRotationFromEuler(p.age * 340, p.age * 470, p.age * 260);
            const fade = 1 - p.age / p.life;
            const s = Math.max(0.01, fade);
            const base = p.node.scale;
            p.node.setScale(base.x, base.y, base.z);
            if (fade < 0.35) p.node.setScale(base.x * 0.92, base.y * 0.92, base.z * 0.92);
            void s;
        }
    }

    private updateFloaters(dt: number) {
        for (let i = this.floaters.length - 1; i >= 0; i--) {
            const f = this.floaters[i];
            f.age += dt;
            const pos = f.node.position;
            f.node.setPosition(pos.x, pos.y + dt * 95, 0);
            const c = f.label.color;
            f.label.color = new Color(c.r, c.g, c.b, Math.round(255 * clamp(1 - f.age / f.life, 0, 1)));
            if (f.age >= f.life) {
                f.node.destroy();
                this.floaters.splice(i, 1);
            }
        }
    }

    // ================= visual sync =================
    private syncVisuals(dt: number) {
        if (!this.paddleNode) return;
        const pw = this.paddleWidth();
        const prevX = this.paddleNode.position.x;
        const px = this.wx(this.paddle.x);
        const py = this.wy(this.paddleY());
        this.paddleNode.setPosition(px, py, 0.35);
        const body = this.paddleNode.getChildByName('PaddleBody')!;
        body.setScale(0.08, pw * 3, 0.08);
        body.setPosition(0, -0.3, 0);
        this.paddleStrip.active = false;
        this.paddleNode.getChildByName('Ship')!.setScale(pw * 14, pw * 7, 0.02);
        const vel = dt > 0 ? (px - prevX) / dt : 0;
        this.paddleNode.setRotationFromEuler(0, clamp(-vel * 2.2, -16, 16), clamp(-vel * 1.4, -10, 10));
        this.paddleStrip.setScale(pw * 10 * 0.8, 0.05, 0.08);
        const canopy = this.paddleNode.getChildByName('Canopy');
        if (canopy) canopy.setScale(pw * 10 * 0.72, 0.1, 0.42);
        const podL = this.paddleNode.getChildByName('PodL');
        const podR = this.paddleNode.getChildByName('PodR');
        if (podL) podL.setPosition(-pw * 5, -0.05, 0);
        if (podR) podR.setPosition(pw * 5, -0.05, 0);
        this.thrusters.forEach((flame, i) => {
            flame.setPosition((i === 0 ? -0.78 : 0.78) * pw * 5, -0.42, 0);
            const flick = 0.5 + Math.sin(this.elapsed * 31 + i * 2.4) * 0.13 + Math.min(0.35, Math.abs(vel) * 0.05);
            flame.setScale(0.2, flick, 0.2);
        });
        const under = this.paddleNode.getChildByName('Underglow');
        if (under) under.setScale(pw * 10 * 0.95, 0.12, 0.8);
        this.glueStrip.active = this.timers.G > 0;
        this.glueStrip.setScale(pw * 10 * 0.92, 0.06, 0.08);
        this.cannons.forEach((c, i) => {
            c.active = this.timers.S > 0;
            c.setPosition((i === 0 ? -0.42 : 0.42) * pw * 10, 0.38, 0.12);
        });
        const glueActive = this.timers.G > 0;
        this.paddleMat.setProperty('mainColor', hexColor(glueActive ? '#06d6a0' : '#00c8ff'));

        for (const brick of this.bricks) {
            if (!brick.alive) continue;
            brick.flash = Math.max(0, brick.flash - dt);
            const pulse = brick.kind === 'portal' || brick.kind === 'magnet' || brick.kind === 'curse'
                ? 0.95 + Math.sin(this.elapsed * 5 + brick.x * 9) * 0.25 : 0.88;
            const glow = brick.flash > 0 ? 2.2 : pulse;
            brick.mat.setProperty('emissiveScale', new Vec3(glow, glow, glow));
            if (brick.kind === 'portal') brick.node.setRotationFromEuler(0, Math.sin(this.elapsed * 2.4) * 14, 0);
            else if (this.elapsed > brick.bornAt + 0.45) {
                brick.node.setPosition(this.wx(brick.x + brick.w / 2), this.wy(brick.y + brick.h / 2) + Math.sin(this.elapsed * 1.7 + brick.x * 12) * 0.018, 0);
            }
        }

        if (this.boss && this.bossNode) {
            this.bossNode.setPosition(this.wx(this.boss.x), this.wy(this.boss.y) + Math.sin(this.elapsed * 2.6) * 0.07, 0);
            this.bossNode.setRotationFromEuler(0, Math.sin(this.elapsed * 1.8) * 9, Math.sin(this.elapsed * 2.2) * 3);
            if (this.bossHpFg) {
                const frac = clamp(this.boss.hp / this.boss.maxHp, 0, 1);
                const barW = this.boss.w * 10;
                this.bossHpFg.setScale(Math.max(0.01, barW * frac), 0.13, 0.07);
                this.bossHpFg.setPosition(-barW * (1 - frac) / 2, this.boss.h * this.worldH / 2 + 0.42, 0.32);
                const mat = this.bossHpFg.getComponent(MeshRenderer)!.getSharedMaterial(0)!;
                mat.setProperty('mainColor', hexColor(frac > 0.35 ? '#06d6a0' : '#ff5964'));
            }
        }

        for (const ball of this.balls) {
            const r = this.ballRadius(ball) * 10;
            ball.node.setPosition(this.wx(ball.x), this.wy(ball.y), 0.35);
            const squash = ball.stuck ? 1 : 1 + Math.sin(this.elapsed * 26) * 0.05;
            ball.node.setScale(r * 6.5 * squash, r * 6.5 / squash, 0.06);
            ball.node.setRotationFromEuler(0, 0, this.elapsed * 140);
            const color = this.feverTimer > 0 ? '#ffd23f' : this.timers.B > 0 ? '#ff8fab' : this.timers.P > 0 ? '#c77dff' : '#e0fbfc';
            ball.mat.setProperty('mainColor', this.feverTimer > 0 ? hexColor('#ffe9a0') : new Color(255, 255, 255, 255));
            ball.glow.active = true;
            const glowPulse = ball.stuck && ball.glueTimer > 0
                ? 1.7 + Math.sin(this.elapsed * 9) * 0.35 : 1.3;
            ball.glow.setScale(glowPulse, glowPulse, glowPulse);
            // trail
            if (!ball.stuck && this.state === 'playing') {
                const node = new Node('Trail');
                node.parent = this.entityRoot;
                node.setPosition(this.wx(ball.x), this.wy(ball.y), 0.2);
                const speed = Math.hypot(ball.vx, ball.vy);
                const sc = r * (1.05 + speed * 0.35);
                node.setScale(sc * 0.72, sc * 0.72, sc * 0.72);
                const mr = node.addComponent(MeshRenderer);
                mr.mesh = this.meshes.sphere;
                // jet exhaust: white-hot core cooling to pale cyan
                const jetColors = ['#ffffff', '#eaf9ff', '#c4efff', '#8fdcff', '#54c8ff'];
                const jet = this.feverTimer > 0 ? '#ffd23f' : jetColors[Math.min(jetColors.length - 1, Math.floor(ball.trail.length / 5))];
                mr.setSharedMaterial(this.material(jet, 1.9), 0);
                mr.shadowCastingMode = 0 as any;
                ball.trail.push({ node, age: 0 });
            }
            for (let i = ball.trail.length - 1; i >= 0; i--) {
                const t = ball.trail[i];
                t.age += dt;
                const s = Math.max(0.01, t.node.scale.x * (1 - dt * 4.6));
                t.node.setScale(s, s, s);
                if (t.age > 0.42) {
                    t.node.destroy();
                    ball.trail.splice(i, 1);
                }
            }
        }

        for (const item of this.letters) {
            item.node.setPosition(this.wx(item.x), this.wy(item.y) + Math.sin(item.spin * 1.6) * 0.05, 0.45);
            item.node.setRotationFromEuler(0, Math.sin(item.spin) * 16, Math.sin(item.spin * 0.8) * 8);
            const pulse = 1 + Math.sin(this.elapsed * 6 + item.spin) * 0.07;
            if (item.node.scale.x > 0.5) item.node.setScale(pulse, pulse, pulse);
        }
        for (const laser of this.lasers) laser.node.setPosition(this.wx(laser.x), this.wy(laser.y), 0.4);
        for (const s of this.enemyShots) {
            s.node.setPosition(this.wx(s.x), this.wy(s.y), 0.4);
            const pulse = 0.28 + Math.sin(this.elapsed * 14) * 0.06;
            s.node.setScale(pulse, pulse, pulse);
        }
    }

    private updateCamera(dt: number) {
        this.shake = Math.max(0, this.shake - dt * 2.4);
        const swayX = this.state === 'menu' ? Math.sin(this.elapsed * 0.35) * 1.1 : this.wx(this.paddle.x) * 0.16;
        const orbitY = this.state === 'menu' ? Math.sin(this.elapsed * 0.27) * 0.5 : 0;
        const dolly = this.state === 'transition' ? -this.worldH * 0.16 : 0;
        const shakeX = (Math.random() - 0.5) * this.shake * 0.35;
        const shakeY = (Math.random() - 0.5) * this.shake * 0.35;
        this.camera.node.setPosition(swayX + shakeX, -this.worldH * 0.2 + orbitY + shakeY, this.camDist + dolly);
        this.camera.node.lookAt(new Vec3(swayX * 0.35, this.worldH * 0.01, 0));
    }

    private updateHUD() {
        this.hud.score.string = this.score.toLocaleString('en-US');
        this.hud.level.string = this.gameMode === 'daily' ? '📅 DAILY' : `LEVEL ${this.level}`;
        this.hud.lives.string = '❤️'.repeat(Math.max(0, this.lives + 1));
        this.hud.combo.string = this.brickCombo >= 2 ? `COMBO x${this.brickCombo} ⚡` : '';
        this.comboBolt.active = this.brickCombo >= 2;
        const remaining = this.bricks.filter((b) => b.alive && b.kind !== 'gold' && b.kind !== 'portal').length;
        const frac = clamp(1 - remaining / this.levelTotal, 0, 1);
        if (this.hudProgress) {
            const g = this.hudProgress;
            g.clear();
            g.fillColor = new Color(30, 40, 90, 255);
            g.roundRect(-95, -9, 190, 18, 9);
            g.fill();
            if (frac > 0.01) {
                g.fillColor = new Color(255, 195, 0, 255);
                g.roundRect(-95, -9, Math.max(18, 190 * frac), 18, 9);
                g.fill();
                g.fillColor = new Color(255, 255, 255, 90);
                g.roundRect(-95, 1, Math.max(18, 190 * frac), 7, 4);
                g.fill();
            }
        }
        const pace = this.elapsed - this.levelStartAt;
        const starsNow = this.state === 'playing' || this.state === 'transition'
            ? (pace < 75 ? 3 : pace < 140 ? 2 : 1) : 0;
        this.hud.stars.string = '★★★'.slice(0, starsNow) + '☆☆☆'.slice(0, 3 - starsNow);
        const active = Object.keys(this.timers).filter((k) => this.timers[k] > 0)
            .map((k) => `${k} ${Math.ceil(this.timers[k])}s`).join('  ');
        this.hud.powers.string = active;
        this.hud.word.string = [...'EXTRA'].map((ch) => this.wordCollected.has(ch) ? ch : '·').join('');
        this.hud.fever.string = this.feverTimer > 0 ? `🔥 FEVER ${Math.ceil(this.feverTimer)}s` : '';
        const stuck = this.balls.find((b) => b.stuck && b.glueTimer > 0);
        if (stuck && this.state === 'playing') {
            this.messageLabel.string = `🧲 Glued — auto-release in ${Math.ceil(stuck.glueTimer)}s`;
        }
    }

    // ================= audio =================
    private ensureAudio() {
        if (!this.audioCtx) {
            try {
                const AC = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
                if (AC) this.audioCtx = new AC();
            } catch { /* no audio */ }
        }
        if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
    }

    private sfx(kind: string) {
        if (!this.audioCtx) return;
        const notes: Record<string, [number, number, string]> = {
            brick: [660 + Math.min(600, this.brickCombo * 35), 0.09, 'square'],
            silver: [1180, 0.07, 'triangle'],
            gold: [880, 0.1, 'triangle'],
            wall: [320, 0.05, 'sine'],
            paddle: [440, 0.06, 'sine'],
            launch: [520, 0.12, 'sawtooth'],
            shoot: [920, 0.08, 'square'],
            enemy: [210, 0.12, 'sawtooth'],
            power: [784, 0.16, 'triangle'],
            glue: [392, 0.12, 'sine'],
            curse: [164, 0.3, 'sawtooth'],
            lose: [196, 0.4, 'triangle'],
            trumpet: [659, 0.35, 'square'],
        };
        const spec = notes[kind] || notes.brick;
        try {
            const ctx = this.audioCtx;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = spec[2];
            osc.frequency.setValueAtTime(spec[0], ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(Math.max(40, spec[0] * 0.62), ctx.currentTime + spec[1]);
            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + spec[1]);
            osc.connect(gain).connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + spec[1] + 0.02);
            if (kind === 'power' || kind === 'trumpet') {
                const osc2 = ctx.createOscillator();
                const gain2 = ctx.createGain();
                osc2.type = 'triangle';
                osc2.frequency.setValueAtTime(spec[0] * 1.5, ctx.currentTime + 0.07);
                gain2.gain.setValueAtTime(0.1, ctx.currentTime + 0.07);
                gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07 + spec[1]);
                osc2.connect(gain2).connect(ctx.destination);
                osc2.start(ctx.currentTime + 0.07);
                osc2.stop(ctx.currentTime + 0.1 + spec[1]);
            }
        } catch { /* ignore */ }
    }

    private loadRemoteAudio(url: string, loop: boolean, volume: number, assign: (s: AudioSource) => void) {
        assetManager.loadRemote(url, { ext: '.mp3' }, (err: any, clip: AudioClip) => {
            if (err || !clip) return;
            const source = this.node.addComponent(AudioSource);
            source.clip = clip;
            source.loop = loop;
            source.volume = volume;
            assign(source);
        });
    }

    private startMusic() {
        if (!this.musicOn) return;
        if (this.musicSource) {
            if (!this.musicSource.playing) this.musicSource.play();
            return;
        }
        this.loadRemoteAudio(MUSIC_URL, true, 0.55, (s) => {
            this.musicSource = s;
            if (this.musicOn && this.state === 'playing') s.play();
        });
    }
    private stopMusic() {
        if (this.musicSource && this.musicSource.playing) this.musicSource.pause();
    }
    private toggleMusic() {
        this.musicOn = !this.musicOn;
        saveJSON('letter-breaker-3d-music', this.musicOn);
        this.showMessage(this.musicOn ? '🎵 Music on' : '🔇 Music off', 1.4);
        if (this.musicOn && this.state === 'playing') this.startMusic();
        else this.stopMusic();
    }
    private playVictory() {
        this.stopMusic();
        if (this.victorySource) {
            this.victorySource.play();
            return;
        }
        this.loadRemoteAudio(VICTORY_URL, false, 0.9, (s) => {
            this.victorySource = s;
            if (this.state === 'transition') s.play();
        });
    }
    private stopVictory() {
        if (this.victorySource && this.victorySource.playing) this.victorySource.stop();
    }

    // ================= backend + save =================
    private apiPost(path: string, body: Record<string, unknown>) {
        try {
            fetch(API_BASE + path, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            }).catch(() => { /* offline is fine */ });
        } catch { /* ignore */ }
    }
    private recordLevelFinished(finishedLevel: number) {
        this.apiPost('/level', { at: new Date().toISOString(), level: finishedLevel, mode: this.gameMode, name: this.playerName, score: this.score });
    }
    private submitScore() {
        if (this.score <= 0) return;
        this.apiPost('/score', { name: this.playerName, score: this.score, level: this.level, mode: this.gameMode });
    }

    private savedGame(): any {
        const save = loadJSON<any>(SAVE_KEY, null);
        if (!save || save.version !== 1 || !Number.isFinite(save.level)) return null;
        return save;
    }
    private saveGame() {
        if (this.state !== 'playing' && this.state !== 'paused') return;
        saveJSON(SAVE_KEY, {
            version: 1,
            savedAt: new Date().toISOString(),
            mode: this.gameMode,
            level: this.level,
            score: this.score,
            lives: this.lives,
            paddleX: this.paddle.x,
            timers: this.timers,
            wordCollected: [...this.wordCollected],
            extraLifeDroppedThisLevel: this.extraLifeDroppedThisLevel,
            bricks: this.bricks.map((b) => ({ alive: b.alive, hp: b.hp })),
            balls: this.balls.map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, stuck: b.stuck, glueTimer: b.glueTimer })),
        });
    }
    private clearSave() {
        try { sys.localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    }
    private resumeSaved() {
        const save = this.savedGame();
        if (!save) return;
        this.ensureAudio();
        this.gameMode = save.mode || 'normal';
        this.level = save.level;
        this.score = save.score || 0;
        this.lives = save.lives == null ? 3 : save.lives;
        this.wordCollected = new Set(save.wordCollected || []);
        this.clearEntities();
        this.buildLevel(this.level);
        this.extraLifeDroppedThisLevel = !!save.extraLifeDroppedThisLevel;
        if (Array.isArray(save.bricks) && save.bricks.length === this.bricks.length) {
            save.bricks.forEach((sb: any, i: number) => {
                this.bricks[i].alive = !!sb.alive;
                this.bricks[i].hp = sb.hp;
                if (!sb.alive) this.bricks[i].node.destroy();
            });
        }
        this.paddle.x = this.paddle.targetX = clamp(save.paddleX || 0.5, 0.1, 0.9);
        this.timers = { S: 0, G: 0, P: 0, W: 0, B: 0, ...(save.timers || {}) };
        for (const b of this.balls) { b.node.destroy(); for (const t of b.trail) t.node.destroy(); }
        this.balls = [];
        const savedBalls = Array.isArray(save.balls) && save.balls.length ? save.balls : [{ x: 0.5, y: 0.9, vx: 0, vy: 0, r: 0.013, stuck: true, glueTimer: 0 }];
        for (const sb of savedBalls) {
            const ball: Ball = {
                x: sb.x, y: sb.y, vx: sb.vx || 0, vy: sb.vy || 0, r: sb.r || 0.013,
                stuck: !!sb.stuck, glueTimer: clamp(sb.glueTimer || 0, 0, GLUE_STICK_SECONDS), portalCd: 0,
                node: null as any, mat: null as any, glow: null as any, trail: [],
            };
            this.makeBallNode(ball);
            this.balls.push(ball);
        }
        this.hidePanels();
        this.state = 'playing';
        this.startMusic();
        this.showMessage(`▶ Resumed Level ${this.level}`, 1.6);
        this.updateHUD();
    }
}
