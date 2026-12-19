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
