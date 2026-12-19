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
