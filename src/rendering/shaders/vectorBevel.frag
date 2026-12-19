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
