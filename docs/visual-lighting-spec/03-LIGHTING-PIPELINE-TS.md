# PixiJS v8 LightingPipeline Controller (`src/rendering/LightingPipeline.ts`)

## 1. Integration Notes
- Instantiate `LightingPipeline` once during scene initialization and attach `lightingPipeline.compositeFilter` to your main `worldContainer`.
- Call `lightingPipeline.update()` once per frame inside `app.ticker` before rendering the main stage.
- Call `lightingPipeline.resize()` whenever the renderer viewport resizes.

## 2. `src/rendering/LightingPipeline.ts`

```typescript
import {
  Application,
  Container,
  Filter,
  GlProgram,
  RenderTexture,
  Sprite,
  Texture,
} from 'pixi.js';

import jfaSeedFrag from './shaders/jfaSeed.frag?raw';
import jfaStepFrag from './shaders/jfaStep.frag?raw';
import sdfGenerateFrag from './shaders/sdfGenerate.frag?raw';
import radianceCascadeFrag from './shaders/radianceCascade.frag?raw';
import lightCompositeFrag from './shaders/lightComposite.frag?raw';
import vectorBevelFrag from './shaders/vectorBevel.frag?raw';

const DEFAULT_FILTER_VERT = `#version 300 es
in vec2 aPosition;
out vec2 vTextureCoord;

uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

vec4 filterVertexPosition(void) {
    vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
    position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
    return vec4(position, 0.0, 1.0);
}

vec2 filterTextureCoord(void) {
    return aPosition * (uOutputFrame.zw * uInputSize.zw);
}

