import {
  AnimatedSprite,
  Assets,
  Container,
  Spritesheet,
} from 'pixi.js';

export interface RenderLayerTargets {
  albedoContainer: Container;
  normalContainer: Container;
  emissiveOccluderContainer: Container;
}

export interface SyncedAssetBundle {
  diffuse: Spritesheet;
  normal?: Spritesheet;
  emissive?: Spritesheet;
}

export class SyncedAnimatedSprite {
  public readonly albedoSprite: AnimatedSprite;
  public readonly normalSprite?: AnimatedSprite;
  public readonly emissiveSprite?: AnimatedSprite;

  private currentAnim = '';

  constructor(
    bundle: SyncedAssetBundle,
    initialAnimation: string,
    layers: RenderLayerTargets
  ) {
    const diffuseFrames = bundle.diffuse.animations[initialAnimation];
    if (!diffuseFrames || diffuseFrames.length === 0) {
      throw new Error(`Animation "${initialAnimation}" not found in diffuse spritesheet.`);
    }

    this.currentAnim = initialAnimation;

    this.albedoSprite = new AnimatedSprite(diffuseFrames);
    this.albedoSprite.anchor.set(0.5);
    layers.albedoContainer.addChild(this.albedoSprite);

    if (bundle.normal?.animations[initialAnimation]) {
      this.normalSprite = new AnimatedSprite(bundle.normal.animations[initialAnimation]);
      this.normalSprite.anchor.set(0.5);
      layers.normalContainer.addChild(this.normalSprite);
    }

    if (bundle.emissive?.animations[initialAnimation]) {
      this.emissiveSprite = new AnimatedSprite(bundle.emissive.animations[initialAnimation]);
      this.emissiveSprite.anchor.set(0.5);
      layers.emissiveOccluderContainer.addChild(this.emissiveSprite);
    } else {
      this.emissiveSprite = new AnimatedSprite(diffuseFrames);
      this.emissiveSprite.anchor.set(0.5);
      this.emissiveSprite.tint = 0x000000;
      layers.emissiveOccluderContainer.addChild(this.emissiveSprite);
    }

    this.albedoSprite.onFrameChange = (currentFrame: number) => {
      if (this.normalSprite && currentFrame < this.normalSprite.totalFrames) {
        this.normalSprite.gotoAndStop(currentFrame);
      }
      if (this.emissiveSprite && currentFrame < this.emissiveSprite.totalFrames) {
        this.emissiveSprite.gotoAndStop(currentFrame);
      }
    };
  }

  public static async loadBundle(basePath: string): Promise<SyncedAssetBundle> {
    const diffuse = await Assets.load<Spritesheet>(`${basePath}/diffuse.json`);

    let normal: Spritesheet | undefined;
    let emissive: Spritesheet | undefined;

    try {
      normal = await Assets.load<Spritesheet>(`${basePath}/normal.json`);
    } catch {
      normal = undefined;
    }

    try {
      emissive = await Assets.load<Spritesheet>(`${basePath}/emissive.json`);
    } catch {
      emissive = undefined;
    }

    return { diffuse, normal, emissive };
  }

  public syncTransform(
    x: number,
    y: number,
    rotation = 0,
    scaleX = 1,
    scaleY = 1,
    alpha = 1
  ): void {
    this.albedoSprite.position.set(x, y);
    this.albedoSprite.rotation = rotation;
    this.albedoSprite.scale.set(scaleX, scaleY);
    this.albedoSprite.alpha = alpha;

    if (this.normalSprite) {
      this.normalSprite.position.set(x, y);
      this.normalSprite.rotation = rotation;
      this.normalSprite.scale.set(scaleX, scaleY);
      this.normalSprite.alpha = alpha;
    }

    if (this.emissiveSprite) {
      this.emissiveSprite.position.set(x, y);
      this.emissiveSprite.rotation = rotation;
      this.emissiveSprite.scale.set(scaleX, scaleY);
      this.emissiveSprite.alpha = alpha;
    }
  }

  public playAnimation(
    bundle: SyncedAssetBundle,
    animationName: string,
    animationSpeed = 0.25,
    loop = true
  ): void {
    if (this.currentAnim === animationName && this.albedoSprite.playing) {
      return;
    }

    const frames = bundle.diffuse.animations[animationName];
    if (!frames) return;

    this.currentAnim = animationName;
    this.albedoSprite.textures = frames;
    this.albedoSprite.animationSpeed = animationSpeed;
    this.albedoSprite.loop = loop;

    if (this.normalSprite && bundle.normal?.animations[animationName]) {
      this.normalSprite.textures = bundle.normal.animations[animationName];
    }

    if (this.emissiveSprite) {
      this.emissiveSprite.textures =
        bundle.emissive?.animations[animationName] ?? frames;
    }

    this.albedoSprite.gotoAndPlay(0);
    this.normalSprite?.gotoAndStop(0);
    this.emissiveSprite?.gotoAndStop(0);
  }

  public destroy(): void {
    this.albedoSprite.destroy();
    this.normalSprite?.destroy();
    this.emissiveSprite?.destroy();
  }
}
