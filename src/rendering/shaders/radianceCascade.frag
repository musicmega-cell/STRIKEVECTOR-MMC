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