void main(void) {
    gl_Position = filterVertexPosition();
    vTextureCoord = filterTextureCoord();
}
`;

export interface LightingConfig {
  resolutionScale: number; // e.g., 0.5 for half-res GI
  cascadeCount: number;    // e.g., 5 or 6
  baseRayCount: number;    // e.g., 4
  ambientStrength: number; // e.g., 0.16
  useNormals: boolean;
}

export function createVectorBevelFilter(width: number, height: number): Filter {
  return new Filter({
    glProgram: GlProgram.from({
      vertex: DEFAULT_FILTER_VERT,
      fragment: vectorBevelFrag,
    }),
    resources: {
      bevelUniforms: {
        uTexelSize: { value: [1 / width, 1 / height], type: 'vec2<f32>' },
        uBevelRadius: { value: 6.0, type: 'f32' },
        uBevelHeight: { value: 2.0, type: 'f32' },
      },
    },
  });
}

export class LightingPipeline {
  private app: Application;
  private config: LightingConfig;

  public readonly emissiveOccluderContainer = new Container();
  public readonly normalContainer = new Container();

  private passSprite: Sprite;

  private emissiveOccluderRT!: RenderTexture;
  private normalRT!: RenderTexture;
  private jfaRT_A!: RenderTexture;
  private jfaRT_B!: RenderTexture;
  private sdfRT!: RenderTexture;
  private cascadeRT_A!: RenderTexture;
  private cascadeRT_B!: RenderTexture;

  private jfaSeedFilter!: Filter;
  private jfaStepFilter!: Filter;
  private sdfFilter!: Filter;
  private cascadeFilter!: Filter;
  public compositeFilter!: Filter;

  private giWidth = 0;
  private giHeight = 0;

  constructor(app: Application, config?: Partial<LightingConfig>) {
    this.app = app;
    this.config = {
      resolutionScale: 0.5,
      cascadeCount: 5,
      baseRayCount: 4,
      ambientStrength: 0.16,
      useNormals: true,
      ...config,
    };

    this.passSprite = new Sprite(Texture.WHITE);
    this.allocateRenderTextures();
    this.createFilters();
  }

  private allocateRenderTextures(): void {
    const fullW = Math.max(1, Math.floor(this.app.screen.width));
    const fullH = Math.max(1, Math.floor(this.app.screen.height));
    this.giWidth = Math.max(1, Math.floor(fullW * this.config.resolutionScale));
    this.giHeight = Math.max(1, Math.floor(fullH * this.config.resolutionScale));

    const makeRT = (width: number, height: number, linear = true): RenderTexture =>
      RenderTexture.create({
        width,
        height,
        scaleMode: linear ? 'linear' : 'nearest',
        antialias: false,
      });

    this.emissiveOccluderRT?.destroy(true);
    this.normalRT?.destroy(true);
    this.jfaRT_A?.destroy(true);
    this.jfaRT_B?.destroy(true);
    this.sdfRT?.destroy(true);
    this.cascadeRT_A?.destroy(true);
    this.cascadeRT_B?.destroy(true);

    this.emissiveOccluderRT = makeRT(this.giWidth, this.giHeight, true);
    this.normalRT = makeRT(fullW, fullH, true);
    this.jfaRT_A = makeRT(this.giWidth, this.giHeight, false);
    this.jfaRT_B = makeRT(this.giWidth, this.giHeight, false);
    this.sdfRT = makeRT(this.giWidth, this.giHeight, true);
    this.cascadeRT_A = makeRT(this.giWidth, this.giHeight, true);
    this.cascadeRT_B = makeRT(this.giWidth, this.giHeight, true);
  }

  private createFilters(): void {
    this.jfaSeedFilter = new Filter({
      glProgram: GlProgram.from({
        vertex: DEFAULT_FILTER_VERT,
        fragment: jfaSeedFrag,
      }),
    });

    this.jfaStepFilter = new Filter({
      glProgram: GlProgram.from({
        vertex: DEFAULT_FILTER_VERT,
        fragment: jfaStepFrag,
      }),
      resources: {
        jfaUniforms: {
          uTexelSize: { value: [1 / this.giWidth, 1 / this.giHeight], type: 'vec2<f32>' },
          uStepSize: { value: 1.0, type: 'f32' },
        },
      },
    });

    this.sdfFilter = new Filter({
      glProgram: GlProgram.from({
        vertex: DEFAULT_FILTER_VERT,
        fragment: sdfGenerateFrag,
      }),
      resources: {
        sdfUniforms: {
          uResolution: { value: [this.giWidth, this.giHeight], type: 'vec2<f32>' },
        },
      },
    });

    this.cascadeFilter = new Filter({
      glProgram: GlProgram.from({
        vertex: DEFAULT_FILTER_VERT,
        fragment: radianceCascadeFrag,
      }),
      resources: {
        uSceneEmitter: this.emissiveOccluderRT.source,
        uDistanceField: this.sdfRT.source,
        uUpperCascade: Texture.EMPTY.source,
        cascadeUniforms: {
          uResolution: { value: [this.giWidth, this.giHeight], type: 'vec2<f32>' },
          uCascadeIndex: { value: 0.0, type: 'f32' },
          uCascadeCount: { value: this.config.cascadeCount, type: 'f32' },
          uBaseRayCount: { value: this.config.baseRayCount, type: 'f32' },
        },
      },
    });

    this.compositeFilter = new Filter({
      glProgram: GlProgram.from({
        vertex: DEFAULT_FILTER_VERT,
        fragment: lightCompositeFrag,
      }),
      resources: {
        uIrradiance: this.cascadeRT_A.source,
        uNormalMap: this.normalRT.source,
        compositeUniforms: {
          uAmbientStrength: { value: this.config.ambientStrength, type: 'f32' },
          uUseNormals: { value: this.config.useNormals ? 1.0 : 0.0, type: 'f32' },
        },
      },
    });
  }

  private runFullscreenPass(
    inputTex: Texture,
    targetRT: RenderTexture,
    filter: Filter
  ): void {
    this.passSprite.texture = inputTex;
    this.passSprite.width = targetRT.width;
    this.passSprite.height = targetRT.height;
    this.passSprite.filters = [filter];

    this.app.renderer.render({
      container: this.passSprite,
      target: targetRT,
      clear: true,
    });
  }

  public update(): void {
    // 1. Capture Emissive + Occluder scene at half resolution
    this.emissiveOccluderContainer.scale.set(this.config.resolutionScale);
    this.app.renderer.render({
      container: this.emissiveOccluderContainer,
      target: this.emissiveOccluderRT,
      clear: true,
    });

    // Optional: Capture screen-space normal buffer at full resolution
    if (this.config.useNormals) {
      this.app.renderer.render({
        container: this.normalContainer,
        target: this.normalRT,
        clear: true,
      });
    }

    // 2A. JFA Seed Pass
    this.runFullscreenPass(this.emissiveOccluderRT, this.jfaRT_A, this.jfaSeedFilter);

    // 2B. Jump Flood Algorithm Ping-Pong Passes
    const maxDim = Math.max(this.giWidth, this.giHeight);
    const totalJfaPasses = Math.ceil(Math.log2(maxDim));
    let jfaRead = this.jfaRT_A;
    let jfaWrite = this.jfaRT_B;

    const jfaUniforms = this.jfaStepFilter.resources.jfaUniforms.uniforms;
    jfaUniforms.uTexelSize = [1 / this.giWidth, 1 / this.giHeight];

    for (let i = 0; i < totalJfaPasses; i++) {
      jfaUniforms.uStepSize = Math.pow(2, totalJfaPasses - 1 - i);
      this.runFullscreenPass(jfaRead, jfaWrite, this.jfaStepFilter);
      [jfaRead, jfaWrite] = [jfaWrite, jfaRead];
    }

    // 3. Euclidean Distance Field Generation
    this.sdfFilter.resources.sdfUniforms.uniforms.uResolution = [
      this.giWidth,
      this.giHeight,
    ];
    this.runFullscreenPass(jfaRead, this.sdfRT, this.sdfFilter);

    // 4. Radiance Cascades Ping-Pong (Top Cascade N-1 down to Cascade 0)
    let cascadeRead: RenderTexture = this.cascadeRT_A;
    let cascadeWrite: RenderTexture = this.cascadeRT_B;
    const cascadeUniforms = this.cascadeFilter.resources.cascadeUniforms.uniforms;
    cascadeUniforms.uResolution = [this.giWidth, this.giHeight];
    cascadeUniforms.uCascadeCount = this.config.cascadeCount;
    cascadeUniforms.uBaseRayCount = this.config.baseRayCount;

    for (let c = this.config.cascadeCount - 1; c >= 0; c--) {
      cascadeUniforms.uCascadeIndex = c;
      this.cascadeFilter.resources.uUpperCascade =
        c === this.config.cascadeCount - 1 ? Texture.EMPTY.source : cascadeRead.source;

      this.runFullscreenPass(this.sdfRT, cascadeWrite, this.cascadeFilter);
      [cascadeRead, cascadeWrite] = [cascadeWrite, cascadeRead];
    }

    // 5. Bind resolved Cascade 0 irradiance to the world composite filter
    this.compositeFilter.resources.uIrradiance = cascadeRead.source;
    this.compositeFilter.resources.uNormalMap = this.normalRT.source;
    const compUniforms = this.compositeFilter.resources.compositeUniforms.uniforms;
    compUniforms.uAmbientStrength = this.config.ambientStrength;
    compUniforms.uUseNormals = this.config.useNormals ? 1.0 : 0.0;
  }

  public resize(): void {
    this.allocateRenderTextures();
  }

  public getDebugTexture(mode: 'emissive' | 'normal' | 'sdf' | 'gi'): RenderTexture {
    switch (mode) {
      case 'emissive':
        return this.emissiveOccluderRT;
      case 'normal':
        return this.normalRT;
      case 'sdf':
        return this.sdfRT;
      case 'gi':
        return this.compositeFilter.resources.uIrradiance as unknown as RenderTexture;
    }
  }
}
```
