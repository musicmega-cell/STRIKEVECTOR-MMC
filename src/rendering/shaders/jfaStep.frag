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
