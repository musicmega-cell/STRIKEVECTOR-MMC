# 2D Radiance Cascades & Surface Shaders (GLSL ES 3.0 / PixiJS v8)

## 1. Open-Source Reference Implementations
- **`simondevyoutube/Shaders_RadianceCascades`**: Pure JS + GLSL 2D Radiance Cascades (MIT) covering probe packing, interval stepping, and merging.
- **`Yaazarai/GMShaders-Radiance-Cascades`**: Direction-first 2D Radiance Cascades with **Bilinear-Fix** and **Nearest-Interlaced-Fix** to prevent light leaks around thin walls.
- **`Hybrid46/RadianceCascade2DGlobalIllumination`**: Five-pass pipeline (`ScreenUV` -> `JumpFlood` -> `DistanceField` -> `RadianceCascades` -> `Merge`).
- **Interactive References:** `jason.today/rc` and `radiance.wiki/tools/legitscript`.

## 2. GLSL ES 3.0 Shader Suite

> **Uniform Block Note:** `LightingPipeline.ts` binds uniform groups (`jfaUniforms`, `sdfUniforms`, `cascadeUniforms`, `compositeUniforms`, `bevelUniforms`). Each shader declares matching `uniform <GroupName> { ... };` UBO blocks for PixiJS v8 WebGL2/WebGPU compatibility.

### 2.1 Pass A: JFA Seed Initialization (`src/rendering/shaders/jfaSeed.frag`)
Extracts UV coordinates of all solid occluders and emissive surfaces (`alpha > 0.5`).

```glsl
#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture; // emissiveOccluderRT

void main() {
    vec4 scene = texture(uTexture, vTextureCoord);
    if (scene.a > 0.5) {
        finalColor = vec4(vTextureCoord, 0.0, 1.0);
    } else {
        finalColor = vec4(-1.0, -1.0, 0.0, 1.0);
    }
}
```

### 2.2 Pass B: Jump Flood Algorithm Step (`src/rendering/shaders/jfaStep.frag`)
Run $\lceil \log_2(\max(W, H)) \rceil$ ping-pong passes, halving `uStepSize` each pass (`step = exp2(maxPasses - 1 - passIndex)`).

```glsl
#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;

uniform jfaUniforms {
    vec2 uTexelSize; // 1.0 / resolution
    float uStepSize;
};

void main() {
    vec2 bestUV = vec2(-1.0);
    float bestDist = 1e9;

    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            vec2 sampleUV = vTextureCoord + vec2(float(x), float(y)) * uStepSize * uTexelSize;
            if (sampleUV.x < 0.0 || sampleUV.x > 1.0 || sampleUV.y < 0.0 || sampleUV.y > 1.0) continue;

            vec2 seedUV = texture(uTexture, sampleUV).xy;
            if (seedUV.x >= 0.0) {
                float dist = distance(vTextureCoord, seedUV);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestUV = seedUV;
                }
            }
        }
    }

    finalColor = vec4(bestUV, 0.0, 1.0);
}
```

### 2.3 Pass C: Euclidean Distance Field (`src/rendering/shaders/sdfGenerate.frag`)
Converts nearest-seed UVs into an aspect-corrected distance field for fast sphere-tracing.

```glsl
#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture; // Final JFA output

uniform sdfUniforms {
    vec2 uResolution;
};

void main() {
    vec2 nearestUV = texture(uTexture, vTextureCoord).xy;
    if (nearestUV.x < 0.0) {
        finalColor = vec4(1.0, 0.0, 0.0, 1.0);
        return;
    }
    vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
    float dist = length((vTextureCoord - nearestUV) * aspect);
    finalColor = vec4(dist, 0.0, 0.0, 1.0);
}
```

### 2.4 Pass D: Radiance Cascade Ray-March & Merge (`src/rendering/shaders/radianceCascade.frag`)
Traces rays for cascade `uCascadeIndex` using the SDF and merges radiance from `uUpperCascade`.

```glsl
#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uSceneEmitter;   // emissiveOccluderRT
uniform sampler2D uDistanceField;  // sdfRT
uniform sampler2D uUpperCascade;   // Cascade N + 1 (or black for top cascade)

uniform cascadeUniforms {
    vec2 uResolution;
    float uCascadeIndex;
    float uCascadeCount;
    float uBaseRayCount;       // e.g., 4.0
};

const float PI = 3.14159265359;
const int MAX_STEPS = 24;

vec2 getInterval(float index) {
    float baseLen = 0.015;
    float tMin = (index == 0.0) ? 0.0 : baseLen * pow(4.0, index - 1.0);
    float tMax = baseLen * pow(4.0, index);
    return vec2(tMin, tMax);
}

vec4 raymarch(vec2 origin, vec2 dir, vec2 interval) {
    vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
    float t = interval.x;

    for (int i = 0; i < MAX_STEPS; i++) {
        if (t >= interval.y) break;
        vec2 pos = origin + (dir * t) / aspect;
        if (pos.x < 0.0 || pos.x > 1.0 || pos.y < 0.0 || pos.y > 1.0) break;

        float dist = texture(uDistanceField, pos).r;
        if (dist <= 0.0015) {
            vec4 hit = texture(uSceneEmitter, pos);
            // Hit emitter or solid occluder (alpha = 0 blocks upper cascade visibility)
            return vec4(hit.rgb, 0.0);
        }
        t += max(dist, 0.002);
    }
    // Ray escaped interval without hitting; visibility = 1.0 to merge upper cascade
    return vec4(0.0, 0.0, 0.0, 1.0);
}

void main() {
    float scale = pow(2.0, uCascadeIndex);
    float rayCount = uBaseRayCount * pow(4.0, uCascadeIndex);
    vec2 probeGrid = floor(uResolution / scale);
    vec2 cell = floor(vTextureCoord * uResolution);

    vec2 probeCoord = mod(cell, probeGrid);
    vec2 dirCoord = floor(cell / probeGrid);
    float dirIndex = dirCoord.y * scale + dirCoord.x;

    vec2 probeUV = (probeCoord + 0.5) / probeGrid;
    float angle = (dirIndex + 0.5) / rayCount * (2.0 * PI);
    vec2 dir = vec2(cos(angle), sin(angle));

    vec2 interval = getInterval(uCascadeIndex);
    vec4 rad = raymarch(probeUV, dir, interval);

    // Merge with upper cascade if ray did not terminate on an occluder
    if (rad.a > 0.0 && uCascadeIndex < uCascadeCount - 1.0) {
        // Port Yaazarai bilinear-fix probe interpolation here during PR 3
        vec4 upper = texture(uUpperCascade, vTextureCoord);
        rad.rgb += upper.rgb * rad.a;
    }

    finalColor = rad;
}
```

### 2.5 Pass E: Final Lighting & Normal Composite (`src/rendering/shaders/lightComposite.frag`)
Combines scene albedo, Cascade 0 irradiance, optional normal-map relief, and ambient floor.

```glsl
#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;        // Main world scene albedo
uniform sampler2D uIrradiance;     // Resolved Cascade 0 irradiance
uniform sampler2D uNormalMap;      // Optional normalRT (flat = 0.5, 0.5, 1.0)

uniform compositeUniforms {
    float uAmbientStrength;        // e.g., 0.16
    float uUseNormals;             // 1.0 if normalRT active, else 0.0
};

void main() {
    vec4 albedo = texture(uTexture, vTextureCoord);
    vec3 gi = texture(uIrradiance, vTextureCoord).rgb;

    float normalFactor = 1.0;
    if (uUseNormals > 0.5) {
        vec3 n = normalize(texture(uNormalMap, vTextureCoord).xyz * 2.0 - 1.0);
        vec3 keyDir = normalize(vec3(0.25, -0.5, 0.82));
        normalFactor = mix(0.75, 1.25, max(dot(n, keyDir), 0.0));
    }

    vec3 ambient = vec3(uAmbientStrength) * normalFactor;
    vec3 lit = albedo.rgb * (ambient + gi * normalFactor);

    finalColor = vec4(lit, albedo.a);
}
```

### 2.6 Procedural Vector Bevel Normal Shader (`src/rendering/shaders/vectorBevel.frag`)
Attach to any vector `Graphics` or `Container` inside `lightingPipeline.normalContainer` to generate tangent-space normal bevels from 2D silhouettes.

```glsl
#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;

uniform bevelUniforms {
    vec2 uTexelSize;     // 1.0 / containerTextureSize
    float uBevelRadius;  // Width of edge bevel in pixels (e.g., 4.0 to 10.0)
    float uBevelHeight;  // Steepness of normal tilt (e.g., 1.5 to 3.0)
};

float sampleAlpha(vec2 offset) {
    return texture(uTexture, vTextureCoord + offset * uTexelSize * uBevelRadius).a;
}

void main() {
    float centerAlpha = texture(uTexture, vTextureCoord).a;

    if (centerAlpha < 0.05) {
        finalColor = vec4(0.5, 0.5, 1.0, 0.0);
        return;
    }

    float tl = sampleAlpha(vec2(-1.0, -1.0));
    float t  = sampleAlpha(vec2( 0.0, -1.0));
    float tr = sampleAlpha(vec2( 1.0, -1.0));
    float l  = sampleAlpha(vec2(-1.0,  0.0));
    float r  = sampleAlpha(vec2( 1.0,  0.0));
    float bl = sampleAlpha(vec2(-1.0,  1.0));
    float b  = sampleAlpha(vec2( 0.0,  1.0));
    float br = sampleAlpha(vec2( 1.0,  1.0));

    float dX = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
    float dY = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);

    vec3 normal = normalize(vec3(-dX * uBevelHeight, -dY * uBevelHeight, 1.0));
    finalColor = vec4(normal * 0.5 + 0.5, centerAlpha);
}
```
